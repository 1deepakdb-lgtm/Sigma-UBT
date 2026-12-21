import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const MAX_CACHED_FILES = 15;
const MAX_CACHE_FILE_BYTES = 25 * 1024 * 1024; // 25 MB per PDF

function getPdfCache() {
  if (!globalThis.__GDRIVE_PDF_CACHE__) {
    globalThis.__GDRIVE_PDF_CACHE__ = new Map();
  }
  return globalThis.__GDRIVE_PDF_CACHE__;
}

function getInflightWarmups() {
  if (!globalThis.__GDRIVE_PDF_WARMUPS__) {
    globalThis.__GDRIVE_PDF_WARMUPS__ = new Set();
  }
  return globalThis.__GDRIVE_PDF_WARMUPS__;
}

function setCachedPdf(fileId, buf) {
  if (!buf || buf.byteLength > MAX_CACHE_FILE_BYTES) return;
  const cache = getPdfCache();
  if (cache.has(fileId)) cache.delete(fileId);
  while (cache.size >= MAX_CACHED_FILES) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
  cache.set(fileId, buf);
}

function warmPdfInBackground(fileId) {
  const cache = getPdfCache();
  const warmups = getInflightWarmups();
  if (cache.has(fileId) || warmups.has(fileId)) return;
  warmups.add(fileId);
  const driveUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
  fetch(driveUrl, {
    method: 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ExamJK/1.0)' },
    redirect: 'follow',
  })
    .then(async (res) => {
      if (!res.ok) return;
      const len = Number(res.headers.get('content-length') || 0);
      if (len > MAX_CACHE_FILE_BYTES) return;
      const ab = await res.arrayBuffer();
      if (ab.byteLength > 1000 && ab.byteLength <= MAX_CACHE_FILE_BYTES) {
        setCachedPdf(fileId, Buffer.from(ab));
      }
    })
    .catch(() => {})
    .finally(() => warmups.delete(fileId));
}

function serveFromBuffer(buf, rangeHeader) {
  const total = buf.byteLength;
  const baseHeaders = {
    'Content-Type': 'application/pdf',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Content-Disposition': 'inline',
  };

  if (rangeHeader) {
    const match = String(rangeHeader).match(/bytes=(\d*)-(\d*)/);
    if (match) {
      let start = match[1] ? parseInt(match[1], 10) : 0;
      let end = match[2] ? parseInt(match[2], 10) : total - 1;
      if (isNaN(start)) start = 0;
      if (isNaN(end) || end >= total) end = total - 1;
      if (start > end || start >= total) {
        return new NextResponse(null, {
          status: 416,
          headers: { ...baseHeaders, 'Content-Range': `bytes */${total}` },
        });
      }
      const chunk = buf.subarray(start, end + 1);
      return new NextResponse(chunk, {
        status: 206,
        headers: {
          ...baseHeaders,
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Content-Length': String(chunk.byteLength),
        },
      });
    }
  }

  return new NextResponse(buf, {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(total),
    },
  });
}

/**
 * High-speed Google Drive PDF proxy with in-memory LRU cache & HTTP 206 Range streaming.
 * Serves cached PDFs & Range chunks in <1ms while keeping pdfviewer.html at full 2.5x-3.0x clarity.
 */
export async function HEAD(req, context) {
  const params = await context.params;
  const fileId = String(params?.fileId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!fileId || fileId.length < 15) {
    return new NextResponse(null, { status: 400 });
  }
  const cache = getPdfCache();
  const headers = new Headers({
    'Content-Type': 'application/pdf',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Content-Disposition': 'inline',
  });
  if (cache.has(fileId)) {
    headers.set('Content-Length', String(cache.get(fileId).byteLength));
  }
  return new NextResponse(null, { status: 200, headers });
}

export async function GET(req, context) {
  try {
    const params = await context.params;
    const rawId = params?.fileId || '';
    const fileId = String(rawId).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!fileId || fileId.length < 15) {
      return NextResponse.json({ error: 'Invalid Google Drive file ID' }, { status: 400 });
    }

    const rangeHeader = req.headers.get('range');
    const cache = getPdfCache();
    if (cache.has(fileId)) {
      const cachedBuf = cache.get(fileId);
      // Touch LRU
      cache.delete(fileId);
      cache.set(fileId, cachedBuf);
      return serveFromBuffer(cachedBuf, rangeHeader);
    }

    const driveUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
    const reqHeaders = new Headers();
    if (rangeHeader) {
      reqHeaders.set('Range', rangeHeader);
      warmPdfInBackground(fileId);
    }
    reqHeaders.set('User-Agent', 'Mozilla/5.0 (compatible; ExamJK/1.0)');

    const upstream = await fetch(driveUrl, {
      method: 'GET',
      headers: reqHeaders,
      redirect: 'follow',
    });

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: `Failed to fetch PDF from Google Drive (${upstream.status})` },
        { status: upstream.status || 502 }
      );
    }

    // Stream immediately to client with 0ms delay; tee into RAM cache in background if <= 25MB
    const contentLength = Number(upstream.headers.get('content-length') || 0);
    const resHeaders = new Headers();
    resHeaders.set('Content-Type', 'application/pdf');
    resHeaders.set('Accept-Ranges', 'bytes');
    resHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
    resHeaders.set('Content-Disposition', 'inline');

    if (contentLength) resHeaders.set('Content-Length', String(contentLength));
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) resHeaders.set('Content-Range', contentRange);

    if (upstream.status === 200 && !rangeHeader && upstream.body && (contentLength === 0 || contentLength <= MAX_CACHE_FILE_BYTES)) {
      const [clientStream, cacheStream] = upstream.body.tee();
      // Background cache population without delaying first byte to client
      (async () => {
        try {
          const reader = cacheStream.getReader();
          const chunks = [];
          let totalBytes = 0;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              totalBytes += value.byteLength;
              if (totalBytes > MAX_CACHE_FILE_BYTES) {
                reader.cancel().catch(() => {});
                return;
              }
              chunks.push(value);
            }
          }
          if (totalBytes > 1000) {
            setCachedPdf(fileId, Buffer.concat(chunks, totalBytes));
          }
        } catch {}
      })();
      return new NextResponse(clientStream, {
        status: 200,
        headers: resHeaders,
      });
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: resHeaders,
    });
  } catch (err) {
    console.error('Google Drive PDF proxy error:', err);
    return NextResponse.json({ error: 'Unable to stream PDF from Google Drive' }, { status: 500 });
  }
}
