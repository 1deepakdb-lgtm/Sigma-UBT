/**
 * UBT Exam Set Exporter (8-Page A4 PDF & Word .docx Generator)
 *
 * Layout Rules:
 * - Separate Reading (Q1–Q20, Pages 1–4) and Listening (Q21–Q40, Pages 5–8) inside ONE document.
 * - Strictly 8 pages total (5 questions per page).
 * - Question format:
 *     `<qNum>. <Question text>`
 *     Optional passage/description, embedded image (if any), audio/video info (if any)
 *     Below: Option 1 [TAB] Option 2 [TAB] Option 3 [TAB] Option 4 (with option images/audio if present)
 * - Exports both `.pdf` (via jsPDF + html2canvas with Korean/Nepali font support) and `.docx` (native Word OOXML with real tabs & embedded PNG images).
 */

const OPTION_SYMBOLS = ['①', '②', '③', '④'];

function stripHtmlTags(str) {
  if (!str) return '';
  return String(str)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getSafeFileSlug(name) {
  const cleaned = String(name || 'UBT_SET')
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '_');
  return cleaned || 'UBT_SET';
}

function formatMediaLabel(url, kind = 'Audio') {
  if (!url) return '';
  const raw = String(url).trim();
  if (!raw) return '';
  if (raw.startsWith('data:')) {
    return `[${kind} Attached]`;
  }
  try {
    const cleanPath = raw.split('?')[0].split('#')[0];
    const parts = cleanPath.split('/').filter(Boolean);
    const tail = parts.length > 0 ? decodeURIComponent(parts[parts.length - 1]) : raw;
    return tail.length > 52 ? `${tail.slice(0, 49)}...` : tail;
  } catch {
    return raw.length > 52 ? `${raw.slice(0, 49)}...` : raw;
  }
}

function resolveAbsoluteMediaUrl(url) {
  if (!url || typeof window === 'undefined') return String(url || '');
  const s = String(url).trim();
  if (!s || s.startsWith('data:') || s.startsWith('blob:') || s.startsWith('http://') || s.startsWith('https://')) {
    return s;
  }
  return `${window.location.origin}${s.startsWith('/') ? s : `/${s}`}`;
}

function normalizeQuestionSlot(rawQ, slotNum) {
  const isListening = slotNum > 20;
  const rawOpts = Array.isArray(rawQ?.options) ? rawQ.options : [];
  const options = [0, 1, 2, 3].map((idx) => {
    const opt = rawOpts[idx];
    if (typeof opt === 'string') {
      return { text: stripHtmlTags(opt), image: '', audio: '', video: '' };
    }
    return {
      text: stripHtmlTags(opt?.text || ''),
      image: opt?.image || '',
      audio: opt?.audio || '',
      video: opt?.video || ''
    };
  });

  let headingText = stripHtmlTags(rawQ?.mainHeading || rawQ?.question || rawQ?.title || '');
  // Avoid duplicating leading "1." or "[1]" if already matches slotNum cleanly
  headingText = headingText.replace(new RegExp(`^\\s*${slotNum}\\s*[\\.)]\\s*`), '').trim();
  if (!headingText) {
    headingText = isListening
      ? '다음을 듣고 물음에 알맞은 것을 고르십시오.'
      : '다음을 읽고 물음에 알맞은 것을 고르십시오.';
  }

  const descRaw = stripHtmlTags(rawQ?.description || rawQ?.passage || '');
  const description = descRaw && descRaw !== headingText ? descRaw : '';

  return {
    qIndex: slotNum,
    isListening,
    headingText,
    description,
    image: rawQ?.image || '',
    audio: rawQ?.audio || rawQ?.audioUrl || '',
    video: rawQ?.video || rawQ?.videoUrl || '',
    options
  };
}

/**
 * Resolve complete 40 questions (Q1–Q20 Reading + Q21–Q40 Listening) for an Exam Set.
 * Combines passed UI state questions with `/api/admin/questions` DB records when available.
 */
export async function resolveSetQuestionsForExport({ setName, setId = null, localQuestions = [] }) {
  const upperName = String(setName || '').trim().toUpperCase();
  const bySlot = new Map();

  const mergeQuestions = (list) => {
    if (!Array.isArray(list)) return;
    for (const q of list) {
      if (!q) continue;
      const qSet = String(q.set || q.examSet?.name || '').trim().toUpperCase();
      const qSetId = q.examSetId || q.setId || q.examSet?.id || null;
      const matches = (setId && qSetId && String(qSetId) === String(setId)) || (upperName && qSet === upperName);
      if (!matches && list === localQuestions) continue;

      const slot = Number(q.qIndex || q.questionHeading || q.qNumber || q.number);
      if (!Number.isFinite(slot) || slot < 1 || slot > 40) continue;

      const prev = bySlot.get(slot);
      if (!prev) {
        bySlot.set(slot, q);
      } else {
        // Merge richer fields cleanly so media/text isn't dropped
        bySlot.set(slot, {
          ...prev,
          ...q,
          mainHeading: q.mainHeading || prev.mainHeading,
          description: q.description || prev.description,
          image: q.image || prev.image,
          audio: q.audio || prev.audio,
          video: q.video || prev.video,
          options: (Array.isArray(q.options) && q.options.some((o) => (typeof o === 'string' ? o : o?.text || o?.image || o?.audio)))
            ? q.options
            : prev.options
        });
      }
    }
  };

  mergeQuestions(localQuestions);

  // Fetch authoritative server DB questions if online / missing any slots
  if (typeof window !== 'undefined' && (setId || upperName)) {
    try {
      const qs = setId
        ? `setId=${encodeURIComponent(setId)}`
        : `setName=${encodeURIComponent(upperName)}`;
      const res = await fetch(`/api/admin/questions?${qs}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.questions)) {
          mergeQuestions(data.questions);
        }
      }
    } catch {
      // Fallback safely to state/localStorage questions
    }
  }

  const normalized = [];
  for (let i = 1; i <= 40; i++) {
    normalized.push(normalizeQuestionSlot(bySlot.get(i) || null, i));
  }

  // Strictly 8 pages: Pages 1–4 = Reading (Q1–Q20, 5 per page), Pages 5–8 = Listening (Q21–Q40, 5 per page)
  const pages = [];
  for (let p = 0; p < 8; p++) {
    const start = p * 5;
    pages.push({
      pageNumber: p + 1,
      totalPages: 8,
      section: p < 4 ? 'Reading' : 'Listening',
      sectionTitle: p < 4 ? 'PART 1: READING (읽기 • Q1–Q20)' : 'PART 2: LISTENING (듣기 • Q21–Q40)',
      questions: normalized.slice(start, start + 5)
    });
  }

  return { normalized, pages };
}

/**
 * Convert any image URL/dataURI into clean PNG Data URL + pixel dimensions for both PDF and Word.
 */
async function loadImageAsPngData(src) {
  if (!src || typeof window === 'undefined') return null;

  const toPngFromBlobOrUrl = async (imgUrl) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width || 240;
          const h = img.naturalHeight || img.height || 160;
          const maxDim = 900;
          const scale = Math.min(1, maxDim / Math.max(w, h));
          const cw = Math.max(1, Math.round(w * scale));
          const ch = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          const dataUrl = canvas.toDataURL('image/png');
          const b64 = dataUrl.split(',')[1] || '';
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          resolve({ dataUrl, bytes, width: cw, height: ch });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = imgUrl;
    });
  };

  const trimmed = String(src).trim();
  if (trimmed.startsWith('data:image/')) {
    return toPngFromBlobOrUrl(trimmed);
  }

  try {
    const res = await fetch(trimmed, { mode: 'cors' });
    if (res.ok) {
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const result = await toPngFromBlobOrUrl(objUrl);
      URL.revokeObjectURL(objUrl);
      if (result) return result;
    }
  } catch {
    // Fallback to direct Image element load
  }

  return toPngFromBlobOrUrl(trimmed);
}

async function preloadAllImages(questions) {
  const uniqueUrls = new Set();
  for (const q of questions) {
    if (q.image) uniqueUrls.add(q.image);
    for (const opt of q.options) {
      if (opt.image) uniqueUrls.add(opt.image);
    }
  }

  const cache = new Map();
  await Promise.all(
    Array.from(uniqueUrls).map(async (u) => {
      const loaded = await loadImageAsPngData(u);
      if (loaded) cache.set(u, loaded);
    })
  );
  return cache;
}

/**
 * EXPORT 1: 8-Page A4 PDF Download (Reading Q1–Q20 Pages 1–4 + Listening Q21–Q40 Pages 5–8)
 */
export async function downloadUbtSetAsPdf({ setName, packageName = '', setId = null, localQuestions = [] }) {
  const { normalized, pages } = await resolveSetQuestionsForExport({ setName, setId, localQuestions });
  const imageMap = await preloadAllImages(normalized);

  const [{ jsPDF }, html2canvasModule] = await Promise.all([
    import('jspdf'),
    import('html2canvas')
  ]);
  const html2canvas = html2canvasModule.default || html2canvasModule;

  // Fixed A4 pixel box (96 DPI ratio: 794 x 1123)
  const PAGE_W = 794;
  const PAGE_H = 1123;

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = `${PAGE_W}px`;
  host.style.backgroundColor = '#ffffff';
  host.style.zIndex = '-1';
  document.body.appendChild(host);

  try {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    const pageWidthMm = doc.internal.pageSize.getWidth();
    const pageHeightMm = doc.internal.pageSize.getHeight();

    for (let pIdx = 0; pIdx < pages.length; pIdx++) {
      const pageData = pages[pIdx];
      const isSectionStart = pageData.pageNumber === 1 || pageData.pageNumber === 5;
      const isListeningPage = pageData.section === 'Listening';

      const pageEl = document.createElement('div');
      pageEl.style.width = `${PAGE_W}px`;
      pageEl.style.height = `${PAGE_H}px`;
      pageEl.style.backgroundColor = '#ffffff';
      pageEl.style.color = '#0f172a';
      pageEl.style.fontFamily = '"Noto Sans KR", "Noto Sans Devanagari", "Malgun Gothic", "Apple SD Gothic Neo", Arial, sans-serif';
      pageEl.style.boxSizing = 'border-box';
      pageEl.style.padding = '22px 30px 18px 30px';
      pageEl.style.display = 'flex';
      pageEl.style.flexDirection = 'column';
      pageEl.style.justifyContent = 'space-between';
      pageEl.style.overflow = 'hidden';

      const headerHtml = `
        <div style="border-bottom: 2px solid ${isListeningPage ? '#6d28d9' : '#1e3a8a'}; padding-bottom: 6px; margin-bottom: 10px; flex-shrink: 0;">
          ${isSectionStart ? `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom: 3px;">
              <div style="font-size: 15px; font-weight: 800; color: #0f172a;">
                ${escapeHtml(setName || 'UBT EXAM SET')}${packageName ? ` <span style="font-size:11px; font-weight:600; color:#475569;">(${escapeHtml(packageName)})</span>` : ''}
              </div>
              <div style="font-size: 11px; font-weight: 800; color: #ffffff; background: ${isListeningPage ? '#6d28d9' : '#1e3a8a'}; padding: 3px 10px; border-radius: 4px;">
                ${escapeHtml(pageData.sectionTitle)}
              </div>
            </div>
          ` : `
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size: 12px; font-weight: 800; color: #1e293b;">${escapeHtml(setName || 'UBT EXAM SET')}</span>
              <span style="font-size: 11px; font-weight: 700; color: ${isListeningPage ? '#6d28d9' : '#1e3a8a'};">${escapeHtml(pageData.sectionTitle)}</span>
            </div>
          `}
        </div>
      `;

      const questionsHtml = pageData.questions.map((q) => {
        const qPng = q.image ? imageMap.get(q.image)?.dataUrl : null;
        const audioLabel = q.audio ? formatMediaLabel(q.audio, 'Audio') : '';
        const videoLabel = q.video ? formatMediaLabel(q.video, 'Video') : '';
        const hasAnyOptImage = q.options.some((o) => Boolean(o.image && imageMap.get(o.image)?.dataUrl));

        const optColsHtml = q.options.map((opt, idx) => {
          const optPng = opt.image ? imageMap.get(opt.image)?.dataUrl : null;
          const optAudioLbl = opt.audio ? formatMediaLabel(opt.audio, 'Audio') : '';
          const optVideoLbl = opt.video ? formatMediaLabel(opt.video, 'Video') : '';
          const mediaTags = [
            optAudioLbl ? `<span style="color:#6d28d9; font-size:9.5px; font-weight:700;">🔊 ${escapeHtml(optAudioLbl)}</span>` : '',
            optVideoLbl ? `<span style="color:#0369a1; font-size:9.5px; font-weight:700;">🎬 ${escapeHtml(optVideoLbl)}</span>` : ''
          ].filter(Boolean).join(' ');

          return `
            <div style="min-width:0; font-size: 11.5px; line-height: 1.32; color: #1e293b; overflow-wrap: break-word; word-break: break-word;">
              <div>
                <span style="font-weight: 700; color: #0f172a;">${OPTION_SYMBOLS[idx]}</span>
                <span>${escapeHtml(opt.text || (optPng || optAudioLbl || optVideoLbl ? '' : '—'))}</span>
              </div>
              ${optPng ? `<div style="margin-top:3px;"><img src="${optPng}" style="max-height:44px; max-width:100%; object-fit:contain; display:block; border:1px solid #cbd5e1; border-radius:3px; padding:1px; background:#fff;" /></div>` : ''}
              ${mediaTags ? `<div style="margin-top:2px;">${mediaTags}</div>` : ''}
            </div>
          `;
        }).join('');

        return `
          <div class="ubt-export-q-block" style="border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 11px; margin-bottom: 8px; background-color: #ffffff;">
            <div style="font-size: 12.2px; font-weight: 700; color: #0f172a; line-height: 1.35;">
              ${q.qIndex}. ${escapeHtml(q.headingText)}
            </div>
            ${q.description ? `
              <div style="margin-top: 4px; padding: 5px 8px; background-color: #f8fafc; border-left: 3px solid #94a3b8; font-size: 11px; line-height: 1.34; color: #334155; white-space: pre-wrap;">${escapeHtml(q.description)}</div>
            ` : ''}
            ${(qPng || audioLabel || videoLabel) ? `
              <div style="margin-top: 5px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px;">
                ${qPng ? `<img src="${qPng}" style="max-height: 78px; max-width: 240px; object-fit: contain; border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px; background: #fff;" />` : ''}
                ${audioLabel ? `<div style="font-size: 10.5px; font-weight: 700; color: #5b21b6; background: #f3e8ff; border: 1px solid #d8b4fe; padding: 3px 8px; border-radius: 4px;">🔊 Audio: ${escapeHtml(audioLabel)}</div>` : ''}
                ${videoLabel ? `<div style="font-size: 10.5px; font-weight: 700; color: #0369a1; background: #e0f2fe; border: 1px solid #bae6fd; padding: 3px 8px; border-radius: 4px;">🎬 Video: ${escapeHtml(videoLabel)}</div>` : ''}
              </div>
            ` : ''}
            <div style="margin-top: 6px; padding-left: 12px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: 12px; row-gap: 4px; align-items: start; ${hasAnyOptImage ? 'padding-top: 2px;' : ''}">
              ${optColsHtml}
            </div>
          </div>
        `;
      }).join('');

      const footerHtml = `
        <div style="border-top: 1px solid #cbd5e1; padding-top: 5px; display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; color: #64748b; flex-shrink: 0;">
          <span>${escapeHtml(setName || 'UBT SET')} • ${isListeningPage ? 'Listening (21–40)' : 'Reading (1–20)'}</span>
          <span style="font-weight: 700; color: #334155;">Page ${pageData.pageNumber} of 8</span>
        </div>
      `;

      pageEl.innerHTML = `
        ${headerHtml}
        <div class="ubt-page-body" style="flex: 1 1 auto; display: flex; flex-direction: column; justify-content: flex-start; overflow: hidden;">
          <div class="ubt-page-inner" style="transform-origin: top left; width: 100%;">
            ${questionsHtml}
          </div>
        </div>
        ${footerHtml}
      `;

      host.innerHTML = '';
      host.appendChild(pageEl);

      // Fit inner content cleanly inside the A4 page so 5 questions never get clipped even with long passages/images
      const bodyEl = pageEl.querySelector('.ubt-page-body');
      const innerEl = pageEl.querySelector('.ubt-page-inner');
      if (bodyEl && innerEl) {
        const availH = bodyEl.clientHeight;
        const neededH = innerEl.scrollHeight;
        if (availH > 0 && neededH > availH) {
          const fitScale = Math.max(0.62, Math.min(1, availH / neededH));
          innerEl.style.transform = `scale(${fitScale})`;
          innerEl.style.width = `${(100 / fitScale).toFixed(2)}%`;
        }
      }

      const canvas = await html2canvas(pageEl, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        width: PAGE_W,
        height: PAGE_H,
        logging: false
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      if (pIdx > 0) doc.addPage();
      doc.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
    }

    doc.save(`${getSafeFileSlug(setName)}_8Pages.pdf`);
  } finally {
    if (host.parentNode) host.parentNode.removeChild(host);
  }
}

/**
 * Pure JS CRC32 + Uncompressed PKZIP builder for valid `.docx` files (zero runtime dependencies)
 */
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32Bytes(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipUint8Array(entries) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = entry.data instanceof Uint8Array ? entry.data : encoder.encode(entry.data);
    const crc = crc32Bytes(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + filename)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true);      // STORE (method 0)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    localParts.push(lfh, dataBytes);

    // Central Directory Header (46 bytes + filename)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    centralParts.push(cdh);
    offset += lfh.length + dataBytes.length;
  }

  let cdSize = 0;
  for (const part of centralParts) cdSize += part.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

function buildWordImageRunXml({ rId, docPrId, name, widthPx, heightPx, maxWidthPx, maxHeightPx }) {
  const scale = Math.min(1, maxWidthPx / Math.max(1, widthPx), maxHeightPx / Math.max(1, heightPx));
  const cx = Math.max(9525, Math.round(widthPx * scale * 9525));
  const cy = Math.max(9525, Math.round(heightPx * scale * 9525));
  const safeName = escapeXml(name || `image_${docPrId}.png`);

  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${docPrId}" name="${safeName}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${safeName}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}

/**
 * Build raw `.docx` Uint8Array (usable in browser download and Node tests).
 */
export function buildUbtWordDocxBytes({ setName, packageName = '', pages, imageMap = new Map() }) {
  const mediaEntries = [];
  const relEntries = [];
  let relIdCounter = 2; // rId1 reserved for styles.xml
  let docPrCounter = 1;

  const registerImageRel = (imgUrl) => {
    const imgObj = imageMap.get(imgUrl);
    if (!imgObj || !imgObj.bytes) return null;
    const idx = mediaEntries.length + 1;
    const fileName = `image_${idx}.png`;
    const rId = `rId${relIdCounter++}`;
    mediaEntries.push({ name: `word/media/${fileName}`, data: imgObj.bytes });
    relEntries.push(
      `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${fileName}"/>`
    );
    return { rId, fileName, width: imgObj.width, height: imgObj.height };
  };

  const registerHyperlinkRel = (url) => {
    const abs = resolveAbsoluteMediaUrl(url);
    if (!abs || abs.startsWith('data:') || abs.startsWith('blob:')) return null;
    const rId = `rId${relIdCounter++}`;
    relEntries.push(
      `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escapeXml(abs)}" TargetMode="External"/>`
    );
    return rId;
  };

  const bodyParts = [];

  pages.forEach((pageData, pIdx) => {
    const isSectionStart = pageData.pageNumber === 1 || pageData.pageNumber === 5;
    const isListeningPage = pageData.section === 'Listening';

    // Page header banner
    if (isSectionStart) {
      bodyParts.push(
        `<w:p><w:pPr><w:spacing w:before="0" w:after="40"/><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="4" w:color="${isListeningPage ? '6D28D9' : '1E3A8A'}"/></w:pBdr></w:pPr>` +
        `<w:r><w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="0F172A"/></w:rPr><w:t xml:space="preserve">${escapeXml(setName || 'UBT EXAM SET')}${packageName ? ` (${escapeXml(packageName)})` : ''}   |   </w:t></w:r>` +
        `<w:r><w:rPr><w:b/><w:sz w:val="20"/><w:color w:val="${isListeningPage ? '6D28D9' : '1E3A8A'}"/></w:rPr><w:t>${escapeXml(pageData.sectionTitle)}</w:t></w:r></w:p>`
      );
    } else {
      bodyParts.push(
        `<w:p><w:pPr><w:spacing w:before="0" w:after="40"/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="3" w:color="${isListeningPage ? '6D28D9' : '1E3A8A'}"/></w:pBdr></w:pPr>` +
        `<w:r><w:rPr><w:b/><w:sz w:val="18"/><w:color w:val="334155"/></w:rPr><w:t xml:space="preserve">${escapeXml(setName || 'UBT EXAM SET')} — ${escapeXml(pageData.sectionTitle)} (Page ${pageData.pageNumber}/8)</w:t></w:r></w:p>`
      );
    }

    // 5 Questions per page
    pageData.questions.forEach((q) => {
      // 1. Question Number + Question Text right beside it
      bodyParts.push(
        `<w:p><w:pPr><w:spacing w:before="90" w:after="40"/><w:keepNext/></w:pPr>` +
        `<w:r><w:rPr><w:b/><w:sz w:val="20"/><w:color w:val="0F172A"/></w:rPr><w:t xml:space="preserve">${q.qIndex}. ${escapeXml(q.headingText)}</w:t></w:r></w:p>`
      );

      // 2. Passage / Description (if present)
      if (q.description) {
        const lines = q.description.split('\n').filter((l) => l.trim().length > 0);
        lines.forEach((line) => {
          bodyParts.push(
            `<w:p><w:pPr><w:ind w:left="260"/><w:spacing w:before="15" w:after="25"/></w:pPr>` +
            `<w:r><w:rPr><w:sz w:val="18"/><w:color w:val="334155"/></w:rPr><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`
          );
        });
      }

      // 3. Question Image (if present)
      if (q.image) {
        const imgRel = registerImageRel(q.image);
        if (imgRel) {
          const runXml = buildWordImageRunXml({
            rId: imgRel.rId,
            docPrId: docPrCounter++,
            name: imgRel.fileName,
            widthPx: imgRel.width,
            heightPx: imgRel.height,
            maxWidthPx: 230,
            maxHeightPx: 92
          });
          bodyParts.push(
            `<w:p><w:pPr><w:ind w:left="260"/><w:spacing w:before="20" w:after="35"/></w:pPr>${runXml}</w:p>`
          );
        }
      }

      // 4. Question Audio / Video (if present)
      if (q.audio || q.video) {
        const mediaRuns = [];
        if (q.audio) {
          const audioLbl = formatMediaLabel(q.audio, 'Audio');
          const linkRelId = registerHyperlinkRel(q.audio);
          const textRun = `<w:r><w:rPr><w:i/><w:b/><w:sz w:val="17"/><w:color w:val="5B21B6"/></w:rPr><w:t xml:space="preserve">[Audio: ${escapeXml(audioLbl)}]</w:t></w:r>`;
          mediaRuns.push(linkRelId ? `<w:hyperlink r:id="${linkRelId}">${textRun}</w:hyperlink>` : textRun);
        }
        if (q.video) {
          if (mediaRuns.length > 0) mediaRuns.push(`<w:r><w:t xml:space="preserve">   </w:t></w:r>`);
          const videoLbl = formatMediaLabel(q.video, 'Video');
          const linkRelId = registerHyperlinkRel(q.video);
          const textRun = `<w:r><w:rPr><w:i/><w:b/><w:sz w:val="17"/><w:color w:val="0369A1"/></w:rPr><w:t xml:space="preserve">[Video: ${escapeXml(videoLbl)}]</w:t></w:r>`;
          mediaRuns.push(linkRelId ? `<w:hyperlink r:id="${linkRelId}">${textRun}</w:hyperlink>` : textRun);
        }
        bodyParts.push(
          `<w:p><w:pPr><w:ind w:left="260"/><w:spacing w:before="15" w:after="35"/></w:pPr>${mediaRuns.join('')}</w:p>`
        );
      }

      // 5. Options 1..4 underneath separated by explicit Tab stops (`Option 1 \t Option 2 \t Option 3 \t Option 4`)
      const tabStopsXml = `<w:tabs><w:tab w:val="left" w:pos="2720"/><w:tab w:val="left" w:pos="5220"/><w:tab w:val="left" w:pos="7720"/></w:tabs>`;
      const optTextRuns = [];
      const optImgRuns = [];
      let anyOptImage = false;

      q.options.forEach((opt, idx) => {
        if (idx > 0) {
          optTextRuns.push(`<w:r><w:tab/></w:r>`);
          optImgRuns.push(`<w:r><w:tab/></w:r>`);
        }
        const mediaTags = [
          opt.audio ? `[Audio: ${formatMediaLabel(opt.audio, 'Audio')}]` : '',
          opt.video ? `[Video: ${formatMediaLabel(opt.video, 'Video')}]` : ''
        ].filter(Boolean).join(' ');

        const displayTxt = [opt.text || '', mediaTags].filter(Boolean).join(' ').trim() || (opt.image ? '' : '—');
        optTextRuns.push(
          `<w:r><w:rPr><w:b/><w:sz w:val="18"/><w:color w:val="0F172A"/></w:rPr><w:t xml:space="preserve">${OPTION_SYMBOLS[idx]} </w:t></w:r>` +
          `<w:r><w:rPr><w:sz w:val="18"/><w:color w:val="1E293B"/></w:rPr><w:t xml:space="preserve">${escapeXml(displayTxt)}</w:t></w:r>`
        );

        if (opt.image) {
          const optImgRel = registerImageRel(opt.image);
          if (optImgRel) {
            anyOptImage = true;
            optImgRuns.push(
              buildWordImageRunXml({
                rId: optImgRel.rId,
                docPrId: docPrCounter++,
                name: optImgRel.fileName,
                widthPx: optImgRel.width,
                heightPx: optImgRel.height,
                maxWidthPx: 115,
                maxHeightPx: 48
              })
            );
          }
        }
      });

      bodyParts.push(
        `<w:p><w:pPr><w:ind w:left="260"/>${tabStopsXml}<w:spacing w:before="20" w:after="${anyOptImage ? '20' : '70'}"/></w:pPr>${optTextRuns.join('')}</w:p>`
      );

      if (anyOptImage) {
        bodyParts.push(
          `<w:p><w:pPr><w:ind w:left="260"/>${tabStopsXml}<w:spacing w:before="10" w:after="70"/></w:pPr>${optImgRuns.join('')}</w:p>`
        );
      }
    });

    // Explicit page break after pages 1..7 so document stays strictly 8 pages (20 Reading / 4p + 20 Listening / 4p)
    if (pIdx < pages.length - 1) {
      bodyParts.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
    }
  });

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>
    ${bodyParts.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="680" w:right="820" w:bottom="680" w:left="820" w:header="400" w:footer="400" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Noto Sans KR" w:hAnsi="Noto Sans KR" w:eastAsia="Malgun Gothic" w:cs="Nirmala UI"/>
        <w:sz w:val="19"/>
        <w:szCs w:val="19"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
  </w:style>
</w:styles>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  ${relEntries.join('\n  ')}
</Relationships>`;

  return buildZipUint8Array([
    { name: '[Content_Types].xml', data: contentTypesXml },
    { name: '_rels/.rels', data: rootRelsXml },
    { name: 'word/document.xml', data: documentXml },
    { name: 'word/styles.xml', data: stylesXml },
    { name: 'word/_rels/document.xml.rels', data: docRelsXml },
    ...mediaEntries
  ]);
}

/**
 * EXPORT 2: 8-Page Word (.docx) Download (Reading Q1–Q20 + Listening Q21–Q40)
 */
export async function downloadUbtSetAsWord({ setName, packageName = '', setId = null, localQuestions = [] }) {
  const { normalized, pages } = await resolveSetQuestionsForExport({ setName, setId, localQuestions });
  const imageMap = await preloadAllImages(normalized);
  const docxBytes = buildUbtWordDocxBytes({ setName, packageName, pages, imageMap });

  const blob = new Blob([docxBytes], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${getSafeFileSlug(setName)}_8Pages.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
