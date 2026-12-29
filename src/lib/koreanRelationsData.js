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
  { korean: '유명하다', koreanRomanized: 'yu-myeong-ha-da', nepali: 'प्रसिद्ध हुनु', english: 'Famous', pairKorean: '평범하다', pairRomanized: 'pyeong-beom-ha-da', pairNepali: 'साधारण हुनु', pairEnglish: 'Ordinary' }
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
  { korean: '보내다', koreanRomanized: 'bo-nae-da', nepali: 'पठाउनु', english: 'Send', pairKorean: '부치다', pairRomanized: 'bu-chi-da', pairNepali: 'हुलाक/पार्सल पठाउनु', pairEnglish: 'Mail / Ship' }
];
