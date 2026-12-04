/**
 * OfflineBookStorage
 * Ultra-fast client-side persistent storage for EPS-TOPIK Textbook PDFs and Audio Tracks.
 * Uses native IndexedDB + CacheStorage for lifetime persistent storage + In-Memory ObjectURL cache.
 * Guarantees chapters and audios open immediately in milliseconds with zero download buttons.
 */

const DB_NAME = 'sigma_eps_offline_db';
const DB_VERSION = 1;
const STORE_FILES = 'offline_files';
const STORE_CHAPTERS = 'offline_chapters';
const CACHE_NAME = 'sigma_pdf_cache_v1';

// In-memory cache for instantaneous (0ms) access across current session
const inMemoryBlobUrlCache = new Map();
const inMemoryBufferCache = new Map();
const inMemoryChapterStatusCache = new Map();
const inFlightDownloads = new Map();

if (typeof window !== 'undefined') {
  window.__SIGMA_BLOB_CACHE__ = inMemoryBlobUrlCache;
  window.__SIGMA_BUFFER_CACHE__ = inMemoryBufferCache;
  window.__SIGMA_INFLIGHT_DOWNLOADS__ = inFlightDownloads;
  window.__SIGMA_PREFETCH_PAUSED__ = Boolean(window.__SIGMA_PREFETCH_PAUSED__);
}

export function pauseBackgroundPrefetch(paused) {
  if (typeof window !== 'undefined') {
    window.__SIGMA_PREFETCH_PAUSED__ = Boolean(paused);
  }
}

export function isBackgroundPrefetchPaused() {
  return typeof window !== 'undefined' ? Boolean(window.__SIGMA_PREFETCH_PAUSED__) : false;
}

let dbPromise = null;

// Request permanent persistence from browser so OS never auto-cleans storage
if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
  try {
    navigator.storage.persist().then((persisted) => {
      if (persisted) {
        console.log('[Storage] Lifetime persistent storage granted.');
      }
    }).catch(() => {});
  } catch (e) {}
}

/**
 * Normalize and generate all encoding variants of a URL
 */
export function getUrlVariants(url) {
  if (!url) return [];
  const clean = String(url).split('#')[0].trim();
  const variants = new Set([clean]);
  const addPathVariants = (u) => {
    if (!u) return;
    variants.add(u);
    try {
      const parsed = u.startsWith('http') ? new URL(u) : null;
      const pathOnly = parsed ? `${parsed.pathname}${parsed.search}` : u;
      variants.add(pathOnly);
      if (pathOnly.startsWith('/uploads/')) {
        variants.add(pathOnly.replace(/^\/uploads\//, '/api/pdf/'));
      } else if (pathOnly.startsWith('/api/pdf/')) {
        variants.add(pathOnly.replace(/^\/api\/pdf\//, '/uploads/'));
      }
      if (typeof window !== 'undefined' && window.location && window.location.origin && pathOnly.startsWith('/')) {
        variants.add(`${window.location.origin}${pathOnly}`);
        if (pathOnly.startsWith('/uploads/')) {
          variants.add(`${window.location.origin}${pathOnly.replace(/^\/uploads\//, '/api/pdf/')}`);
        } else if (pathOnly.startsWith('/api/pdf/')) {
          variants.add(`${window.location.origin}${pathOnly.replace(/^\/api\/pdf\//, '/uploads/')}`);
        }
      }
    } catch (e) {}
  };

  addPathVariants(clean);
  try {
    const decoded = decodeURIComponent(clean);
    addPathVariants(decoded);
    addPathVariants(encodeURI(decoded));
    variants.add(encodeURIComponent(decoded));
  } catch (e) {}
  return Array.from(variants);
}

function getCanonicalUrlKey(url) {
  const clean = String(url || '').split('#')[0].split('?')[0].trim();
  try {
    const pathOnly = clean.startsWith('http') ? new URL(clean).pathname : clean;
    const normalized = pathOnly.replace(/^\/api\/pdf\//, '/uploads/');
    return decodeURIComponent(normalized);
  } catch (e) {
    return clean;
  }
}

export function readBlobAsArrayBuffer(blob) {
  if (!blob) return Promise.resolve(null);
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Promise((resolve, reject) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
      reader.readAsArrayBuffer(blob);
    } catch (e) {
      resolve(null);
    }
  });
}

function getDB() {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }

  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_FILES)) {
            db.createObjectStore(STORE_FILES, { keyPath: 'url' });
          }
          if (!db.objectStoreNames.contains(STORE_CHAPTERS)) {
            db.createObjectStore(STORE_CHAPTERS, { keyPath: 'chapterId' });
          }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = (e) => {
          console.warn('IndexedDB failed to open:', e);
          resolve(null);
        };
      } catch (err) {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

/**
 * Synchronous in-memory lookup for instant 0ms access
 */
export function getCachedBlobSync(url) {
  if (!url || typeof window === 'undefined') return null;
  const variants = getUrlVariants(url);
  for (const v of variants) {
    const hit = inMemoryBlobUrlCache.get(v);
    if (hit) return hit;
  }
  return null;
}

/**
 * Synchronous chapter offline status check
 */
export function isChapterOfflineReadySync(chapterId) {
  if (chapterId === undefined || typeof window === 'undefined') return false;
  return Boolean(inMemoryChapterStatusCache.get(String(chapterId)));
}

/**
 * Preload all stored blobs into inMemoryBlobUrlCache on app launch
 * Ensures all previously opened chapters and audios open in 0ms from memory
 */
export async function preloadAllCachedBlobs() {
  if (typeof window === 'undefined') return;
  const db = await getDB();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_FILES, 'readonly');
    const store = tx.objectStore(STORE_FILES);
    const req = store.getAll();

    req.onsuccess = () => {
      const items = req.result || [];
      items.forEach((item) => {
        if (item.url && item.blob) {
          const variants = getUrlVariants(item.url);
          let blobUrl = null;
          for (const v of variants) {
            if (inMemoryBlobUrlCache.has(v)) {
              blobUrl = inMemoryBlobUrlCache.get(v);
              break;
            }
          }
          if (!blobUrl) {
            try {
              blobUrl = URL.createObjectURL(item.blob);
            } catch (e) {}
          }
          if (blobUrl) {
            variants.forEach((v) => inMemoryBlobUrlCache.set(v, blobUrl));
          }
        }
      });
    };
  } catch (err) {
    console.warn('Preload blobs notice:', err);
  }
}

/**
 * Retrieve cached blob for a specific URL across memory, IndexedDB, and CacheStorage
 */
export async function getCachedFileBlob(url) {
  if (!url || typeof window === 'undefined') return null;
  const variants = getUrlVariants(url);

  // 1. Check in-memory first for 0ms lookup
  for (const v of variants) {
    if (inMemoryBlobUrlCache.has(v)) {
      return inMemoryBlobUrlCache.get(v);
    }
  }

  // 2. Check IndexedDB
  const db = await getDB();
  if (db) {
    const blobFromDb = await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_FILES, 'readonly');
        const store = tx.objectStore(STORE_FILES);
        let found = null;
        let count = 0;

        variants.forEach((v) => {
          const req = store.get(v);
          req.onsuccess = () => {
            count++;
            if (!found && req.result && req.result.blob) {
              found = req.result.blob;
            }
            if (count === variants.length) resolve(found);
          };
          req.onerror = () => {
            count++;
            if (count === variants.length) resolve(found);
          };
        });
      } catch (err) {
        resolve(null);
      }
    });

    if (blobFromDb) {
      try {
        const blobUrl = URL.createObjectURL(blobFromDb);
        variants.forEach((v) => inMemoryBlobUrlCache.set(v, blobUrl));
        return blobUrl;
      } catch (e) {}
    }
  }

  // 3. Check CacheStorage
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      for (const v of variants) {
        const matched = await cache.match(v);
        if (matched) {
          const blob = await matched.blob();
          const blobUrl = URL.createObjectURL(blob);
          variants.forEach((varKey) => inMemoryBlobUrlCache.set(varKey, blobUrl));
          return blobUrl;
        }
      }
    } catch (e) {}
  }

  return null;
}

/**
 * Save a file blob to IndexedDB and CacheStorage for lifetime access
 */
export async function saveFileBlob(url, blob, meta = {}) {
  if (!url || !blob || typeof window === 'undefined') return null;
  const variants = getUrlVariants(url);

  const db = await getDB();
  let blobUrl = null;
  try {
    blobUrl = URL.createObjectURL(blob);
    variants.forEach((v) => inMemoryBlobUrlCache.set(v, blobUrl));
  } catch (e) {}

  // 1. Save in IndexedDB under all variants
  if (db) {
    try {
      const tx = db.transaction(STORE_FILES, 'readwrite');
      const store = tx.objectStore(STORE_FILES);
      variants.forEach((v) => {
        store.put({
          url: v,
          blob,
          mimeType: blob.type || meta.mimeType || 'application/octet-stream',
          size: blob.size,
          timestamp: Date.now(),
          chapterId: meta.chapterId,
          type: meta.type || 'file'
        });
      });
    } catch (err) {
      console.warn('Save blob to IndexedDB notice:', err);
    }
  }

  // 2. Save in CacheStorage for lifetime
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      const resp = new Response(blob, {
        headers: {
          'Content-Type': blob.type || meta.mimeType || 'application/octet-stream',
          'Content-Length': String(blob.size),
          'Cache-Control': 'public, max-age=31536000, immutable'
        }
      });
      variants.forEach((v) => {
        cache.put(v, resp.clone()).catch(() => {});
      });
    } catch (e) {}
  }

  // 3. Keep in RAM buffer cache for instant 0ms PDF opening
  if ((url.includes('.pdf') || (meta && meta.type === 'pdf')) && blob) {
    try {
      const buf = await readBlobAsArrayBuffer(blob);
      if (buf) {
        variants.forEach((v) => inMemoryBufferCache.set(v, buf));
      }
    } catch (e) {}
  }

  return blobUrl;
}

/**
 * Download file with real-time byte-level progress reporting and persistent caching
 */
export async function downloadFileWithProgress(url, meta = {}, onProgress = null) {
  if (!url || typeof window === 'undefined') return null;

  const cleanUrl = url.split('#')[0].trim();
  const canonicalKey = getCanonicalUrlKey(cleanUrl);

  // Check if already cached
  const existing = await getCachedFileBlob(cleanUrl);
  if (existing) {
    if (onProgress) {
      onProgress({
        loaded: 100,
        total: 100,
        percent: 100,
        mbLoaded: '1.00',
        mbTotal: '1.00',
        mbRemaining: '0.00',
        status: 'cached'
      });
    }
    return existing;
  }

  // Deduplicate concurrent downloads of the same file across hover, prefetch, and viewer
  if (inFlightDownloads.has(canonicalKey)) {
    return inFlightDownloads.get(canonicalKey);
  }

  const downloadPromise = new Promise((resolve) => {
    const startXhr = (requestUrl, allowFallback) => {
      try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', requestUrl, true);
        xhr.responseType = 'blob';
        xhr.timeout = 120000; // 2 minutes for full PDF files

        xhr.onprogress = (e) => {
          if (e.lengthComputable && e.total > 0) {
            const loadedBytes = e.loaded;
            const totalBytes = e.total;
            const remainingBytes = Math.max(0, totalBytes - loadedBytes);
            const percent = Math.min(99, Math.max(1, Math.round((loadedBytes / totalBytes) * 100)));
            const mbLoaded = (loadedBytes / (1024 * 1024)).toFixed(2);
            const mbTotal = (totalBytes / (1024 * 1024)).toFixed(2);
            const mbRemaining = (remainingBytes / (1024 * 1024)).toFixed(2);

            if (onProgress) {
              onProgress({
                loaded: loadedBytes,
                total: totalBytes,
                percent,
                mbLoaded,
                mbTotal,
                mbRemaining,
                status: 'downloading'
              });
            }
          } else if (e.loaded > 0) {
            const mbLoaded = (e.loaded / (1024 * 1024)).toFixed(2);
            if (onProgress) {
              onProgress({
                loaded: e.loaded,
                total: null,
                percent: null,
                mbLoaded,
                mbTotal: null,
                mbRemaining: null,
                status: 'downloading'
              });
            }
          }
        };

        xhr.onload = async () => {
          if (xhr.status >= 200 && xhr.status < 300 && xhr.response && xhr.response.size > 0) {
            const blob = xhr.response;
            const totalBytes = blob.size;
            const mbTotal = (totalBytes / (1024 * 1024)).toFixed(2);

            if (onProgress) {
              onProgress({
                loaded: totalBytes,
                total: totalBytes,
                percent: 100,
                mbLoaded: mbTotal,
                mbTotal: mbTotal,
                mbRemaining: '0.00',
                status: 'saving'
              });
            }

            const savedBlobUrl = await saveFileBlob(cleanUrl, blob, meta);

            if (onProgress) {
              onProgress({
                loaded: totalBytes,
                total: totalBytes,
                percent: 100,
                mbLoaded: mbTotal,
                mbTotal: mbTotal,
                mbRemaining: '0.00',
                status: 'completed',
                blobUrl: savedBlobUrl
              });
            }

            resolve(savedBlobUrl);
          } else if (allowFallback && requestUrl.includes('/uploads/')) {
            startXhr(requestUrl.replace('/uploads/', '/api/pdf/'), false);
          } else if (allowFallback && requestUrl.includes('/api/pdf/')) {
            startXhr(requestUrl.replace('/api/pdf/', '/uploads/'), false);
          } else {
            resolve(null);
          }
        };

        xhr.onerror = () => {
          if (allowFallback && requestUrl.includes('/uploads/')) {
            startXhr(requestUrl.replace('/uploads/', '/api/pdf/'), false);
          } else if (allowFallback && requestUrl.includes('/api/pdf/')) {
            startXhr(requestUrl.replace('/api/pdf/', '/uploads/'), false);
          } else {
            resolve(null);
          }
        };
        xhr.ontimeout = () => resolve(null);
        xhr.send();
      } catch (err) {
        console.warn('XHR download error:', err);
        resolve(null);
      }
    };

    const preferredUrl = cleanUrl.startsWith('/uploads/')
      ? cleanUrl.replace(/^\/uploads\//, '/api/pdf/')
      : cleanUrl;
    startXhr(preferredUrl, true);
  }).finally(() => {
    inFlightDownloads.delete(canonicalKey);
  });

  inFlightDownloads.set(canonicalKey, downloadPromise);
  return downloadPromise;
}

/**
 * Fetch and silently cache a URL in background
 */
export async function fetchAndCacheFile(url, meta = {}) {
  if (!url || typeof window === 'undefined') return null;

  // Check if already cached
  const existing = await getCachedFileBlob(url);
  if (existing) return existing;

  const cleanUrl = url.split('#')[0].trim();
  const canonicalKey = getCanonicalUrlKey(cleanUrl);
  if (inFlightDownloads.has(canonicalKey)) {
    return inFlightDownloads.get(canonicalKey);
  }

  const p = (async () => {
    try {
      const res = await fetch(cleanUrl, { cache: 'force-cache' });
      if (!res.ok) return null;
      const blob = await res.blob();
      return await saveFileBlob(cleanUrl, blob, meta);
    } catch (err) {
      console.warn(`Background offline cache notice for ${cleanUrl}:`, err);
      return null;
    }
  })().finally(() => {
    inFlightDownloads.delete(canonicalKey);
  });

  inFlightDownloads.set(canonicalKey, p);
  return p;
}

/**
 * Check if a chapter is already saved offline
 */
export async function isChapterOfflineReady(chapterId) {
  if (chapterId === undefined || typeof window === 'undefined') return false;
  const idStr = String(chapterId);

  if (inMemoryChapterStatusCache.has(idStr)) {
    return inMemoryChapterStatusCache.get(idStr);
  }

  const db = await getDB();
  if (!db) return false;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CHAPTERS, 'readonly');
      const store = tx.objectStore(STORE_CHAPTERS);
      const req = store.get(idStr);

      req.onsuccess = () => {
        const isReady = Boolean(req.result && req.result.isFullyCached);
        inMemoryChapterStatusCache.set(idStr, isReady);
        resolve(isReady);
      };
      req.onerror = () => resolve(false);
    } catch (e) {
      resolve(false);
    }
  });
}

/**
 * Mark chapter offline status
 */
async function setChapterOfflineStatus(chapterId, status) {
  if (chapterId === undefined || typeof window === 'undefined') return;
  const idStr = String(chapterId);
  inMemoryChapterStatusCache.set(idStr, status.isFullyCached);

  const db = await getDB();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_CHAPTERS, 'readwrite');
    const store = tx.objectStore(STORE_CHAPTERS);
    store.put({
      chapterId: idStr,
      ...status,
      lastSavedAt: Date.now()
    });
  } catch (e) {}
}

/**
 * Auto-Save Chapter Offline
 * Automatically called whenever a chapter is opened!
 * Caches PDF + all audio tracks in background silently for lifetime.
 * Returns cached URLs for PDF and tracks.
 */
export async function autoSaveChapterOffline(chapter, onProgress, options = {}) {
  if (!chapter) return null;

  const chapterId = chapter.chapter !== undefined ? chapter.chapter : (chapter.id || chapter.folder);
  const pdfUrl = chapter.pdfUrl || chapter.pdf?.url;
  const audioTracks = chapter.audioTracks || [];
  const pdfOnly = Boolean(options && options.pdfOnly);

  const results = {
    pdfBlobUrl: null,
    audioBlobUrls: {},
    isCached: false,
  };

  // 1. Prioritize PDF completely before downloading audio tracks so chapter PDFs open fast
  if (pdfUrl) {
    const cachedPdf = await getCachedFileBlob(pdfUrl);
    if (cachedPdf) {
      results.pdfBlobUrl = cachedPdf;
      if (onProgress) onProgress({ type: 'pdf', blobUrl: cachedPdf, chapterId, percent: 100 });
    } else {
      const blobUrl = await downloadFileWithProgress(
        pdfUrl,
        { chapterId, type: 'pdf', mimeType: 'application/pdf' },
        (p) => {
          if (onProgress) {
            onProgress({
              type: 'pdf',
              chapterId,
              loaded: p.loaded,
              total: p.total,
              percent: p.percent,
              mbLoaded: p.mbLoaded,
              mbTotal: p.mbTotal,
              mbRemaining: p.mbRemaining,
              status: p.status,
              blobUrl: p.blobUrl || null
            });
          }
        }
      );
      if (blobUrl) {
        results.pdfBlobUrl = blobUrl;
      }
    }
  }

  // 2. If only PDF prefetch requested or active viewer paused background audio, mark PDF readiness cleanly
  let cachedTracksCount = 0;
  if (!pdfOnly && audioTracks.length > 0) {
    // Download audio tracks sequentially in small batches (2 at a time) so active PDF scrolling never lags
    for (let i = 0; i < audioTracks.length; i += 2) {
      if (isBackgroundPrefetchPaused() && options && options.isBackground) break;
      const batch = audioTracks.slice(i, i + 2);
      await Promise.all(
        batch.map(async (track, offset) => {
          const trackUrl = track.url;
          if (!trackUrl) return null;
          const index = i + offset;
          const cachedTrack = await getCachedFileBlob(trackUrl);
          if (cachedTrack) {
            results.audioBlobUrls[trackUrl] = cachedTrack;
            cachedTracksCount++;
            if (onProgress) onProgress({ type: 'audio', index, trackUrl, blobUrl: cachedTrack, chapterId });
            return cachedTrack;
          }
          const blobUrl = await fetchAndCacheFile(trackUrl, { chapterId, type: 'audio', mimeType: 'audio/mpeg' });
          if (blobUrl) {
            results.audioBlobUrls[trackUrl] = blobUrl;
            cachedTracksCount++;
            if (onProgress) onProgress({ type: 'audio', index, trackUrl, blobUrl, chapterId });
          }
          return blobUrl;
        })
      );
    }
  }

  const pdfDone = Boolean(results.pdfBlobUrl);
  const isFullyCached = pdfDone && (audioTracks.length === 0 || cachedTracksCount >= audioTracks.length);
  results.isCached = isFullyCached;
  if (pdfDone) {
    await setChapterOfflineStatus(chapterId, {
      isFullyCached,
      pdfCached: true,
      audioCount: audioTracks.length,
      cachedAudioCount: cachedTracksCount
    });
  }
  if (onProgress) onProgress({ type: 'completed', isFullyCached, pdfCached: pdfDone, chapterId });

  return results;
}

/**
 * Load all offline chapters status for grid badge rendering
 */
export async function getAllOfflineChaptersStatus() {
  if (typeof window === 'undefined') return {};
  const db = await getDB();
  if (!db) return {};

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CHAPTERS, 'readonly');
      const store = tx.objectStore(STORE_CHAPTERS);
      const req = store.getAll();

      req.onsuccess = () => {
        const map = {};
        (req.result || []).forEach((item) => {
          map[item.chapterId] = item.isFullyCached;
          inMemoryChapterStatusCache.set(String(item.chapterId), item.isFullyCached);
        });
        resolve(map);
      };
      req.onerror = () => resolve({});
    } catch (e) {
      resolve({});
    }
  });
}

/**
 * Delete a downloaded chapter and its files to free up local device storage
 */
export async function deleteDownloadedChapter(chapter) {
  if (!chapter || typeof window === 'undefined') return false;
  const chapterId = chapter.chapter !== undefined ? chapter.chapter : (chapter.id || chapter.folder);
  const idStr = String(chapterId);

  const pdfUrl = chapter.pdfUrl || chapter.pdf?.url;
  const audioTracks = chapter.audioTracks || [];
  const urlsToDelete = [];
  if (pdfUrl) urlsToDelete.push(pdfUrl);
  audioTracks.forEach((t) => { if (t.url) urlsToDelete.push(t.url); });

  // 1. Evict from memory caches
  urlsToDelete.forEach((u) => {
    const variants = getUrlVariants(u);
    variants.forEach((v) => {
      inMemoryBlobUrlCache.delete(v);
      inMemoryBufferCache.delete(v);
    });
  });
  inMemoryChapterStatusCache.delete(idStr);

  // 2. Evict from IndexedDB
  const db = await getDB();
  if (db) {
    try {
      const tx = db.transaction([STORE_FILES, STORE_CHAPTERS], 'readwrite');
      const fileStore = tx.objectStore(STORE_FILES);
      const chStore = tx.objectStore(STORE_CHAPTERS);

      urlsToDelete.forEach((u) => {
        const variants = getUrlVariants(u);
        variants.forEach((v) => fileStore.delete(v));
      });
      chStore.delete(idStr);
    } catch (err) {
      console.warn('IndexedDB delete notice:', err);
    }
  }

  // 3. Evict from CacheStorage
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      for (const u of urlsToDelete) {
        const variants = getUrlVariants(u);
        for (const v of variants) {
          await cache.delete(v).catch(() => {});
        }
      }
    } catch (e) {}
  }

  return true;
}

/**
 * Get Storage Quota and Usage stats for user management
 */
export async function getStorageUsageEstimate() {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        usageMB: ((est.usage || 0) / (1024 * 1024)).toFixed(1),
        quotaMB: ((est.quota || 0) / (1024 * 1024)).toFixed(0),
        percent: Math.min(100, Math.round(((est.usage || 0) / (est.quota || 1)) * 100))
      };
    } catch (e) {}
  }
  return { usageMB: '0', quotaMB: '1000', percent: 0 };
}
