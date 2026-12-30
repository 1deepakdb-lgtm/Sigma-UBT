import { NextResponse } from 'next/server';
import { VOCABULARY_LIST, searchDictionary, getSearchSuggestions, romanizeKorean, romanizeNepali, getKoreanPronunciationWithBatchim, koreanToNepaliRomanized } from '@/lib/dictionaryData';
import { JAPANESE_VOCABULARY, ALL_JAPANESE_DICTIONARY, JAPANESE_KANJI_LIST, searchJapaneseDictionary, getJapaneseSearchSuggestions, romajiToNepaliPhonetic } from '@/lib/japaneseDictionaryData';
import { getKoreanWordRelations } from '@/lib/koreanRelationsData';

export const dynamic = 'force-dynamic';

// In-memory server cache for instant (<1ms) repeat dictionary lookups
const DICT_QUERY_CACHE = new Map();
function getCachedQueryResult(key) {
  return DICT_QUERY_CACHE.get(key) || null;
}
function setCachedQueryResult(key, val) {
  if (DICT_QUERY_CACHE.size > 600) {
    const firstKey = DICT_QUERY_CACHE.keys().next().value;
    if (firstKey) DICT_QUERY_CACHE.delete(firstKey);
  }
  DICT_QUERY_CACHE.set(key, val);
}

function buildAudioLinks(item) {
  const koSlug = (item.koreanRomanized || 'korean').replace(/[^a-zA-Z0-9]/g, '_');
  const neSlug = (item.nepaliRomanized || 'nepali').replace(/[^a-zA-Z0-9]/g, '_');
  const enSlug = (item.english || 'english').replace(/[^a-zA-Z0-9]/g, '_');

  return {
    ...item,
    audio: {
      korean: {
        female: `/api/tts?text=${encodeURIComponent(item.korean)}&lang=ko&gender=female&voice=ko-KR-SunHiNeural`,
        femaleDownload: `/api/tts?text=${encodeURIComponent(item.korean)}&lang=ko&gender=female&voice=ko-KR-SunHiNeural&download=true&filename=${koSlug}_ko_female.mp3`,
        male: `/api/tts?text=${encodeURIComponent(item.korean)}&lang=ko&gender=male&voice=ko-KR-InJoonNeural`,
        maleDownload: `/api/tts?text=${encodeURIComponent(item.korean)}&lang=ko&gender=male&voice=ko-KR-InJoonNeural&download=true&filename=${koSlug}_ko_male.mp3`,
      },
      nepali: {
        female: `/api/tts?text=${encodeURIComponent(item.nepali)}&lang=ne&gender=female&voice=ne-NP-HemkalaNeural`,
        femaleDownload: `/api/tts?text=${encodeURIComponent(item.nepali)}&lang=ne&gender=female&voice=ne-NP-HemkalaNeural&download=true&filename=${neSlug}_ne_female.mp3`,
        male: `/api/tts?text=${encodeURIComponent(item.nepali)}&lang=ne&gender=male&voice=ne-NP-SagarNeural`,
        maleDownload: `/api/tts?text=${encodeURIComponent(item.nepali)}&lang=ne&gender=male&voice=ne-NP-SagarNeural&download=true&filename=${neSlug}_ne_male.mp3`,
      },
      english: {
        female: `/api/tts?text=${encodeURIComponent(item.english)}&lang=en&gender=female&voice=en-US-JennyNeural`,
        femaleDownload: `/api/tts?text=${encodeURIComponent(item.english)}&lang=en&gender=female&voice=en-US-JennyNeural&download=true&filename=${enSlug}_en_female.mp3`,
        male: `/api/tts?text=${encodeURIComponent(item.english)}&lang=en&gender=male&voice=en-US-ChristopherNeural`,
        maleDownload: `/api/tts?text=${encodeURIComponent(item.english)}&lang=en&gender=male&voice=en-US-ChristopherNeural&download=true&filename=${enSlug}_en_male.mp3`,
      }
    }
  };
}

function buildJapaneseAudioLinks(item) {
  const jaWord = item.japaneseSpoken || item.japanese || '';
  const jaSlug = (item.japaneseRomanized || 'japanese').replace(/[^a-zA-Z0-9]/g, '_');
  const neSlug = (item.nepaliRomanized || 'nepali').replace(/[^a-zA-Z0-9]/g, '_');
  const enSlug = (item.english || 'english').replace(/[^a-zA-Z0-9]/g, '_');

  return {
    ...item,
    // Add backward-compatible korean fields so generic renderers can work without error if needed
    korean: item.japanese,
    koreanWritten: item.japaneseWritten || item.japanese,
    koreanSpoken: item.japaneseSpoken || item.japanese,
    koreanRomanized: item.japaneseRomanized,
    koreanNepaliRomanized: item.japaneseNepaliRomanized,
    audio: {
      japanese: {
        female: `/api/tts?text=${encodeURIComponent(jaWord)}&lang=ja&gender=female&voice=ja-JP-NanamiNeural`,
        femaleDownload: `/api/tts?text=${encodeURIComponent(jaWord)}&lang=ja&gender=female&voice=ja-JP-NanamiNeural&download=true&filename=${jaSlug}_ja_female.mp3`,
        male: `/api/tts?text=${encodeURIComponent(jaWord)}&lang=ja&gender=male&voice=ja-JP-KeitaNeural`,
        maleDownload: `/api/tts?text=${encodeURIComponent(jaWord)}&lang=ja&gender=male&voice=ja-JP-KeitaNeural&download=true&filename=${jaSlug}_ja_male.mp3`,
      },
      korean: {
        female: `/api/tts?text=${encodeURIComponent(jaWord)}&lang=ja&gender=female&voice=ja-JP-NanamiNeural`,
        femaleDownload: `/api/tts?text=${encodeURIComponent(jaWord)}&lang=ja&gender=female&voice=ja-JP-NanamiNeural&download=true&filename=${jaSlug}_ja_female.mp3`,
        male: `/api/tts?text=${encodeURIComponent(jaWord)}&lang=ja&gender=male&voice=ja-JP-KeitaNeural`,
        maleDownload: `/api/tts?text=${encodeURIComponent(jaWord)}&lang=ja&gender=male&voice=ja-JP-KeitaNeural&download=true&filename=${jaSlug}_ja_male.mp3`,
      },
      nepali: {
        female: `/api/tts?text=${encodeURIComponent(item.nepali)}&lang=ne&gender=female`,
        femaleDownload: `/api/tts?text=${encodeURIComponent(item.nepali)}&lang=ne&gender=female&download=true&filename=${neSlug}_ne_female.mp3`,
        male: `/api/tts?text=${encodeURIComponent(item.nepali)}&lang=ne&gender=male`,
        maleDownload: `/api/tts?text=${encodeURIComponent(item.nepali)}&lang=ne&gender=male&download=true&filename=${neSlug}_ne_male.mp3`,
      },
      english: {
        female: `/api/tts?text=${encodeURIComponent(item.english)}&lang=en&gender=female`,
        femaleDownload: `/api/tts?text=${encodeURIComponent(item.english)}&lang=en&gender=female&download=true&filename=${enSlug}_en_female.mp3`,
        male: `/api/tts?text=${encodeURIComponent(item.english)}&lang=en&gender=male`,
        maleDownload: `/api/tts?text=${encodeURIComponent(item.english)}&lang=en&gender=male&download=true&filename=${enSlug}_en_male.mp3`,
      }
    }
  };
}

/**
 * Standard overrides to ensure 100% precision on primary vocabulary
 */
const CORE_OVERRIDES = {
  'boy': { ne: 'केटा / पुरुष', ko: '남자', en: 'Boy' },
  'girl': { ne: 'केटी / महिला', ko: '여자', en: 'Girl' },
  'child': { ne: 'बच्चा / शिशु', ko: '아이', en: 'Child' },
  'children': { ne: 'बालबालिका / बच्चाहरू', ko: '어린이', en: 'Children' },
  'man': { ne: 'पुरुष / केटा', ko: '남자', en: 'Man' },
  'woman': { ne: 'महिला / केटी', ko: '여자', en: 'Woman' },
  'keta': { ne: 'केटा', ko: '남자', en: 'Boy' },
  'keti': { ne: 'केटी', ko: '여자', en: 'Girl' },
  'bachha': { ne: 'बच्चा', ko: '아이', en: 'Child' },
  'pani': { ne: 'पानी', ko: '물', en: 'Water' },
  'ghar': { ne: 'घर', ko: '집', en: 'House' },
  'khana': { ne: 'खाना', ko: '음식', en: 'Food' },
  'bhat': { ne: 'भात', ko: '밥', en: 'Rice / Meal' },
  'gadi': { ne: 'गाडी', ko: '차 / 자동차', en: 'Car' },
  'sathi': { ne: 'साथी', ko: '친구', en: 'Friend' },
  'paisa': { ne: 'पैसा', ko: '돈', en: 'Money' },
  'kukur': { ne: 'कुकुर', ko: '개', en: 'Dog' },
  'biralo': { ne: 'बिरालो', ko: '고양이', en: 'Cat' },
  'ramro': { ne: 'राम्रो', ko: '좋다', en: 'Good' },
  'chhito': { ne: 'छिटो', ko: '빠르다', en: 'Fast' },
  'dhilo': { ne: 'ढिलो', ko: '느리다', en: 'Slow' },
  'tea': { ne: 'चिया', ko: '차', en: 'Tea' },
  'टी': { ne: 'चिया', ko: '차', en: 'Tea' },
  'चिया': { ne: 'चिया', ko: '차', en: 'Tea' },
  'chiya': { ne: 'चिया', ko: '차', en: 'Tea' },
  'coffee': { ne: 'कफी', ko: '커피', en: 'Coffee' },
  'कफी': { ne: 'कफी', ko: '커피', en: 'Coffee' },
  'sister': { ne: 'बहिनी / दिदी', ko: '여동생', en: 'Sister' },
  'बहिनी': { ne: 'बहिनी', ko: '여동생', en: 'Younger sister' },
  'दिदी': { ne: 'दिदी', ko: '언니', en: 'Older sister' },
  'brother': { ne: 'भाइ / दाजु', ko: '남동생', en: 'Brother' },
  'mother': { ne: 'आमा', ko: '어머니', en: 'Mother' },
  'father': { ne: 'बुवा', ko: '아버지', en: 'Father' },
};

/**
 * Google Translate background fetch (matching https://translate.google.com/?sl=auto&tl=ne&op=translate)
 */
async function fetchGoogleTranslate(text, sl = 'auto', tl = 'ne') {
  if (!text || !text.trim()) return '';
  const clean = text.trim();

  try {
    const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${sl}&tl=${tl}&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(1800),
      next: { revalidate: 86400 }
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data[0] && typeof data[0] === 'string') {
        return data[0].trim();
      }
    }
  } catch {}

  // Fallback to MyMemory if Google is unreachable
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${sl === 'auto' ? 'en' : sl}|${tl}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    if (res.ok) {
      const data = await res.json();
      const candidate = data?.responseData?.translatedText || '';
      if (candidate && !candidate.toLowerCase().includes('mymemory')) {
        return candidate.trim();
      }
    }
  } catch {}

  return '';
}

/**
 * Dynamically fetch antonyms (फान्देमाल / 반대말) and synonyms (फिसुदमाल / 비슷한말)
 * for any searchable Korean word using local relations + Datamuse + Google Translate.
 */
async function fetchDatamuseWord(relType, englishWord) {
  if (!englishWord) return '';
  try {
    const url = `https://api.datamuse.com/words?${relType}=${encodeURIComponent(englishWord)}&max=3`;
    const res = await fetch(url, { signal: AbortSignal.timeout(1200) });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        for (const row of data) {
          const w = (row?.word || '').trim();
          if (w && w.toLowerCase() !== englishWord.toLowerCase() && /^[a-zA-Z\s-]+$/.test(w)) {
            return w;
          }
        }
      }
    }
  } catch {}
  return '';
}

async function enrichKoreanRelations(item) {
  if (!item || !item.korean) return item;
  const localRel = getKoreanWordRelations(item);
  const antonyms = [...localRel.antonyms];
  const synonyms = [...localRel.synonyms];

  if (antonyms.length > 0 && synonyms.length > 0) {
    return { ...item, antonyms, synonyms };
  }

  const rawEn = (item.english || '').split(/[\/,;]/)[0].trim();
  const primaryEn = rawEn.replace(/^to\s+/i, '').replace(/\s*\(.*?\)\s*/g, '').trim().toLowerCase();
  if (!primaryEn || !/^[a-zA-Z\s-]+$/.test(primaryEn)) {
    return { ...item, antonyms, synonyms };
  }

  try {
    const [antEn, synEn] = await Promise.all([
      antonyms.length === 0 ? fetchDatamuseWord('rel_ant', primaryEn) : Promise.resolve(''),
      synonyms.length === 0 ? fetchDatamuseWord('rel_syn', primaryEn) : Promise.resolve('')
    ]);

    const baseKo = item.korean.trim();
    const tasks = [];
    if (antEn) {
      tasks.push(
        Promise.all([
          fetchGoogleTranslate(antEn, 'en', 'ko'),
          fetchGoogleTranslate(antEn, 'en', 'ne')
        ]).then(([ko, ne]) => {
          if (ko && ko.trim() && ko.trim() !== baseKo) {
            antonyms.push({ korean: ko.trim(), nepali: ne ? ne.trim() : antEn, english: antEn });
          }
        })
      );
    }
    if (synEn) {
      tasks.push(
        Promise.all([
          fetchGoogleTranslate(synEn, 'en', 'ko'),
          fetchGoogleTranslate(synEn, 'en', 'ne')
        ]).then(([ko, ne]) => {
          if (ko && ko.trim() && ko.trim() !== baseKo && !antonyms.some((a) => a.korean === ko.trim())) {
            synonyms.push({ korean: ko.trim(), nepali: ne ? ne.trim() : synEn, english: synEn });
          }
        })
      );
    }
    if (tasks.length > 0) {
      await Promise.race([
        Promise.all(tasks),
        new Promise((resolve) => setTimeout(resolve, 650))
      ]);
    }
  } catch {}

  return { ...item, antonyms, synonyms };
}

/**
 * Google Input Tools transliterator for Romanized Nepali input
 * Converts Roman letters (e.g. 'kukur', 'biralo', 'sathi') to Devanagari ('कुकुर', 'बिरालो', 'साथी')
 */
async function fetchRomanizedNepali(text) {
  if (!text || !text.trim()) return '';
  try {
    const url = `https://inputtools.google.com/request?text=${encodeURIComponent(text.trim())}&itc=ne-t-i0-und&num=4`;
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    if (res.ok) {
      const data = await res.json();
      const list = data[1]?.[0]?.[1];
      if (Array.isArray(list) && list.length > 0) {
        return list[0].trim();
      }
    }
  } catch {}
  return '';
}

/**
 * Google Translate auto-correction helper for misspelled English/Nepali queries
 */
async function fetchAutoCorrectedQuery(text, sl = 'en') {
  if (!text || !text.trim() || text.trim().length < 3) return '';
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=en&dt=qca&q=${encodeURIComponent(text.trim())}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(900)
    });
    if (res.ok) {
      const data = await res.json();
      const corrected = data?.[7]?.[1];
      if (typeof corrected === 'string' && corrected.trim() && corrected.trim().toLowerCase() !== text.trim().toLowerCase()) {
        return corrected.trim();
      }
    }
  } catch {}
  return '';
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q') || '';
  const langParam = searchParams.get('lang') || '';
  const filter = searchParams.get('filter') || 'all';
  const limit = parseInt(searchParams.get('limit') || '50', 10);

  const cleanQuery = query.trim();
  const isJapaneseScript = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(cleanQuery);
  const isJapaneseMode = langParam === 'ja' || (!langParam && isJapaneseScript);

  const cacheKey = `${isJapaneseMode ? 'ja' : 'ko'}|${filter}|${limit}|${cleanQuery.toLowerCase()}`;
  if (cleanQuery) {
    const cachedPayload = getCachedQueryResult(cacheKey);
    if (cachedPayload) {
      return NextResponse.json(cachedPayload);
    }
  }

  // ----------------------------------------------------
  // JAPANESE MODE (1,000+ Kanji & Vocabulary)
  // ----------------------------------------------------
  if (isJapaneseMode) {
    if (!cleanQuery) {
      const source = (filter === 'kanji' || /^n[1-5]$/i.test(filter) || filter.startsWith('jlpt-') || filter === 'vocab')
        ? searchJapaneseDictionary('', filter)
        : ALL_JAPANESE_DICTIONARY;
      const samples = source.slice(0, limit).map(buildJapaneseAudioLinks);
      return NextResponse.json({ success: true, count: samples.length, total: source.length, results: samples });
    }

    // 1. Search local Japanese dictionary (Vocabulary + 1,006 Kanji)
    const jaMatches = searchJapaneseDictionary(cleanQuery, filter);
    const jaSuggestions = getJapaneseSearchSuggestions(cleanQuery);
    if (jaMatches.length > 0 && (jaMatches[0]._searchScore || 0) >= 180) {
      const results = jaMatches.slice(0, limit).map(buildJapaneseAudioLinks);
      const payload = { success: true, count: results.length, results, suggestions: jaSuggestions };
      setCachedQueryResult(cacheKey, payload);
      return NextResponse.json(payload);
    }

    // 2. Dynamic Fetch / Translation for Japanese (with auto-correction for typos)
    try {
      const lowerQuery = cleanQuery.toLowerCase();
      let jaText = '';
      let neText = '';
      let enText = '';

      if (isJapaneseScript) {
        jaText = cleanQuery;
        const [neRes, enRes] = await Promise.all([
          fetchGoogleTranslate(cleanQuery, 'ja', 'ne'),
          fetchGoogleTranslate(cleanQuery, 'ja', 'en')
        ]);
        neText = neRes;
        enText = enRes || cleanQuery;
      } else if (/[\u0900-\u097F]/.test(cleanQuery)) {
        const correctedNe = await fetchAutoCorrectedQuery(cleanQuery, 'ne');
        neText = correctedNe || cleanQuery;
        const [jaRes, enRes] = await Promise.all([
          fetchGoogleTranslate(neText, 'ne', 'ja'),
          fetchGoogleTranslate(neText, 'ne', 'en')
        ]);
        jaText = jaRes;
        enText = enRes || neText;
      } else {
        // English or Romaji (parallel fetch + auto-correction)
        const [correctedEn, nepaliCandidate] = await Promise.all([
          fetchAutoCorrectedQuery(cleanQuery, 'en'),
          fetchRomanizedNepali(cleanQuery)
        ]);
        const effectiveEn = correctedEn || cleanQuery;
        const [neFromEn, jaFromEn] = await Promise.all([
          fetchGoogleTranslate(effectiveEn, 'en', 'ne'),
          fetchGoogleTranslate(effectiveEn, 'en', 'ja')
        ]);

        if (!correctedEn && nepaliCandidate && (!neFromEn || neFromEn.toLowerCase() === lowerQuery || neFromEn === nepaliCandidate)) {
          neText = nepaliCandidate;
          const [jaFromNe, enFromNe] = await Promise.all([
            fetchGoogleTranslate(nepaliCandidate, 'ne', 'ja'),
            fetchGoogleTranslate(nepaliCandidate, 'ne', 'en')
          ]);
          jaText = jaFromNe || jaFromEn;
          enText = enFromNe || cleanQuery;
        } else {
          enText = effectiveEn;
          neText = neFromEn || nepaliCandidate;
          jaText = jaFromEn || (neText ? await fetchGoogleTranslate(neText, 'ne', 'ja') : '');
        }
      }

      const finalJa = jaText || cleanQuery;
      const finalNe = neText || cleanQuery;
      const finalEn = enText || cleanQuery;

      const romajiGuess = lowerQuery.replace(/[^a-z0-9 ]/g, '');
      const nepaliPhonetic = romajiToNepaliPhonetic(romajiGuess) || finalNe;

      const dynamicJaEntry = {
        japanese: finalJa,
        japaneseWritten: finalJa,
        japaneseSpoken: finalJa,
        japaneseRomanized: romajiGuess,
        japaneseNepaliRomanized: nepaliPhonetic,
        pronunciationRule: "Standard Tokyo Accent",
        hasRule: false,
        nepali: finalNe,
        nepaliRomanized: romanizeNepali(finalNe),
        english: finalEn,
        category: 'General'
      };

      const finalResults = [buildJapaneseAudioLinks(dynamicJaEntry)];
      if (jaMatches.length > 0) {
        for (const m of jaMatches) {
          if (m.japanese !== dynamicJaEntry.japanese && finalResults.length < limit) {
            finalResults.push(buildJapaneseAudioLinks(m));
          }
        }
      }

      return NextResponse.json({
        success: true,
        count: finalResults.length,
        results: finalResults,
        suggestions: Array.from(new Set([
          ...(finalEn && finalEn.toLowerCase() !== cleanQuery.toLowerCase() ? [finalEn] : []),
          ...(finalNe && finalNe.toLowerCase() !== cleanQuery.toLowerCase() ? [finalNe] : []),
          ...jaSuggestions
        ])).slice(0, 5)
      });
    } catch (err) {
      const fallbackEntry = {
        japanese: cleanQuery,
        japaneseWritten: cleanQuery,
        japaneseSpoken: cleanQuery,
        japaneseRomanized: cleanQuery,
        japaneseNepaliRomanized: romajiToNepaliPhonetic(cleanQuery) || cleanQuery,
        pronunciationRule: "Standard Tokyo Accent",
        hasRule: false,
        nepali: cleanQuery,
        nepaliRomanized: romanizeNepali(cleanQuery),
        english: cleanQuery,
        category: 'General'
      };
      return NextResponse.json({
        success: true,
        count: 1,
        results: [buildJapaneseAudioLinks(fallbackEntry)]
      });
    }
  }

  // ----------------------------------------------------
  // KOREAN MODE
  // ----------------------------------------------------
  if (!cleanQuery) {
    // Return standard popular vocabulary list
    const samples = VOCABULARY_LIST.slice(0, limit).map(buildAudioLinks);
    return NextResponse.json({ success: true, count: samples.length, results: samples });
  }

  // 1. Search local dictionary
  const matches = searchDictionary(cleanQuery);
  const koSuggestions = getSearchSuggestions(cleanQuery);

  // If high-confidence exact/whole-token local matches exist, return them superfast
  if (matches.length > 0 && (matches[0]._searchScore || 0) >= 180) {
    const sliced = matches.slice(0, limit);
    const enrichedTop = await Promise.all(
      sliced.map((m, idx) => (idx === 0 ? enrichKoreanRelations(m) : Promise.resolve(m)))
    );
    const results = enrichedTop.map(buildAudioLinks);
    const payload = { success: true, count: results.length, results, suggestions: koSuggestions };
    setCachedQueryResult(cacheKey, payload);
    return NextResponse.json(payload);
  }

  // 2. Google Translate Background Fetch (with Romanized Nepali support)
  try {
    const lowerQuery = cleanQuery.toLowerCase();

    let koText = '';
    let neText = '';
    let enText = '';

    // Check curated overrides first
    if (CORE_OVERRIDES[lowerQuery]) {
      koText = CORE_OVERRIDES[lowerQuery].ko;
      neText = CORE_OVERRIDES[lowerQuery].ne;
      enText = CORE_OVERRIDES[lowerQuery].en;
    } else {
      const isDevanagari = /[\u0900-\u097F]/.test(cleanQuery);
      const isHangul = /[\uAC00-\uD7AF]/.test(cleanQuery);

      if (isHangul) {
        koText = cleanQuery;
        const [neRes, enRes] = await Promise.all([
          fetchGoogleTranslate(cleanQuery, 'ko', 'ne'),
          fetchGoogleTranslate(cleanQuery, 'ko', 'en')
        ]);
        neText = neRes;
        enText = enRes || cleanQuery;
      } else if (isDevanagari) {
        const correctedNe = await fetchAutoCorrectedQuery(cleanQuery, 'ne');
        neText = correctedNe || cleanQuery;
        const [koRes, enRes] = await Promise.all([
          fetchGoogleTranslate(neText, 'ne', 'ko'),
          fetchGoogleTranslate(neText, 'ne', 'en')
        ]);
        koText = koRes;
        enText = enRes || neText;
      } else {
        // English or Romanized Nepali (parallel fetch + auto-correction for typos)
        const [correctedEn, nepaliCandidate] = await Promise.all([
          fetchAutoCorrectedQuery(cleanQuery, 'en'),
          fetchRomanizedNepali(cleanQuery)
        ]);
        const effectiveEn = correctedEn || cleanQuery;
        const [neFromEn, koFromEn] = await Promise.all([
          fetchGoogleTranslate(effectiveEn, 'en', 'ne'),
          fetchGoogleTranslate(effectiveEn, 'en', 'ko')
        ]);

        // Check if query is Romanized Nepali
        if (!correctedEn && nepaliCandidate && (!neFromEn || neFromEn.toLowerCase() === lowerQuery || neFromEn === nepaliCandidate)) {
          neText = nepaliCandidate;
          const [koFromNe, enFromNe] = await Promise.all([
            fetchGoogleTranslate(nepaliCandidate, 'ne', 'ko'),
            fetchGoogleTranslate(nepaliCandidate, 'ne', 'en')
          ]);
          koText = koFromNe || koFromEn;
          enText = enFromNe || cleanQuery;
        } else {
          // Standard or auto-corrected English
          enText = effectiveEn;
          neText = neFromEn || nepaliCandidate;
          koText = koFromEn || (neText ? await fetchGoogleTranslate(neText, 'ne', 'ko') : '');
        }
      }
    }

    const finalKo = koText || cleanQuery;
    const finalNe = neText || cleanQuery;
    const finalEn = enText || cleanQuery;

    const batchimInfo = getKoreanPronunciationWithBatchim(finalKo);
    const spokenKo = batchimInfo.spoken || finalKo;

    const dynamicEntry = {
      korean: finalKo,
      koreanWritten: finalKo,
      koreanSpoken: spokenKo,
      koreanRomanized: batchimInfo.spokenRomanized,
      koreanNepaliRomanized: koreanToNepaliRomanized(spokenKo),
      koreanBatchimRule: batchimInfo.batchimRule,
      hasBatchimRule: batchimInfo.hasRule,
      nepali: finalNe,
      nepaliRomanized: romanizeNepali(finalNe),
      english: finalEn,
      category: 'General'
    };

    const enrichedDynamic = await enrichKoreanRelations(dynamicEntry);
    const finalResults = [buildAudioLinks(enrichedDynamic)];

    // If there were lower-scored local matches, append non-duplicate ones
    if (matches.length > 0) {
      for (const m of matches) {
        if (m.korean !== dynamicEntry.korean && finalResults.length < limit) {
          finalResults.push(buildAudioLinks(m));
        }
      }
    }

    const payload = {
      success: true,
      count: finalResults.length,
      results: finalResults,
      suggestions: Array.from(new Set([
        ...(finalEn && finalEn.toLowerCase() !== cleanQuery.toLowerCase() ? [finalEn] : []),
        ...(finalNe && finalNe.toLowerCase() !== cleanQuery.toLowerCase() ? [finalNe] : []),
        ...koSuggestions
      ])).slice(0, 5)
    };
    setCachedQueryResult(cacheKey, payload);
    return NextResponse.json(payload);
  } catch (err) {
    const batchimInfo = getKoreanPronunciationWithBatchim(query);
    const spokenKo = batchimInfo.spoken || query;
    const fallbackEntry = {
      korean: query,
      koreanWritten: query,
      koreanSpoken: spokenKo,
      koreanRomanized: batchimInfo.spokenRomanized,
      koreanNepaliRomanized: koreanToNepaliRomanized(spokenKo),
      koreanBatchimRule: batchimInfo.batchimRule,
      hasBatchimRule: batchimInfo.hasRule,
      nepali: query,
      nepaliRomanized: romanizeNepali(query),
      english: query,
      category: 'General'
    };
    return NextResponse.json({
      success: true,
      count: 1,
      results: [buildAudioLinks(fallbackEntry)]
    });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const query = body.query || body.word || body.text || '';
    const url = new URL(request.url);
    url.searchParams.set('q', query);
    return GET(new Request(url.toString(), { method: 'GET' }));
  } catch (err) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
}

