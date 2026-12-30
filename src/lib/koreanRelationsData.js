// 40 Korean Letters (19 Consonants + 21 Vowels), Devanagari/Roman letter matching,
// and EPS-TOPIK Antonyms (फान्देमाल / 반대말) & Synonyms (फिसुदमाल / 비슷한말)

export const KOREAN_40_LETTERS = [
  // 14 Basic Consonants
  'ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
  // 5 Double Consonants
  'ㄲ', 'ㄸ', 'ㅃ', 'ㅆ', 'ㅉ',
  // 10 Basic Vowels
  'ㅏ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ', 'ㅣ',
  // 11 Compound Vowels
  'ㅐ', 'ㅒ', 'ㅔ', 'ㅖ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅢ'
];

const INITIAL_CONSONANTS = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
];

const MEDIAL_VOWELS = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'
];

// Map single Nepali Devanagari letters to Korean syllables / Jamo so typing 'ई' or 'अ' matches immediately
export const DEVANAGARI_LETTER_TO_KOREAN = {
  'अ': ['어', '아', 'ㅓ', 'ㅏ'],
  'आ': ['아', 'ㅏ'],
  'इ': ['이', 'ㅣ'],
  'ई': ['이', 'ㅣ'],
  'उ': ['우', 'ㅜ'],
  'ऊ': ['우', 'ㅜ'],
  'ए': ['에', '애', 'ㅔ', 'ㅐ'],
  'ऐ': ['애', 'ㅐ'],
  'ओ': ['오', 'ㅗ'],
  'औ': ['오', 'ㅗ'],
  'क': ['ㄱ', '가', '거', '고', '구', '그', '기'],
  'ख': ['ㅋ', '카', '커', '코', '쿠', '크', '키'],
  'ग': ['ㄱ', '가', '거', '고', '구', '그', '기'],
  'च': ['ㅈ', '자', '저', '조', '주', '즈', '지'],
  'छ': ['ㅊ', '차', '처', '초', '추', '츠', '치'],
  'ज': ['ㅈ', '자', '저', '조', '주', '즈', '지'],
  'त': ['ㄷ', 'ㅌ', '다', '더', '도', '두', '드', '디'],
  'थ': ['ㅌ', '타', '터', '토', '투', '트', '티'],
  'द': ['ㄷ', '다', '더', '도', '두', '드', '디'],
  'न': ['ㄴ', '나', '너', '노', 'नु', '느', '니'],
  'प': ['ㅂ', 'ㅍ', '바', '버', '보', '부', '브', '비'],
  'फ': ['ㅍ', '파', '퍼', '포', '푸', '프', '피'],
  'ब': ['ㅂ', '바', '버', '보', '부', '브', '비'],
  'म': ['ㅁ', '마', '머', '모', '무', '므', '미'],
  'य': ['야', '여', '요', '유', 'ㅑ', 'ㅕ', 'ㅛ', 'ㅠ'],
  'र': ['ㄹ', '라', '러', '로', '루', '르', '리'],
  'ल': ['ㄹ', '라', '러', '로', '루', '르', '리'],
  'स': ['ㅅ', '사', '서', '소', '수', '스', '시'],
  'श': ['ㅅ', '시', '샤', '셔', '쇼', '슈'],
  'ह': ['ㅎ', '하', '허', '호', '후', '흐', '히']
};

export function decomposeHangulChar(ch) {
  if (!ch) return null;
  const code = ch.charCodeAt(0);
  if (code >= 0xAC00 && code <= 0xD7A3) {
    const offset = code - 0xAC00;
    const initialIdx = Math.floor(offset / (21 * 28));
    const medialIdx = Math.floor((offset % (21 * 28)) / 28);
    return {
      initial: INITIAL_CONSONANTS[initialIdx],
      medial: MEDIAL_VOWELS[medialIdx]
    };
  }
  return null;
}

export function matchesKoreanLetter(word, letter) {
  if (!word || !letter) return false;
  const firstChar = word.trim().charAt(0);
  if (firstChar === letter) return true;
  const dec = decomposeHangulChar(firstChar);
  if (!dec) return false;
  if (INITIAL_CONSONANTS.includes(letter)) return dec.initial === letter;
  if (MEDIAL_VOWELS.includes(letter)) return dec.medial === letter;
  return false;
}

// Essential Korean homonyms (same spelling, multiple meanings kept together)
export const KOREAN_HOMONYMS_EXTRA = [
  { korean: '이', koreanRomanized: 'i', nepali: 'दाँत', english: 'Tooth', category: 'Body' },
  { korean: '이', koreanRomanized: 'i', nepali: 'यो (This)', english: 'This', category: 'Grammar' },
  { korean: '이', koreanRomanized: 'i', nepali: 'दुई (२ - Sino)', english: 'Two (Sino-Korean)', category: 'Numbers' },
  { korean: '배', koreanRomanized: 'bae', nepali: 'पेट', english: 'Stomach / Belly', category: 'Body' },
  { korean: '배', koreanRomanized: 'bae', nepali: 'नाशपाती', english: 'Pear (Fruit)', category: 'Food' },
  { korean: '배', koreanRomanized: 'bae', nepali: 'डुङ्गा / जहाज', english: 'Boat / Ship', category: 'Transport' },
  { korean: '눈', koreanRomanized: 'nun', nepali: 'आँखा', english: 'Eye', category: 'Body' },
  { korean: '눈', koreanRomanized: 'nun', nepali: 'हिउँ', english: 'Snow', category: 'Weather' },
  { korean: '말', koreanRomanized: 'mal', nepali: 'कुरा / भाषा', english: 'Word / Speech / Language', category: 'Communication' },
  { korean: '말', koreanRomanized: 'mal', nepali: 'घोडा', english: 'Horse', category: 'Animals' },
  { korean: '다리', koreanRomanized: 'da-ri', nepali: 'खुट्टा', english: 'Leg', category: 'Body' },
  { korean: '다리', koreanRomanized: 'da-ri', nepali: 'पुल', english: 'Bridge', category: 'Places' }
];

// फान्देमाल (반대말 - Antonyms / Opposite Words)
export const KOREAN_ANTONYMS_LIST = [
  { korean: '크다', koreanRomanized: 'keu-da', nepali: 'ठूलो हुनु', english: 'Big', pairKorean: '작다', pairRomanized: 'jak-da', pairNepali: 'सानो हुनु', pairEnglish: 'Small' },
  { korean: '많다', koreanRomanized: 'man-ta', nepali: 'धेरै हुनु', english: 'Many / Much', pairKorean: '적다', pairRomanized: 'jeok-da', pairNepali: 'थोरै हुनु', pairEnglish: 'Few / Little' },
  { korean: '길다', koreanRomanized: 'gil-da', nepali: 'लामो हुनु', english: 'Long', pairKorean: '짧다', pairRomanized: 'jjal-da', pairNepali: 'छोटो हुनु', pairEnglish: 'Short' },
  { korean: '높다', koreanRomanized: 'nop-da', nepali: 'अग्लो / उच्च हुनु', english: 'High / Tall', pairKorean: '낮다', pairRomanized: 'nat-da', pairNepali: 'होचो / न्यून हुनु', pairEnglish: 'Low' },
  { korean: '넓다', koreanRomanized: 'neol-da', nepali: 'फराकिलो हुनु', english: 'Wide / Spacious', pairKorean: '좁다', pairRomanized: 'jop-da', pairNepali: 'साँघुरो हुनु', pairEnglish: 'Narrow' },
  { korean: '무겁다', koreanRomanized: 'mu-geop-da', nepali: 'गरुङ्गो हुनु', english: 'Heavy', pairKorean: '가볍다', pairRomanized: 'ga-byeop-da', pairNepali: 'हलुका हुनु', pairEnglish: 'Light' },
  { korean: '두껍다', koreanRomanized: 'du-kkeop-da', nepali: 'बाक्लो हुनु', english: 'Thick', pairKorean: '얇다', pairRomanized: 'yal-da', pairNepali: 'पातलो हुनु', pairEnglish: 'Thin' },
  { korean: '비싸다', koreanRomanized: 'bi-ssa-da', nepali: 'महँगो हुनु', english: 'Expensive', pairKorean: '싸다', pairRomanized: 'ssa-da', pairNepali: 'सस्तो हुनु', pairEnglish: 'Cheap' },
  { korean: '빠르다', koreanRomanized: 'ppa-reu-da', nepali: 'छिटो हुनु', english: 'Fast', pairKorean: '느리다', pairRomanized: 'neu-ri-da', pairNepali: 'ढिलो हुनु', pairEnglish: 'Slow' },
  { korean: '쉽다', koreanRomanized: 'swip-da', nepali: 'सजिलो हुनु', english: 'Easy', pairKorean: '어렵다', pairRomanized: 'eo-ryeop-da', pairNepali: 'गाह्रो हुनु', pairEnglish: 'Difficult' },
  { korean: '밝다', koreanRomanized: 'bak-da', nepali: 'उज्यालो हुनु', english: 'Bright', pairKorean: '어둡다', pairRomanized: 'eo-dup-da', pairNepali: 'अँध्यारो हुनु', pairEnglish: 'Dark' },
  { korean: '깨끗하다', koreanRomanized: 'kkae-kkeut-ha-da', nepali: 'सफा हुनु', english: 'Clean', pairKorean: '더럽다', pairRomanized: 'deo-reop-da', pairNepali: 'फोहोर हुनु', pairEnglish: 'Dirty' },
  { korean: '덥다', koreanRomanized: 'deop-da', nepali: 'गर्मी हुनु', english: 'Hot (weather)', pairKorean: '춥다', pairRomanized: 'chup-da', pairNepali: 'जाडो हुनु', pairEnglish: 'Cold (weather)' },
  { korean: '뜨겁다', koreanRomanized: 'tteu-geop-da', nepali: 'तातो हुनु', english: 'Hot (touch/food)', pairKorean: '차갑다', pairRomanized: 'cha-gap-da', pairNepali: 'चिसो हुनु', pairEnglish: 'Cold (touch/food)' },
  { korean: '좋다', koreanRomanized: 'jo-ta', nepali: 'राम्रो हुनु', english: 'Good', pairKorean: '나쁘다', pairRomanized: 'na-ppeu-da', pairNepali: 'नराम्रो हुनु', pairEnglish: 'Bad' },
  { korean: '가깝다', koreanRomanized: 'ga-kkap-da', nepali: 'नजिक हुनु', english: 'Near / Close', pairKorean: '멀다', pairRomanized: 'meol-da', pairNepali: 'टाढा हुनु', pairEnglish: 'Far' },
  { korean: '열다', koreanRomanized: 'yeol-da', nepali: 'खोल्नु', english: 'Open', pairKorean: '닫다', pairRomanized: 'dat-da', pairNepali: 'बन्द गर्नु', pairEnglish: 'Close' },
  { korean: '켜다', koreanRomanized: 'kyeo-da', nepali: 'बाल्नु / अन गर्नु', english: 'Turn on', pairKorean: '끄다', pairRomanized: 'kkeu-da', pairNepali: 'निभाउनु / अफ गर्नु', pairEnglish: 'Turn off' },
  { korean: '들어가다', koreanRomanized: 'deu-reo-ga-da', nepali: 'भित्र जानु', english: 'Go in / Enter', pairKorean: '나가다', pairRomanized: 'na-ga-da', pairNepali: 'बाहिर जानु', pairEnglish: 'Go out / Exit' },
  { korean: '올라가다', koreanRomanized: 'ol-la-ga-da', nepali: 'माथि जानु', english: 'Go up', pairKorean: '내려가다', pairRomanized: 'nae-ryeo-ga-da', pairNepali: 'तल झर्नु', pairEnglish: 'Go down' },
  { korean: '오다', koreanRomanized: 'o-da', nepali: 'आउनु', english: 'Come', pairKorean: '가다', pairRomanized: 'ga-da', pairNepali: 'जानु', pairEnglish: 'Go' },
  { korean: '주다', koreanRomanized: 'ju-da', nepali: 'दिनु', english: 'Give', pairKorean: '받다', pairRomanized: 'bat-da', pairNepali: 'लिनु / पाउनु', pairEnglish: 'Receive' },
  { korean: '사다', koreanRomanized: 'sa-da', nepali: 'किन्नु', english: 'Buy', pairKorean: '팔다', pairRomanized: 'pal-da', pairNepali: 'बेच्नु', pairEnglish: 'Sell' },
  { korean: '시작하다', koreanRomanized: 'si-jak-ha-da', nepali: 'सुरु गर्नु', english: 'Start', pairKorean: '끝나다', pairRomanized: 'kkeut-na-da', pairNepali: 'समाप्त हुनु', pairEnglish: 'Finish / End' },
  { korean: '앞', koreanRomanized: 'ap', nepali: 'अगाडि', english: 'Front', pairKorean: '뒤', pairRomanized: 'dwi', pairNepali: 'पछाडि', pairEnglish: 'Back / Behind' },
  { korean: '위', koreanRomanized: 'wi', nepali: 'माथि', english: 'Up / Above', pairKorean: '아래', pairRomanized: 'a-rae', pairNepali: 'तल', pairEnglish: 'Down / Below' },
  { korean: '안', koreanRomanized: 'an', nepali: 'भित्र', english: 'Inside', pairKorean: '밖', pairRomanized: 'bak', pairNepali: 'बाहिर', pairEnglish: 'Outside' },
  { korean: '왼쪽', koreanRomanized: 'oen-jjok', nepali: 'बायाँ', english: 'Left', pairKorean: '오른쪽', pairRomanized: 'o-reun-jjok', pairNepali: 'दायाँ', pairEnglish: 'Right' },
  { korean: '기쁘다', koreanRomanized: 'gi-ppeu-da', nepali: 'खुसी हुनु', english: 'Happy / Glad', pairKorean: '슬프다', pairRomanized: 'seul-peu-da', pairNepali: 'दुःखी हुनु', pairEnglish: 'Sad' },
  { korean: '유명하다', koreanRomanized: 'yu-myeong-ha-da', nepali: 'प्रसिद्ध हुनु', english: 'Famous', pairKorean: '평범하다', pairRomanized: 'pyeong-beom-ha-da', pairNepali: 'साधारण हुनु', pairEnglish: 'Ordinary' },
  { korean: '새롭다', koreanRomanized: 'sae-rop-da', nepali: 'नयाँ हुनु', english: 'New', pairKorean: '오래되다', pairRomanized: 'o-rae-doe-da', pairNepali: 'पुरानो हुनु', pairEnglish: 'Old' },
  { korean: '깨다', koreanRomanized: 'kkae-da', nepali: 'फुट्नु / बिउँझनु', english: 'Break / Wake up', pairKorean: '자다', pairRomanized: 'ja-da', pairNepali: 'सुत्नु', pairEnglish: 'Sleep' },
  { korean: '일어나다', koreanRomanized: 'i-reo-na-da', nepali: 'उठ्नु', english: 'Get up', pairKorean: '눕다', pairRomanized: 'nup-da', pairNepali: 'पल्टनु / सुत्नु', pairEnglish: 'Lie down' },
  { korean: '앉다', koreanRomanized: 'an-da', nepali: 'बस्नु', english: 'Sit', pairKorean: '서다', pairRomanized: 'seo-da', pairNepali: 'उभिनु', pairEnglish: 'Stand' },
  { korean: '웃다', koreanRomanized: 'ut-da', nepali: 'हाँस्नु', english: 'Laugh', pairKorean: '울다', pairRomanized: 'ul-da', pairNepali: 'रुनु', pairEnglish: 'Cry' },
  { korean: '입다', koreanRomanized: 'ip-da', nepali: 'लगाउनु (कपडा)', english: 'Wear', pairKorean: '벗다', pairRomanized: 'beot-da', pairNepali: 'फुकाल्नु', pairEnglish: 'Take off' },
  { korean: '신다', koreanRomanized: 'sin-da', nepali: 'लगाउनु (जुत्ता)', english: 'Put on shoes', pairKorean: '벗다', pairRomanized: 'beot-da', pairNepali: 'फुकाल्नु', pairEnglish: 'Take off' },
  { korean: '타다', koreanRomanized: 'ta-da', nepali: 'चढ्नु (गाडी)', english: 'Get on / Ride', pairKorean: '내리다', pairRomanized: 'nae-ri-da', pairNepali: 'ओर्लनु', pairEnglish: 'Get off' },
  { korean: '출발하다', koreanRomanized: 'chul-bal-ha-da', nepali: 'प्रस्थान गर्नु', english: 'Depart', pairKorean: '도착하다', pairRomanized: 'do-chak-ha-da', pairNepali: 'पुग्नु', pairEnglish: 'Arrive' },
  { korean: '빌리다', koreanRomanized: 'bil-li-da', nepali: 'सापटी लिनु', english: 'Borrow', pairKorean: '빌려주다', pairRomanized: 'bil-lyeo-ju-da', pairNepali: 'सापटी दिनु', pairEnglish: 'Lend' },
  { korean: '묻다', koreanRomanized: 'mut-da', nepali: 'सोध्नु', english: 'Ask', pairKorean: '대답하다', pairRomanized: 'dae-dap-ha-da', pairNepali: 'जवाफ दिनु', pairEnglish: 'Answer' },
  { korean: '잊다', koreanRomanized: 'it-da', nepali: 'बिर्सनु', english: 'Forget', pairKorean: '기억하다', pairRomanized: 'gi-eok-ha-da', pairNepali: 'सम्झनु', pairEnglish: 'Remember' },
  { korean: '이기다', koreanRomanized: 'i-gi-da', nepali: 'जित्नु', english: 'Win', pairKorean: '지다', pairRomanized: 'ji-da', pairNepali: 'हार्नु', pairEnglish: 'Lose' },
  { korean: '성공하다', koreanRomanized: 'seong-gong-ha-da', nepali: 'सफल हुनु', english: 'Succeed', pairKorean: '실패하다', pairRomanized: 'sil-pae-ha-da', pairNepali: 'असफल हुनु', pairEnglish: 'Fail' },
  { korean: '안전하다', koreanRomanized: 'an-jeon-ha-da', nepali: 'सुरक्षित हुनु', english: 'Safe', pairKorean: '위험하다', pairRomanized: 'wi-heom-ha-da', pairNepali: 'खतरनाक हुनु', pairEnglish: 'Dangerous' },
  { korean: '편리하다', koreanRomanized: 'pyeol-li-ha-da', nepali: 'सुविधाजनक हुनु', english: 'Convenient', pairKorean: '불편하다', pairRomanized: 'bul-pyeon-ha-da', pairNepali: 'असुविधाजनक हुनु', pairEnglish: 'Inconvenient' },
  { korean: '복잡하다', koreanRomanized: 'bok-jap-ha-da', nepali: 'भीडभाड / जटिल हुनु', english: 'Crowded / Complex', pairKorean: '한가하다', pairRomanized: 'han-ga-ha-da', pairNepali: 'फुर्सदिलो / शान्त हुनु', pairEnglish: 'Free / Quiet' },
  { korean: '시끄럽다', koreanRomanized: 'si-kkeu-reop-da', nepali: 'हल्ला हुनु', english: 'Noisy', pairKorean: '조용하다', pairRomanized: 'jo-yong-ha-da', pairNepali: 'शान्त हुनु', pairEnglish: 'Quiet' },
  { korean: '맛있다', koreanRomanized: 'ma-sit-da', nepali: 'मीठो हुनु', english: 'Delicious', pairKorean: '맛없다', pairRomanized: 'ma-deop-da', pairNepali: 'नमीठो हुनु', pairEnglish: 'Tasteless' },
  { korean: '재미있다', koreanRomanized: 'jae-mi-it-da', nepali: 'रमाइलो हुनु', english: 'Interesting / Fun', pairKorean: '재미없다', pairRomanized: 'jae-mi-eop-da', pairNepali: 'बोरिङ हुनु', pairEnglish: 'Boring' },
  { korean: '건강하다', koreanRomanized: 'geon-gang-ha-da', nepali: 'स्वस्थ हुनु', english: 'Healthy', pairKorean: '아프다', pairRomanized: 'a-peu-da', pairNepali: 'बिरामी हुनु', pairEnglish: 'Sick' },
  { korean: '바쁘다', koreanRomanized: 'ba-ppeu-da', nepali: 'व्यस्त हुनु', english: 'Busy', pairKorean: '한가하다', pairRomanized: 'han-ga-ha-da', pairNepali: 'फुर्सदिलो हुनु', pairEnglish: 'Free' },
  { korean: '부지런하다', koreanRomanized: 'bu-ji-reon-ha-da', nepali: 'मेहनती हुनु', english: 'Diligent', pairKorean: '게으르다', pairRomanized: 'ge-eu-reu-da', pairNepali: 'अल्छी हुनु', pairEnglish: 'Lazy' },
  { korean: '친절하다', koreanRomanized: 'chin-jeol-ha-da', nepali: 'दयालु / मिलनसार हुनु', english: 'Kind', pairKorean: '불친절하다', pairRomanized: 'bul-chin-jeol-ha-da', pairNepali: 'अशिष्ट हुनु', pairEnglish: 'Unkind' },
  { korean: '남자', koreanRomanized: 'nam-ja', nepali: 'पुरुष', english: 'Man', pairKorean: '여자', pairRomanized: 'yeo-ja', pairNepali: 'महिला', pairEnglish: 'Woman' },
  { korean: '낮', koreanRomanized: 'nat', nepali: 'दिउँसो', english: 'Daytime', pairKorean: '밤', pairRomanized: 'bam', pairNepali: 'राति', pairEnglish: 'Night' },
  { korean: '아침', koreanRomanized: 'a-chim', nepali: 'बिहान', english: 'Morning', pairKorean: '저녁', pairRomanized: 'jeo-nyeok', pairNepali: 'साँझ', pairEnglish: 'Evening' },
  { korean: '어제', koreanRomanized: 'eo-je', nepali: 'हिजो', english: 'Yesterday', pairKorean: '내일', pairRomanized: 'nae-il', pairNepali: 'भोलि', pairEnglish: 'Tomorrow' },
  { korean: '과거', koreanRomanized: 'gwa-geo', nepali: 'भूतकाल / विगत', english: 'Past', pairKorean: '미래', pairRomanized: 'mi-rae', pairNepali: 'भविष्य', pairEnglish: 'Future' },
  { korean: '여름', koreanRomanized: 'yeo-reum', nepali: 'गर्मीयाम', english: 'Summer', pairKorean: '겨울', pairRomanized: 'gyeo-ul', pairNepali: 'जाडोयाम', pairEnglish: 'Winter' },
  { korean: '봄', koreanRomanized: 'bom', nepali: 'वसन्त ऋतु', english: 'Spring', pairKorean: '가을', pairRomanized: 'ga-eul', pairNepali: 'शरद ऋतु', pairEnglish: 'Autumn' },
  { korean: '모으다', koreanRomanized: 'mo-eu-da', nepali: 'जम्मा गर्नु', english: 'Collect / Save', pairKorean: '쓰다', pairRomanized: 'sseu-da', pairNepali: 'खर्च गर्नु', pairEnglish: 'Spend' },
  { korean: '켜지다', koreanRomanized: 'kyeo-ji-da', nepali: 'बल्नु / अन हुनु', english: 'Turn on', pairKorean: '꺼지다', pairRomanized: 'kkeo-ji-da', pairNepali: 'निभ्नु / अफ हुनु', pairEnglish: 'Turn off' },
  { korean: '출근하다', koreanRomanized: 'chul-geun-ha-da', nepali: 'काममा जानु', english: 'Go to work', pairKorean: '퇴근하다', pairRomanized: 'toe-geun-ha-da', pairNepali: 'कामबाट फर्कनु', pairEnglish: 'Leave work' },
  { korean: '입국하다', koreanRomanized: 'ip-guk-ha-da', nepali: 'देश प्रवेश गर्नु', english: 'Enter country', pairKorean: '출국하다', pairRomanized: 'chul-guk-ha-da', pairNepali: 'देश छोड्नु', pairEnglish: 'Depart country' },
  { korean: '늘다', koreanRomanized: 'neul-da', nepali: 'बढ्नु / सुधार हुनु', english: 'Increase / Improve', pairKorean: '줄다', pairRomanized: 'jul-da', pairNepali: 'घट्नु', pairEnglish: 'Decrease' },
  { korean: '올리다', koreanRomanized: 'ol-li-da', nepali: 'बढाउनु / माथि उठाउनु', english: 'Raise / Upload', pairKorean: '내리다', pairRomanized: 'nae-ri-da', pairNepali: 'घटाउनु / झार्नु', pairEnglish: 'Lower' },
  { korean: '칭찬하다', koreanRomanized: 'ching-chan-ha-da', nepali: 'प्रशंसा गर्नु', english: 'Praise', pairKorean: '꾸중하다', pairRomanized: 'kku-jung-ha-da', pairNepali: 'गाली गर्नु', pairEnglish: 'Scold' },
  { korean: '찬성하다', koreanRomanized: 'chan-seong-ha-da', nepali: 'समर्थन गर्नु', english: 'Agree', pairKorean: '반대하다', pairRomanized: 'ban-dae-ha-da', pairNepali: 'विरोध गर्नु', pairEnglish: 'Oppose' },
  { korean: '있다', koreanRomanized: 'it-da', nepali: 'हुनु / छ', english: 'Have / Exist', pairKorean: '없다', pairRomanized: 'eop-da', pairNepali: 'नहुनु / छैन', pairEnglish: 'Not have / Absent' },
  { korean: '좋아하다', koreanRomanized: 'jo-a-ha-da', nepali: 'मन पराउनु', english: 'Like', pairKorean: '싫다', pairRomanized: 'sil-ta', pairNepali: 'मन नपर्नु', pairEnglish: 'Dislike' },
  { korean: '네', koreanRomanized: 'ne', nepali: 'हजुर / हो', english: 'Yes', pairKorean: '아니요', pairRomanized: 'a-ni-yo', pairNepali: 'होइन / अहँ', pairEnglish: 'No' },
  { korean: '고장나다', koreanRomanized: 'go-jang-na-da', nepali: 'बिग्रनु', english: 'Break down', pairKorean: '수리하다', pairRomanized: 'su-ri-ha-da', pairNepali: 'मर्मत गर्नु', pairEnglish: 'Repair' },
  { korean: '작동하다', koreanRomanized: 'jak-dong-ha-da', nepali: 'चलाउनु', english: 'Operate', pairKorean: '멈추다', pairRomanized: 'meom-chu-da', pairNepali: 'रोक्नु', pairEnglish: 'Stop' },
  { korean: '조심하다', koreanRomanized: 'jo-sim-ha-da', nepali: 'सावधानी अपनाउनु', english: 'Be careful', pairKorean: '방심하다', pairRomanized: 'bang-sim-ha-da', pairNepali: 'लापरवाही गर्नु', pairEnglish: 'Be careless' },
  { korean: '일하다', koreanRomanized: 'il-ha-da', nepali: 'काम गर्नु', english: 'Work', pairKorean: '쉬다', pairRomanized: 'swi-da', pairNepali: 'आराम गर्नु', pairEnglish: 'Rest' },
  { korean: '포장하다', koreanRomanized: 'po-jang-ha-da', nepali: 'प्याकिङ गर्नु', english: 'Pack', pairKorean: '풀다', pairRomanized: 'pul-da', pairNepali: 'खोल्नु / फुकाउनु', pairEnglish: 'Unpack' },
  { korean: '지금', koreanRomanized: 'ji-geum', nepali: 'अहिले', english: 'Now', pairKorean: '나중', pairRomanized: 'na-jung', pairNepali: 'पछि', pairEnglish: 'Later' },
  { korean: '주말', koreanRomanized: 'ju-mal', nepali: 'सप्ताहान्त', english: 'Weekend', pairKorean: '평일', pairRomanized: 'pyeong-il', pairNepali: 'साप्ताहिक कार्यदिन', pairEnglish: 'Weekday' },
  { korean: '선생님', koreanRomanized: 'seon-saeng-nim', nepali: 'शिक्षक', english: 'Teacher', pairKorean: '학생', pairRomanized: 'hak-saeng', pairNepali: 'विद्यार्थी', pairEnglish: 'Student' },
  { korean: '어머니', koreanRomanized: 'eo-meo-ni', nepali: 'आमा', english: 'Mother', pairKorean: '아버지', pairRomanized: 'a-beo-ji', pairNepali: 'बुवा', pairEnglish: 'Father' },
  { korean: '공부하다', koreanRomanized: 'gong-bu-ha-da', nepali: 'पढ्नु', english: 'Study', pairKorean: '놀다', pairRomanized: 'nol-da', pairNepali: 'खेल्नु / घुम्नु', pairEnglish: 'Play' },
  { korean: '읽다', koreanRomanized: 'ik-da', nepali: 'पढ्नु', english: 'Read', pairKorean: '쓰다', pairRomanized: 'sseu-da', pairNepali: 'लेख्नु', pairEnglish: 'Write' },
  { korean: '삶', koreanRomanized: 'sam', nepali: 'जीवन', english: 'Life', pairKorean: '죽음', pairRomanized: 'ju-geum', pairNepali: 'मृत्यु', pairEnglish: 'Death' },
  { korean: '설탕', koreanRomanized: 'seol-tang', nepali: 'चिनी', english: 'Sugar', pairKorean: '소금', pairRomanized: 'so-geum', pairNepali: 'नुन', pairEnglish: 'Salt' },
  { korean: '사장님', koreanRomanized: 'sa-jang-nim', nepali: 'साहुजी / मालिक', english: 'Boss', pairKorean: '직원', pairRomanized: 'ji-gwon', pairNepali: 'कर्मचारी', pairEnglish: 'Employee' },
  { korean: '야근하다', koreanRomanized: 'ya-geun-ha-da', nepali: 'राती काम गर्नु', english: 'Night shift', pairKorean: '주간 근무', pairRomanized: 'ju-gan geun-mu', pairNepali: 'दिउँसो काम', pairEnglish: 'Day shift' },
  { korean: '월급', koreanRomanized: 'wol-geup', nepali: 'मासिक तलब', english: 'Salary', pairKorean: '무급', pairRomanized: 'mu-geup', pairNepali: 'बेतलबी', pairEnglish: 'Unpaid' },
  { korean: '동료', koreanRomanized: 'dong-nyo', nepali: 'सहकर्मी', english: 'Colleague', pairKorean: '상사', pairRomanized: 'sang-sa', pairNepali: 'हाकिम / सिनियर', pairEnglish: 'Superior / Boss' },
  { korean: '고치다', koreanRomanized: 'go-chi-da', nepali: 'मर्मत गर्नु', english: 'Repair', pairKorean: '고장나다', pairRomanized: 'go-jang-na-da', pairNepali: 'बिग्रनु', pairEnglish: 'Break down' },
  { korean: '기다리다', koreanRomanized: 'gi-da-ri-da', nepali: 'पर्खनु', english: 'Wait', pairKorean: '떠나다', pairRomanized: 'tteo-na-da', pairNepali: 'छोडेर जानु', pairEnglish: 'Leave' },
  { korean: '청소하다', koreanRomanized: 'cheong-so-ha-da', nepali: 'सफाइ गर्नु', english: 'Clean', pairKorean: '어지럽히다', pairRomanized: 'eo-ji-reop-hi-da', pairNepali: 'फोहोर गर्नु', pairEnglish: 'Make messy' },
  { korean: '도와주다', koreanRomanized: 'do-wa-ju-da', nepali: 'सहयोग गर्नु', english: 'Help', pairKorean: '방해하다', pairRomanized: 'bang-hae-ha-da', pairNepali: 'बाधा पुर्याउनु', pairEnglish: 'Disturb' },
  { korean: '필요하다', koreanRomanized: 'pil-yo-ha-da', nepali: 'आवश्यक हुनु', english: 'Necessary', pairKorean: '불필요하다', pairRomanized: 'bul-pil-yo-ha-da', pairNepali: 'अनावश्यक हुनु', pairEnglish: 'Unnecessary' },
  { korean: '걱정하다', koreanRomanized: 'geok-jeong-ha-da', nepali: 'चिन्ता गर्नु', english: 'Worry', pairKorean: '안심하다', pairRomanized: 'an-sim-ha-da', pairNepali: 'ढुक्क हुनु', pairEnglish: 'Feel relieved' },
  { korean: '보내다', koreanRomanized: 'bo-nae-da', nepali: 'पठाउनु', english: 'Send', pairKorean: '받다', pairRomanized: 'bat-da', pairNepali: 'पाउनु', pairEnglish: 'Receive' },
  { korean: '예쁘다', koreanRomanized: 'ye-ppeu-da', nepali: 'सुन्दर हुनु', english: 'Pretty', pairKorean: '못생기다', pairRomanized: 'mot-saeng-gi-da', pairNepali: 'नराम्रो देखिनु', pairEnglish: 'Ugly' },
  { korean: '무섭다', koreanRomanized: 'mu-seop-da', nepali: 'डरलाग्दो हुनु', english: 'Scary', pairKorean: '용감하다', pairRomanized: 'yong-gam-ha-da', pairNepali: 'साहसी हुनु', pairEnglish: 'Brave' },
  { korean: '똑같다', koreanRomanized: 'ttok-gat-da', nepali: 'उस्तै हुनु', english: 'Same', pairKorean: '다르다', pairRomanized: 'da-reu-da', pairNepali: 'फरक हुनु', pairEnglish: 'Different' }
];

// फिसुदमाल (비슷한말 - Synonyms / Similar Words)
export const KOREAN_SYNONYMS_LIST = [
  { korean: '고치다', koreanRomanized: 'go-chi-da', nepali: 'मर्मत गर्नु / सच्याउनु', english: 'Fix / Repair', pairKorean: '수리하다', pairRomanized: 'su-ri-ha-da', pairNepali: 'मर्मत गर्नु', pairEnglish: 'Repair' },
  { korean: '이야기하다', koreanRomanized: 'i-ya-gi-ha-da', nepali: 'कुराकानी गर्नु', english: 'Talk / Chat', pairKorean: '말하다', pairRomanized: 'mal-ha-da', pairNepali: 'बोल्नु / भन्नु', pairEnglish: 'Speak / Say' },
  { korean: '가르치다', koreanRomanized: 'ga-reu-chi-da', nepali: 'सिकाउनु / पढाउनु', english: 'Teach', pairKorean: '알려주다', pairRomanized: 'al-lyeo-ju-da', pairNepali: 'बताइदिनु / सिकाउनु', pairEnglish: 'Inform / Teach' },
  { korean: '구경하다', koreanRomanized: 'gu-gyeong-ha-da', nepali: 'अवलोकन गर्नु / घुमेर हेर्नु', english: 'Sightsee / Look around', pairKorean: '둘러보다', pairRomanized: 'dul-leo-bo-da', pairNepali: 'वरिपरि हेर्नु', pairEnglish: 'Look around' },
  { korean: '예쁘다', koreanRomanized: 'ye-ppeu-da', nepali: 'सुन्दर हुनु', english: 'Pretty', pairKorean: '아름답다', pairRomanized: 'a-reum-dap-da', pairNepali: 'सुन्दर / मनोहर हुनु', pairEnglish: 'Beautiful' },
  { korean: '똑같다', koreanRomanized: 'ttok-gat-da', nepali: 'ठिक उस्तै हुनु', english: 'Identical / Same', pairKorean: '비슷하다', pairRomanized: 'bi-seut-ha-da', pairNepali: 'मिल्दोजुल्दो हुनु', pairEnglish: 'Similar' },
  { korean: '기다리다', koreanRomanized: 'gi-da-ri-da', nepali: 'पर्खनु', english: 'Wait', pairKorean: '대기하다', pairRomanized: 'dae-gi-ha-da', pairNepali: 'प्रतीक्षा गर्नु', pairEnglish: 'Stand by / Wait' },
  { korean: '청소하다', koreanRomanized: 'cheong-so-ha-da', nepali: 'सफाइ गर्नु', english: 'Clean', pairKorean: '정리하다', pairRomanized: 'jeong-ni-ha-da', pairNepali: 'मिलाएर राख्नु', pairEnglish: 'Organize / Tidy up' },
  { korean: '시작하다', koreanRomanized: 'si-jak-ha-da', nepali: 'सुरु गर्नु', english: 'Start', pairKorean: '출발하다', pairRomanized: 'chul-bal-ha-da', pairNepali: 'प्रस्थान गर्नु / सुरु हुनु', pairEnglish: 'Depart / Start' },
  { korean: '끝나다', koreanRomanized: 'kkeut-na-da', nepali: 'सकिनु', english: 'End / Finish', pairKorean: '마치다', pairRomanized: 'ma-chi-da', pairNepali: 'सम्पन्न गर्नु', pairEnglish: 'Complete / Finish' },
  { korean: '도와주다', koreanRomanized: 'do-wa-ju-da', nepali: 'सहयोग गर्नु', english: 'Help', pairKorean: '돕다', pairRomanized: 'dop-da', pairNepali: 'मद्दत गर्नु', pairEnglish: 'Assist / Help' },
  { korean: '조용하다', koreanRomanized: 'jo-yong-ha-da', nepali: 'शान्त हुनु', english: 'Quiet', pairKorean: '한적하다', pairRomanized: 'han-jeok-ha-da', pairNepali: 'शान्त र एकान्त हुनु', pairEnglish: 'Peaceful / Quiet' },
  { korean: '무섭다', koreanRomanized: 'mu-seop-da', nepali: 'डरलाग्दो हुनु', english: 'Scary', pairKorean: '두렵다', pairRomanized: 'du-ryeop-da', pairNepali: 'भयभीत हुनु', pairEnglish: 'Fearful' },
  { korean: '필요하다', koreanRomanized: 'pil-yo-ha-da', nepali: 'आवश्यक हुनु', english: 'Necessary', pairKorean: '중요하다', pairRomanized: 'jung-yo-ha-da', pairNepali: 'महत्वपूर्ण हुनु', pairEnglish: 'Important' },
  { korean: '물어보다', koreanRomanized: 'mu-reo-bo-da', nepali: 'सोध्नु', english: 'Ask', pairKorean: '질문하다', pairRomanized: 'jil-mun-ha-da', pairNepali: 'प्रश्न गर्नु', pairEnglish: 'Question / Ask' },
  { korean: '대답하다', koreanRomanized: 'dae-dap-ha-da', nepali: 'जवाफ दिनु', english: 'Answer', pairKorean: '답변하다', pairRomanized: 'dap-byeon-ha-da', pairNepali: 'उत्तर दिनु', pairEnglish: 'Reply' },
  { korean: '걱정하다', koreanRomanized: 'geok-jeong-ha-da', nepali: 'चिन्ता गर्नु', english: 'Worry', pairKorean: '염려하다', pairRomanized: 'yeom-nyeo-ha-da', pairNepali: 'चिन्ता / फिक्री गर्नु', pairEnglish: 'Be concerned' },
  { korean: '생각하다', koreanRomanized: 'saeng-gak-ha-da', nepali: 'सोच्नु', english: 'Think', pairKorean: '고민하다', pairRomanized: 'go-min-ha-da', pairNepali: 'गहिरो सोच्नु', pairEnglish: 'Ponder' },
  { korean: '방문하다', koreanRomanized: 'bang-mun-ha-da', nepali: 'भेट्न जानु / भ्रमण गर्नु', english: 'Visit', pairKorean: '찾아가다', pairRomanized: 'cha-ja-ga-da', pairNepali: 'भेट्न जानु', pairEnglish: 'Drop by' },
  { korean: '월급', koreanRomanized: 'wol-geup', nepali: 'मासिक तलब', english: 'Monthly salary', pairKorean: '임금', pairRomanized: 'im-geum', pairNepali: 'ज्याला / तलब', pairEnglish: 'Wage / Pay' },
  { korean: '휴일', koreanRomanized: 'hyu-il', nepali: 'बिदाको दिन', english: 'Holiday', pairKorean: '쉬는 날', pairRomanized: 'swi-neun nal', pairNepali: 'आराम गर्ने दिन', pairEnglish: 'Day off' },
  { korean: '직장', koreanRomanized: 'jik-jang', nepali: 'कार्यस्थल', english: 'Workplace', pairKorean: '일터', pairRomanized: 'il-teo', pairNepali: 'काम गर्ने ठाउँ', pairEnglish: 'Worksite' },
  { korean: '동료', koreanRomanized: 'dong-nyo', nepali: 'सहकर्मी', english: 'Colleague', pairKorean: '직장 동료', pairRomanized: 'jik-jang dong-nyo', pairNepali: 'अफिसको साथी', pairEnglish: 'Coworker' },
  { korean: '이사하다', koreanRomanized: 'i-sa-ha-da', nepali: 'घर सर्नु', english: 'Move house', pairKorean: '옮기다', pairRomanized: 'olm-gi-da', pairNepali: 'सार्नु / बदल्नु', pairEnglish: 'Move / Transfer' },
  { korean: '보내다', koreanRomanized: 'bo-nae-da', nepali: 'पठाउनु', english: 'Send', pairKorean: '부치다', pairRomanized: 'bu-chi-da', pairNepali: 'हुलाक/पार्सल पठाउनु', pairEnglish: 'Mail / Ship' },
  { korean: '사다', koreanRomanized: 'sa-da', nepali: 'किन्नु', english: 'Buy', pairKorean: '구입하다', pairRomanized: 'gu-ip-ha-da', pairNepali: 'खरिद गर्नु', pairEnglish: 'Purchase' },
  { korean: '팔다', koreanRomanized: 'pal-da', nepali: 'बेच्नु', english: 'Sell', pairKorean: '판매하다', pairRomanized: 'pan-mae-ha-da', pairNepali: 'बिक्री गर्नु', pairEnglish: 'Sell / Market' },
  { korean: '일하다', koreanRomanized: 'il-ha-da', nepali: 'काम गर्नु', english: 'Work', pairKorean: '근무하다', pairRomanized: 'geun-mu-ha-da', pairNepali: 'सेवा/काम गर्नु', pairEnglish: 'Be on duty / Work' },
  { korean: '쉬다', koreanRomanized: 'swi-da', nepali: 'आराम गर्नु', english: 'Rest', pairKorean: '휴식하다', pairRomanized: 'hyu-sik-ha-da', pairNepali: 'विश्राम गर्नु', pairEnglish: 'Take a rest' },
  { korean: '다치다', koreanRomanized: 'da-chi-da', nepali: 'चोट लाग्नु', english: 'Get hurt', pairKorean: '부상을 입다', pairRomanized: 'bu-sang-eul ip-da', pairNepali: 'घाइते हुनु', pairEnglish: 'Be injured' },
  { korean: '낫다', koreanRomanized: 'nat-da', nepali: 'निको हुनु / राम्रो हुनु', english: 'Recover / Better', pairKorean: '회복하다', pairRomanized: 'hoe-bok-ha-da', pairNepali: 'स्वास्थ्य लाभ हुनु', pairEnglish: 'Recover' },
  { korean: '만나다', koreanRomanized: 'man-na-da', nepali: 'भेट्नु', english: 'Meet', pairKorean: '모이다', pairRomanized: 'mo-i-da', pairNepali: 'भेला हुनु', pairEnglish: 'Gather' },
  { korean: '싸우다', koreanRomanized: 'ssa-u-da', nepali: 'झगडा गर्नु', english: 'Fight', pairKorean: '다투다', pairRomanized: 'da-tu-da', pairNepali: 'विवाद गर्नु', pairEnglish: 'Argue / Quarrel' },
  { korean: '기쁘다', koreanRomanized: 'gi-ppeu-da', nepali: 'खुसी हुनु', english: 'Happy', pairKorean: '즐겁다', pairRomanized: 'jeul-geop-da', pairNepali: 'आनन्दित हुनु', pairEnglish: 'Joyful' },
  { korean: '슬프다', koreanRomanized: 'seul-peu-da', nepali: 'दुःखी हुनु', english: 'Sad', pairKorean: '우울하다', pairRomanized: 'u-ul-ha-da', pairNepali: 'उदास हुनु', pairEnglish: 'Depressed / Gloomy' },
  { korean: '화나다', koreanRomanized: 'hwa-na-da', nepali: 'रिसाउनु', english: 'Get angry', pairKorean: '짜증나다', pairRomanized: 'jja-jeung-na-da', pairNepali: 'झर्को लाग्नु', pairEnglish: 'Get irritated' },
  { korean: '어렵다', koreanRomanized: 'eo-ryeop-da', nepali: 'गाह्रो हुनु', english: 'Difficult', pairKorean: '힘들다', pairRomanized: 'him-deul-da', pairNepali: 'कठिन हुनु', pairEnglish: 'Hard / Tiring' },
  { korean: '쉽다', koreanRomanized: 'swip-da', nepali: 'सजिलो हुनु', english: 'Easy', pairKorean: '간단하다', pairRomanized: 'gan-dan-ha-da', pairNepali: 'सरल हुनु', pairEnglish: 'Simple' },
  { korean: '크다', koreanRomanized: 'keu-da', nepali: 'ठूलो हुनु', english: 'Big', pairKorean: '거대하다', pairRomanized: 'geo-dae-ha-da', pairNepali: 'विशाल हुनु', pairEnglish: 'Huge' },
  { korean: '작다', koreanRomanized: 'jak-da', nepali: 'सानो हुनु', english: 'Small', pairKorean: '조그맣다', pairRomanized: 'jo-geu-ma-ta', pairNepali: 'सानोतिनो हुनु', pairEnglish: 'Tiny' },
  { korean: '많다', koreanRomanized: 'man-ta', nepali: 'धेरै हुनु', english: 'Many', pairKorean: '풍부하다', pairRomanized: 'pung-bu-ha-da', pairNepali: 'प्रचुर हुनु', pairEnglish: 'Abundant' },
  { korean: '적다', koreanRomanized: 'jeok-da', nepali: 'थोरै हुनु', english: 'Few', pairKorean: '부족하다', pairRomanized: 'bu-jok-ha-da', pairNepali: 'अपुग हुनु', pairEnglish: 'Insufficient' },
  { korean: '빠르다', koreanRomanized: 'ppa-reu-da', nepali: 'छिटो हुनु', english: 'Fast', pairKorean: '신속하다', pairRomanized: 'sin-sok-ha-da', pairNepali: 'द्रुत हुनु', pairEnglish: 'Rapid / Quick' },
  { korean: '느리다', koreanRomanized: 'neu-ri-da', nepali: 'ढिलो हुनु', english: 'Slow', pairKorean: '천천히', pairRomanized: 'cheon-cheon-hi', pairNepali: 'बिस्तारै', pairEnglish: 'Slowly' },
  { korean: '깨끗하다', koreanRomanized: 'kkae-kkeut-ha-da', nepali: 'सफा हुनु', english: 'Clean', pairKorean: '청결하다', pairRomanized: 'cheong-gyeol-ha-da', pairNepali: 'स्वच्छ हुनु', pairEnglish: 'Hygienic / Clean' },
  { korean: '위험하다', koreanRomanized: 'wi-heom-ha-da', nepali: 'खतरनाक हुनु', english: 'Dangerous', pairKorean: '위태롭다', pairRomanized: 'wi-tae-rop-da', pairNepali: 'जोखिमपूर्ण हुनु', pairEnglish: 'Risky' },
  { korean: '월급날', koreanRomanized: 'wol-geup-nal', nepali: 'तलब पाउने दिन', english: 'Payday', pairKorean: '급여일', pairRomanized: 'geup-yeo-il', pairNepali: 'पारिश्रमिक दिन', pairEnglish: 'Salary day' },
  { korean: '약속', koreanRomanized: 'yak-sok', nepali: 'बाचा / भेटघाटको समय', english: 'Promise / Appointment', pairKorean: '예약', pairRomanized: 'ye-yak', pairNepali: 'बुकिङ / अग्रिम समय', pairEnglish: 'Reservation' },
  { korean: '신청하다', koreanRomanized: 'sin-cheong-ha-da', nepali: 'आवेदन दिनु', english: 'Apply', pairKorean: '접수하다', pairRomanized: 'jeop-su-ha-da', pairNepali: 'दर्ता गर्नु', pairEnglish: 'Submit / Register' },
  { korean: '확인하다', koreanRomanized: 'hwa-gin-ha-da', nepali: 'जाँच गर्नु / यकिन गर्नु', english: 'Confirm / Check', pairKorean: '점검하다', pairRomanized: 'jeom-geom-ha-da', pairNepali: 'निरीक्षण गर्नु', pairEnglish: 'Inspect' },
  { korean: '사용하다', koreanRomanized: 'sa-yong-ha-da', nepali: 'प्रयोग गर्नु', english: 'Use', pairKorean: '이용하다', pairRomanized: 'i-yong-ha-da', pairNepali: 'उपयोग गर्नु', pairEnglish: 'Utilize' },
  { korean: '취소하다', koreanRomanized: 'chwi-so-ha-da', nepali: 'रद्द गर्नु', english: 'Cancel', pairKorean: '포기하다', pairRomanized: 'po-gi-ha-da', pairNepali: 'त्याग्नु / छोड्नु', pairEnglish: 'Give up' },
  { korean: '바꾸다', koreanRomanized: 'ba-kku-da', nepali: 'साट्नु / बदल्नु', english: 'Change / Exchange', pairKorean: '교환하다', pairRomanized: 'gyo-hwan-ha-da', pairNepali: 'आदानप्रदान गर्नु', pairEnglish: 'Exchange' },
  { korean: '감사합니다', koreanRomanized: 'gam-sa-ham-ni-da', nepali: 'धन्यवाद', english: 'Thank you', pairKorean: '고맙습니다', pairRomanized: 'go-map-seum-ni-da', pairNepali: 'धेरै धन्यवाद', pairEnglish: 'Thank you very much' },
  { korean: '죄송합니다', koreanRomanized: 'joe-song-ham-ni-da', nepali: 'माफ गर्नुहोस्', english: 'Sorry', pairKorean: '미안합니다', pairRomanized: 'mi-an-ham-ni-da', pairNepali: 'माफ पाऊँ', pairEnglish: 'Sorry' },
  { korean: '공장', koreanRomanized: 'gong-jang', nepali: 'कारखाना', english: 'Factory', pairKorean: '작업장', pairRomanized: 'jak-eop-jang', pairNepali: 'कार्यस्थल', pairEnglish: 'Workplace' },
  { korean: '작업', koreanRomanized: 'jak-eop', nepali: 'काम / कार्य', english: 'Work', pairKorean: '업무', pairRomanized: 'eop-mu', pairNepali: 'कार्य / ड्युटी', pairEnglish: 'Duty / Work' },
  { korean: '출근하다', koreanRomanized: 'chul-geun-ha-da', nepali: 'काममा जानु', english: 'Go to work', pairKorean: '일하러 가다', pairRomanized: 'il-ha-reo ga-da', pairNepali: 'काम गर्न जानु', pairEnglish: 'Go to work' },
  { korean: '퇴근하다', koreanRomanized: 'toe-geun-ha-da', nepali: 'कामबाट फर्कनु', english: 'Leave work', pairKorean: '일을 마치다', pairRomanized: 'il-eul ma-chi-da', pairNepali: 'काम सक्नु', pairEnglish: 'Finish work' },
  { korean: '잔업하다', koreanRomanized: 'jan-eop-ha-da', nepali: 'ओभरटाइम गर्नु', english: 'Overtime', pairKorean: '연장 근무하다', pairRomanized: 'yeon-jang geun-mu-ha-da', pairNepali: 'थप समय काम गर्नु', pairEnglish: 'Work overtime' },
  { korean: '기계', koreanRomanized: 'gi-gye', nepali: 'मेसिन', english: 'Machine', pairKorean: '장비', pairRomanized: 'jang-bi', pairNepali: 'उपकरण', pairEnglish: 'Equipment' },
  { korean: '작동하다', koreanRomanized: 'jak-dong-ha-da', nepali: 'चलाउनु', english: 'Operate', pairKorean: '가동하다', pairRomanized: 'ga-dong-ha-da', pairNepali: 'सञ्चालन गर्नु', pairEnglish: 'Run / Operate' },
  { korean: '조심하다', koreanRomanized: 'jo-sim-ha-da', nepali: 'सावधानी अपनाउनु', english: 'Be careful', pairKorean: '주의하다', pairRomanized: 'ju-ui-ha-da', pairNepali: 'ध्यान दिनु / सतर्क हुनु', pairEnglish: 'Pay attention' },
  { korean: '안전하다', koreanRomanized: 'an-jeon-ha-da', nepali: 'सुरक्षित हुनु', english: 'Safe', pairKorean: '무사하다', pairRomanized: 'mu-sa-ha-da', pairNepali: 'सकुशल हुनु', pairEnglish: 'Safe and sound' },
  { korean: '운반하다', koreanRomanized: 'un-ban-ha-da', nepali: 'ओसार्नु / बोक्नु', english: 'Transport', pairKorean: '나르다', pairRomanized: 'na-reu-da', pairNepali: 'बोकेर लैजानु', pairEnglish: 'Carry' },
  { korean: '길다', koreanRomanized: 'gil-da', nepali: 'लामो हुनु', english: 'Long', pairKorean: '오래다', pairRomanized: 'o-rae-da', pairNepali: 'धेरै समयको हुनु', pairEnglish: 'Long time' },
  { korean: '짧다', koreanRomanized: 'jjal-da', nepali: 'छोटो हुनु', english: 'Short', pairKorean: '잠깐이다', pairRomanized: 'jam-kkan-i-da', pairNepali: 'छोटो समयको हुनु', pairEnglish: 'Brief' },
  { korean: '높다', koreanRomanized: 'nop-da', nepali: 'अग्लो हुनु', english: 'High', pairKorean: '우뚝하다', pairRomanized: 'u-ttuk-ha-da', pairNepali: 'उच्च हुनु', pairEnglish: 'Tall / High' },
  { korean: '넓다', koreanRomanized: 'neol-da', nepali: 'फराकिलो हुनु', english: 'Wide', pairKorean: '광활하다', pairRomanized: 'gwang-hwal-ha-da', pairNepali: 'विस्तृत हुनु', pairEnglish: 'Spacious' },
  { korean: '비싸다', koreanRomanized: 'bi-ssa-da', nepali: 'महँगो हुनु', english: 'Expensive', pairKorean: '고액이다', pairRomanized: 'go-aek-i-da', pairNepali: 'उच्च मूल्यको हुनु', pairEnglish: 'High-priced' },
  { korean: '싸다', koreanRomanized: 'ssa-da', nepali: 'सस्तो हुनु', english: 'Cheap', pairKorean: '저렴하다', pairRomanized: 'jeo-ryeom-ha-da', pairNepali: 'सस्तो / किफायती हुनु', pairEnglish: 'Inexpensive' },
  { korean: '아프다', koreanRomanized: 'a-peu-da', nepali: 'बिरामी हुनु', english: 'Sick', pairKorean: '편찮다', pairRomanized: 'pyeon-chan-ta', pairNepali: 'अस्वस्थ हुनु', pairEnglish: 'Unwell' },
  { korean: '건강하다', koreanRomanized: 'geon-gang-ha-da', nepali: 'स्वस्थ हुनु', english: 'Healthy', pairKorean: '튼튼하다', pairRomanized: 'teun-teun-ha-da', pairNepali: 'बलियो र स्वस्थ हुनु', pairEnglish: 'Strong / Healthy' },
  { korean: '있다', koreanRomanized: 'it-da', nepali: 'हुनु / छ', english: 'Exist / Have', pairKorean: '존재하다', pairRomanized: 'jon-jae-ha-da', pairNepali: 'अस्तित्वमा हुनु', pairEnglish: 'Exist' },
  { korean: '없다', koreanRomanized: 'eop-da', nepali: 'नहुनु / छैन', english: 'Absent', pairKorean: '부족하다', pairRomanized: 'bu-jok-ha-da', pairNepali: 'अपुग हुनु', pairEnglish: 'Lack' },
  { korean: '공부하다', koreanRomanized: 'gong-bu-ha-da', nepali: 'अध्ययन गर्नु', english: 'Study', pairKorean: '학습하다', pairRomanized: 'hak-seup-ha-da', pairNepali: 'सिक्नु / अध्ययन गर्नु', pairEnglish: 'Learn' },
  { korean: '값', koreanRomanized: 'gap', nepali: 'मूल्य / दाम', english: 'Price', pairKorean: '가격', pairRomanized: 'ga-gyeok', pairNepali: 'दाम / भाउ', pairEnglish: 'Price / Cost' },
  { korean: '돈', koreanRomanized: 'don', nepali: 'पैसा', english: 'Money', pairKorean: '현금', pairRomanized: 'hyeon-geum', pairNepali: 'नगद', pairEnglish: 'Cash' },
  { korean: '오늘', koreanRomanized: 'o-neul', nepali: 'आज', english: 'Today', pairKorean: '금일', pairRomanized: 'geum-il', pairNepali: 'आजको दिन', pairEnglish: 'This day' },
  { korean: '내일', koreanRomanized: 'nae-il', nepali: 'भोलि', english: 'Tomorrow', pairKorean: '명일', pairRomanized: 'myeong-il', pairNepali: 'भोलिपल्ट', pairEnglish: 'Next day' },
  { korean: '어제', koreanRomanized: 'eo-je', nepali: 'हिजो', english: 'Yesterday', pairKorean: '작일', pairRomanized: 'jak-il', pairNepali: 'हिजोको दिन', pairEnglish: 'Previous day' },
  { korean: '지금', koreanRomanized: 'ji-geum', nepali: 'अहिले', english: 'Now', pairKorean: '당장', pairRomanized: 'dang-jang', pairNepali: 'तुरुन्तै', pairEnglish: 'Right now' },
  { korean: '읽다', koreanRomanized: 'ik-da', nepali: 'पढ्नु', english: 'Read', pairKorean: '독서하다', pairRomanized: 'dok-seo-ha-da', pairNepali: 'किताब पढ्नु', pairEnglish: 'Read books' },
  { korean: '가다', koreanRomanized: 'ga-da', nepali: 'जानु', english: 'Go', pairKorean: '이동하다', pairRomanized: 'i-dong-ha-da', pairNepali: 'सर्नु / जानु', pairEnglish: 'Move / Go' },
  { korean: '오다', koreanRomanized: 'o-da', nepali: 'आउनु', english: 'Come', pairKorean: '도착하다', pairRomanized: 'do-chak-ha-da', pairNepali: 'आइपुग्नु', pairEnglish: 'Arrive' },
  { korean: '주다', koreanRomanized: 'ju-da', nepali: 'दिनु', english: 'Give', pairKorean: '제공하다', pairRomanized: 'je-gong-ha-da', pairNepali: 'प्रदान गर्नु', pairEnglish: 'Provide' },
  { korean: '받다', koreanRomanized: 'bat-da', nepali: 'पाउनु / लिनु', english: 'Receive', pairKorean: '수령하다', pairRomanized: 'su-ryeong-ha-da', pairNepali: 'प्राप्त गर्नु', pairEnglish: 'Receive' },
  { korean: '열다', koreanRomanized: 'yeol-da', nepali: 'खोल्नु', english: 'Open', pairKorean: '개방하다', pairRomanized: 'gae-bang-ha-da', pairNepali: 'खुला गर्नु', pairEnglish: 'Open up' },
  { korean: '닫다', koreanRomanized: 'dat-da', nepali: 'बन्द गर्नु', english: 'Close', pairKorean: '잠그다', pairRomanized: 'jam-geu-da', pairNepali: 'ताल्चा लगाउनु / बन्द गर्नु', pairEnglish: 'Lock / Shut' }
];

let _antonymMap = null;
let _synonymMap = null;

function ensureRelationMaps() {
  if (_antonymMap && _synonymMap) return;
  _antonymMap = new Map();
  _synonymMap = new Map();

  const addBidirectional = (map, a, b) => {
    const keyA = (a.korean || '').trim();
    const keyB = (b.korean || '').trim();
    if (!keyA || !keyB || keyA === keyB) return;
    if (!map.has(keyA)) map.set(keyA, []);
    if (!map.get(keyA).some((x) => x.korean === keyB)) map.get(keyA).push(b);
    if (!map.has(keyB)) map.set(keyB, []);
    if (!map.get(keyB).some((x) => x.korean === keyA)) map.get(keyB).push(a);
  };

  for (const item of KOREAN_ANTONYMS_LIST) {
    addBidirectional(
      _antonymMap,
      { korean: item.korean, nepali: item.nepali, english: item.english },
      { korean: item.pairKorean, nepali: item.pairNepali, english: item.pairEnglish }
    );
  }
  for (const item of KOREAN_SYNONYMS_LIST) {
    addBidirectional(
      _synonymMap,
      { korean: item.korean, nepali: item.nepali, english: item.english },
      { korean: item.pairKorean, nepali: item.pairNepali, english: item.pairEnglish }
    );
  }
}

export function getKoreanWordRelations(wordObj, searchableWords = []) {
  if (!wordObj || !wordObj.korean) return { antonyms: [], synonyms: [] };
  ensureRelationMaps();
  const key = wordObj.korean.trim();
  const antonyms = [...(_antonymMap.get(key) || [])];
  const synonyms = [...(_synonymMap.get(key) || [])];

  // Dynamic fallback: find synonyms from searchable dictionary words sharing exact primary English/Nepali meaning
  if (synonyms.length === 0 && Array.isArray(searchableWords) && searchableWords.length > 1) {
    const primaryEn = (wordObj.english || '').split(/[\/,;]/)[0].trim().toLowerCase();
    if (primaryEn && primaryEn.length >= 3) {
      for (const candidate of searchableWords) {
        if (!candidate || !candidate.korean) continue;
        const candKey = candidate.korean.trim();
        if (candKey === key) continue;
        const candEn = (candidate.english || '').split(/[\/,;]/)[0].trim().toLowerCase();
        if (candEn && candEn === primaryEn && !antonyms.some((a) => a.korean === candKey)) {
          if (!synonyms.some((s) => s.korean === candKey)) {
            synonyms.push({
              korean: candKey,
              nepali: candidate.nepali || '',
              english: candidate.english || ''
            });
            if (synonyms.length >= 2) break;
          }
        }
      }
    }
  }

  return { antonyms, synonyms };
}
