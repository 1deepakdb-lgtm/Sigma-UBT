'use client';

import React, { useState, useEffect, useRef } from 'react';

// WAV Audio Encoder from AudioBuffer
function audioBufferToWav(buffer) {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;

  const length = buffer.length * numChannels * bytesPerSample;
  const bufferArray = new ArrayBuffer(44 + length);
  const view = new DataView(bufferArray);

  /* RIFF identifier */
  writeString(view, 0, 'RIFF');
  /* RIFF chunk length */
  view.setUint32(4, 36 + length, true);
  /* RIFF type */
  writeString(view, 8, 'WAVE');
  /* format chunk identifier */
  writeString(view, 12, 'fmt ');
  /* format chunk length */
  view.setUint32(16, 16, true);
  /* sample format (raw) */
  view.setUint16(20, format, true);
  /* channel count */
  view.setUint16(22, numChannels, true);
  /* sample rate */
  view.setUint32(24, sampleRate, true);
  /* byte rate (sample rate * block align) */
  view.setUint32(28, sampleRate * blockAlign, true);
  /* block align (channel count * bytes per sample) */
  view.setUint16(32, blockAlign, true);
  /* bits per sample */
  view.setUint16(34, bitDepth, true);
  /* data chunk identifier */
  writeString(view, 36, 'data');
  /* data chunk length */
  view.setUint32(40, length, true);

  // Interleave and write audio data
  const channels = [];
  for (let i = 0; i < numChannels; i++) {
    channels.push(buffer.getChannelData(i));
  }

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let channel = 0; channel < numChannels; channel++) {
      let sample = channels[channel][i];
      // Clamp between -1 and 1
      sample = Math.max(-1, Math.min(1, sample));
      // Scale to 16-bit signed integer
      const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, intSample, true);
      offset += 2;
    }
  }

  return new Blob([view], { type: 'audio/wav' });
}

function writeString(view, offset, string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

// Authentic EPS-TOPIK Dual-Tone Bell Chime Generator (Ding-Dong)
function createEpsExamBellBuffer(ctx) {
  const sampleRate = ctx.sampleRate || 44100;
  const duration = 1.3;
  const numSamples = Math.round(sampleRate * duration);
  const buffer = ctx.createBuffer(2, numSamples, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;

    // Tone 1: High Bell "Ding" at t = 0s (C6 1046.50 Hz + harmonics)
    if (t >= 0 && t < 0.85) {
      const env1 = Math.exp(-t * 5.8);
      const tone1 = 
        0.50 * Math.sin(2 * Math.PI * 1046.50 * t) + 
        0.26 * Math.sin(2 * Math.PI * 2093.00 * t) + 
        0.14 * Math.sin(2 * Math.PI * 3139.50 * t) +
        0.06 * Math.sin(2 * Math.PI * 4186.00 * t);
      sample += tone1 * env1;
    }

    // Tone 2: Warm Bell "Dong" at t = 0.38s (G5 783.99 Hz + harmonics)
    if (t >= 0.38) {
      const t2 = t - 0.38;
      const env2 = Math.exp(-t2 * 4.2);
      const tone2 = 
        0.58 * Math.sin(2 * Math.PI * 783.99 * t2) + 
        0.24 * Math.sin(2 * Math.PI * 1567.98 * t2) + 
        0.12 * Math.sin(2 * Math.PI * 2351.97 * t2) +
        0.05 * Math.sin(2 * Math.PI * 3135.96 * t2);
      sample += tone2 * env2;
    }

    sample = Math.max(-0.95, Math.min(0.95, sample * 0.75));
    left[i] = sample;
    right[i] = sample;
  }
  return buffer;
}

// Sample EPS-TOPIK Q21-Q40 Question Scripts (Pure question text; Question numbers are kept separate!)
const SAMPLE_EPS_LISTENING_DATA = [
  {
    qNum: 21,
    title: "21번 문제입니다. 들은 것을 고르십시오.",
    questionText: "들은 것을 고르십시오. [가방]",
    options: ["가방", "공책", "지갑", "모자"]
  },
  {
    qNum: 22,
    title: "22번 문제입니다. 들은 것을 고르십시오.",
    questionText: "들은 것을 고르십시오. [선풍기]",
    options: ["세탁기", "선풍기", "냉장고", "청소기"]
  },
  {
    qNum: 23,
    title: "23번 문제입니다. 그림을 보고 알맞은 것을 고르십시오.",
    questionText: "이것은 무엇입니까?",
    options: ["안경입니다.", "모자입니다.", "시계입니다.", "신발입니다."]
  },
  {
    qNum: 24,
    title: "24번 문제입니다. 그림을 보고 알맞은 것을 고르십시오.",
    questionText: "이 사람은 지금 무엇을 하고 있습니까?",
    options: ["잠을 자고 있습니다.", "청소를 하고 있습니다.", "밥을 먹고 있습니다.", "전화를 걸고 있습니다."]
  },
  {
    qNum: 25,
    title: "25번 문제입니다. 질문을 듣고 알맞은 대답을 고르십시오.",
    questionText: "언제 한국에 왔습니까?",
    options: ["작년 3월에 왔습니다.", "비행기를 타고 왔습니다.", "친구와 함께 왔습니다.", "한국말을 배우러 왔습니다."]
  },
  {
    qNum: 26,
    title: "26번 문제입니다. 질문을 듣고 알맞은 대답을 고르십시오.",
    questionText: "오늘 저녁에 시간 있어요?",
    options: ["네, 오늘 저녁에 바빠요.", "네, 같이 영화 봐요.", "아니요, 내일 갈 거예요.", "네, 어제 만났어요."]
  },
  {
    qNum: 27,
    title: "27번 문제입니다. 잘 듣고 내용과 관계있는 그림을 고르십시오.",
    questionText: "지금 몇 시예요? 세 시 삼십 분이에요.",
    options: ["2시 30분", "3시 30분", "4시 30분", "3시 정각"]
  },
  {
    qNum: 28,
    title: "28번 문제입니다. 잘 듣고 내용과 관계있는 것을 고르십시오.",
    questionText: "수루 씨는 어디에서 일해요? 저는 가구 공장에서 일해요.",
    options: ["가구 공장", "식당", "병원", "은행"]
  },
  {
    qNum: 29,
    title: "29번 문제입니다. 대화를 듣고 알맞은 것을 고르십시오.",
    questionText: "남자는 어디가 아픕니까? 머리가 아프고 열이 나요.",
    options: ["다리가 아픕니다.", "머리가 아픕니다.", "배가 아픕니다.", "눈이 아픕니다."]
  },
  {
    qNum: 30,
    title: "30번 문제입니다. 대화를 듣고 알맞은 것을 고르십시오.",
    questionText: "이 사람은 주말에 무엇을 했습니까? 친구와 등산을 갔어요.",
    options: ["수영을 했습니다.", "등산을 했습니다.", "쇼핑을 했습니다.", "집에서 잤습니다."]
  },
  {
    qNum: 31,
    title: "31번 문제입니다. 이야기를 듣고 질문에 알맞은 대답을 고르십시오.",
    questionText: "두 사람은 내일 무엇을 할 것입니까? 내일 같이 축구하러 가요.",
    options: ["축구를 합니다.", "영화를 봅니다.", "공부합니다.", "등산합니다."]
  },
  {
    qNum: 32,
    title: "32번 문제입니다. 이야기를 듣고 질문에 알맞은 대답을 고르십시오.",
    questionText: "여자는 왜 늦었습니까? 길이 많이 막혀서 늦었습니다.",
    options: ["차가 막혀서", "늦잠을 자서", "길을 잃어서", "비가 많이 와서"]
  },
  {
    qNum: 33,
    title: "33번 문제입니다. 이야기를 듣고 질문에 알맞은 대답을 고르십시오.",
    questionText: "남자의 직업은 무엇입니까? 저는 농장에서 과일을 재배합니다.",
    options: ["농부", "의사", "경찰관", "요리사"]
  },
  {
    qNum: 34,
    title: "34번 문제입니다. 이야기를 듣고 질문에 알맞은 대답을 고르십시오.",
    questionText: "회식은 언제입니까? 이번 주 금요일 저녁 7시입니다.",
    options: ["금요일 저녁", "토요일 점심", "목요일 저녁", "일요일 저녁"]
  },
  {
    qNum: 35,
    title: "35번 문제입니다. 이야기를 듣고 질문에 알맞은 대답을 고르십시오.",
    questionText: "남자는 오늘 무엇을 해야 합니까? 상자를 창고로 옮겨야 합니다.",
    options: ["상자를 옮깁니다.", "청소를 합니다.", "서류를 복사합니다.", "기계를 고칩니다."]
  },
  {
    qNum: 36,
    title: "36번 문제입니다. 이야기를 듣고 질문에 알맞은 대답을 고르십시오.",
    questionText: "여자는 휴가 때 어디에 갈 것입니까? 제주도에 갈 생각이에요.",
    options: ["제주도", "부산", "설악산", "경주"]
  },
  {
    qNum: 37,
    title: "37번 문제입니다. 하나의 이야기를 듣고 두 개의 질문에 답하십시오.",
    questionText: "기숙사 규칙에 대한 안내 방송입니다. 밤 10시 이후에는 조용히 해 주십시오.",
    options: ["기숙사 시설 안내", "청소 당번 안내", "야간 규칙 안내", "외출 시간 안내"]
  },
  {
    qNum: 38,
    title: "38번 문제입니다. 안내 방송을 듣고 질문에 답하십시오.",
    questionText: "이 방송은 누구를 위한 것입니까? 새로 입사한 외국인 근로자 여러분 환영합니다.",
    options: ["신입 외국인 근로자", "기숙사 관리인", "병원 환자", "공항 승객"]
  },
  {
    qNum: 39,
    title: "39번 문제입니다. 담화를 듣고 질문에 답하십시오.",
    questionText: "공장에서 작업할 때 주의해야 할 점은 무엇입니까? 반드시 안전모와 안전화를 착용하세요.",
    options: ["안전 장비 착용", "기계 청소", "휴식 시간 준수", "출근 시간 엄수"]
  },
  {
    qNum: 40,
    title: "40번 문제입니다. 담화를 듣고 질문에 답하십시오.",
    questionText: "월급날은 언제입니까? 매월 25일에 통장으로 입금됩니다.",
    options: ["매월 25일", "매월 10일", "매월 마지막 날", "매월 15일"]
  }
];

import { hasEpsListeningStudioAccess } from '@/lib/packageAccess';
import { getAuthHeaders } from '@/lib/clientAuth';

export default function ListeningExamSynchronizer({ instituteLanguage = 'korean', isSuperAdmin = null, hasListeningAccess = null, canUpdateUbtSets = null }) {
  // Access control: Super Admin always; Institute when granted via Assigned Package (e.g. "All Package" or "EPS Listening Studio")
  const [isAuthorized, setIsAuthorized] = useState(() => {
    if (isSuperAdmin === true || hasListeningAccess === true) return true;
    if (hasListeningAccess === false) return false;
    if (isSuperAdmin === false && hasListeningAccess !== true) {
      if (typeof window !== 'undefined') {
        const pathname = window.location.pathname || '';
        const r = (localStorage.getItem('currentRole') || localStorage.getItem('role') || '').toLowerCase();
        const pkg = localStorage.getItem('instituteExamPackage') || localStorage.getItem('currentInstitutePackage') || '';
        if ((r === 'institute' || pathname.startsWith('/institute')) && !pathname.includes('/student')) {
          return hasEpsListeningStudioAccess(pkg);
        }
      }
      return false;
    }
    if (typeof window === 'undefined') return false;
    try {
      const pathname = window.location.pathname || '';
      if (pathname.includes('/student')) return false;
      if (pathname.startsWith('/admin')) return true;
      if (window.location.search?.includes('superadmin=true')) return true;

      const r = (localStorage.getItem('currentRole') || localStorage.getItem('role') || '').toLowerCase();
      if (r === 'student' || r === 'staff' || r === 'teacher') return false;
      if (r === 'admin' || r === 'superadmin') return true;
      if (r === 'institute' || pathname.startsWith('/institute')) {
        const pkg = localStorage.getItem('instituteExamPackage') || localStorage.getItem('currentInstitutePackage') || '';
        return hasEpsListeningStudioAccess(pkg);
      }

      const u = localStorage.getItem('user') || localStorage.getItem('currentUser');
      if (u) {
        const parsed = JSON.parse(u);
        const ur = (parsed?.role || '').toLowerCase();
        if (ur === 'student' || ur === 'staff') return false;
        if (ur === 'admin' || ur === 'superadmin') return true;
        if (ur === 'institute') {
          const pkg = parsed?.institute?.examPackage || parsed?.instituteExamPackage || localStorage.getItem('instituteExamPackage') || '';
          return hasEpsListeningStudioAccess(pkg);
        }
      }
      if (pathname.startsWith('/voice-studio')) return true;
    } catch (e) {}
    return false;
  });

  useEffect(() => {
    if (isSuperAdmin === true || hasListeningAccess === true) {
      setIsAuthorized(true);
    } else if (hasListeningAccess === false && isSuperAdmin !== true) {
      setIsAuthorized(false);
    }
  }, [isSuperAdmin, hasListeningAccess]);

  if (!isAuthorized) {
    return null;
  }

  // Questions 21 to 40 state
  const [questions, setQuestions] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('eps_listening_studio_q21_q40');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length === 20) {
            return parsed;
          }
        }
      } catch (e) {}
    }

    // Default template for 20 questions (Q21 to Q40)
    return SAMPLE_EPS_LISTENING_DATA.map(sample => ({
      qNum: sample.qNum,
      title: sample.title,
      questionText: sample.questionText,
      questionAudioUrl: null,
      questionAudioFile: null,
      questionDuration: 0,
      repeatQuestion: 1, // 1 time or 2 times
      nextGapSec: 7.0, // Gap / pause before next question begins
      options: [
        { id: 1, text: sample.options[0] || '1번', audioUrl: null, audioFile: null, duration: 0 },
        { id: 2, text: sample.options[1] || '2번', audioUrl: null, audioFile: null, duration: 0 },
        { id: 3, text: sample.options[2] || '3번', audioUrl: null, audioFile: null, duration: 0 },
        { id: 4, text: sample.options[3] || '4번', audioUrl: null, audioFile: null, duration: 0 }
      ]
    }));
  });

  // Current Active Question (21 to 40)
  const [activeQNum, setActiveQNum] = useState(21);
  const currentQuestion = questions.find(q => q.qNum === activeQNum) || questions[0];
  const isSingleWord = Boolean(currentQuestion.isSingleWord || currentQuestion.singleAudioText?.trim() || currentQuestion.singleAudioUrl);

  // Timing Gaps & Sequence Configuration (As requested: Bell -> 1s gap -> Question number -> 1s gap -> Prompt -> 3s gap -> Options -> 7s gap)
  const [includeBell, setIncludeBell] = useState(true); // Bell chime before each question
  const [bellGapSec, setBellGapSec] = useState(1.0); // 1.0s gap after bell chime
  const [includeQuestionNumber, setIncludeQuestionNumber] = useState(true); // "21번", "22번", etc.
  const [qNumFormat, setQNumFormat] = useState('short'); // 'short' ("21번.") or 'full' ("21번 문제입니다.")
  const [qNumGapSec, setQNumGapSec] = useState(1.0); // 1.0s gap after question number announcement
  const [includeOptionNumber, setIncludeOptionNumber] = useState(true); // Announce "1번.", "2번." separately in master track
  const [optionGapSec, setOptionGapSec] = useState(3.0); // 3 seconds between question and option, and between options
  const [questionGapSec, setQuestionGapSec] = useState(7.0); // 7 seconds (6 to 8s) between questions

  // Custom Bell Sound
  const [customBellAudioUrl, setCustomBellAudioUrl] = useState(null);
  const [customBellFileName, setCustomBellFileName] = useState('');
  const [defaultBellUrl, setDefaultBellUrl] = useState(null);

  // Single Question Sequence Preview State
  const [previewStage, setPreviewStage] = useState(null); // 'bell' | 'gap-bell' | 'qnum' | 'gap-qnum' | 'prompt' | 'gap-prompt' | 'opt-1' | 'opt-2' | 'opt-3' | 'opt-4'
  const previewCancelRef = useRef(false);

  // Voice Selection for AI Generation
  const [voiceGender, setVoiceGender] = useState('female');
  const [speakingRate, setSpeakingRate] = useState('-4%');

  // Generation / Synthesis States
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthProgress, setSynthProgress] = useState(0);
  const [synthStatusText, setSynthStatusText] = useState('');
  const [masterAudioUrl, setMasterAudioUrl] = useState(null);
  const [masterDuration, setMasterDuration] = useState(0);

  // Audio Playback Preview State
  const [playingItemKey, setPlayingItemKey] = useState(null); // 'q' or 'opt-1' etc.
  const previewAudioRef = useRef(null);

  // Master Audio Player State
  const masterAudioRef = useRef(null);
  const [isMasterPlaying, setIsMasterPlaying] = useState(false);
  const [masterCurrentTime, setMasterCurrentTime] = useState(0);

  // Individual Option Generating state
  const [generatingKey, setGeneratingKey] = useState(null);

  // UBT Set Update Authority: strictly Super Admin OR SIGMA Education Korean Language Center only
  const canSyncToUbtSets = (() => {
    if (isSuperAdmin === true) return true;
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname || '';
      if (pathname.includes('/student')) return false;
      if (pathname.startsWith('/admin') || pathname.startsWith('/voice-studio')) return true;
      const r = (localStorage.getItem('currentRole') || localStorage.getItem('role') || '').toLowerCase();
      if (r === 'admin' || r === 'superadmin') return true;
      if (r === 'institute' || pathname.startsWith('/institute')) {
        const instName = (
          localStorage.getItem('currentInstitute') ||
          localStorage.getItem('instituteName') ||
          localStorage.getItem('userName') ||
          ''
        ).toLowerCase();
        return instName.includes('sigma');
      }
    }
    return false;
  })();

  // ─────────────────────────────────────────────────────────────────────────────
  // TARGET EXAM SET INTEGRATION (AUTO-UPDATE SELECTED QUESTION FOR AUTHORIZED USERS)
  // ─────────────────────────────────────────────────────────────────────────────
  const [availableSets, setAvailableSets] = useState([]);
  const [selectedSetId, setSelectedSetId] = useState('');
  const [selectedSet, setSelectedSet] = useState(null);
  const [syncStatus, setSyncStatus] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [setSearchTerm, setSetSearchTerm] = useState('');
  const selectedSetRef = useRef(null);
  selectedSetRef.current = selectedSet;
  // Auto-update selected question's listening & option audios in UBT set when authorized
  const isAutoSyncRef = useRef(canSyncToUbtSets);
  isAutoSyncRef.current = canSyncToUbtSets;

  // Load available Exam Sets ONLY when caller has UBT Update authority
  useEffect(() => {
    if (!canSyncToUbtSets) {
      setAvailableSets([]);
      setSelectedSetId('');
      setSelectedSet(null);
      return;
    }
    const loadSets = async () => {
      try {
        let localSets = [];
        try {
          localSets = JSON.parse(localStorage.getItem('examSets') || '[]');
        } catch (e) {}

        let serverSets = [];
        try {
          const res = await fetch('/api/admin/packages?all=true&superadmin=true', { headers: getAuthHeaders(), cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.sets)) serverSets = data.sets;
          }
        } catch (e) {}

        const setMap = new Map();
        [...localSets, ...serverSets].forEach(s => {
          if (!s || !s.name) return;
          const key = (s.name || '').trim().toUpperCase();
          const existing = setMap.get(key);
          setMap.set(key, { ...existing, ...s, name: key });
        });

        const merged = Array.from(setMap.values());
        merged.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setAvailableSets(merged);

        // Auto-select last used set if saved
        const savedId = typeof window !== 'undefined' ? localStorage.getItem('eps_listening_selected_set_id') : null;
        if (savedId) {
          const found = merged.find(s => s.id === savedId || s.name === savedId);
          if (found) {
            setSelectedSetId(found.id || found.name);
            setSelectedSet(found);
          }
        }
      } catch (err) {
        console.warn('Failed to load exam sets:', err);
      }
    };
    loadSets();
  }, [canSyncToUbtSets]);

  // Separate UBT sets & Chapterwise sets
  const ubtSetsList = availableSets.filter(s => {
    const name = (s.name || '').toLowerCase();
    const pkg = (s.packageName || '').toLowerCase();
    const type = (s.setType || '').toLowerCase();
    return type === 'ubt' || name.includes('ubt') || pkg.includes('ubt') || pkg.includes('full set');
  });

  const chapterSetsList = availableSets.filter(s => {
    const name = (s.name || '').toLowerCase();
    const pkg = (s.packageName || '').toLowerCase();
    const type = (s.setType || '').toLowerCase();
    return type === 'chapterwise' || name.includes('chapter') || pkg.includes('chapter') || (s.name && /^SET\s+\d+$/i.test(s.name));
  });

  // Select target exam set and load existing Q21-Q40 questions
  const handleSelectSet = async (targetId) => {
    setSelectedSetId(targetId);
    if (!targetId) {
      setSelectedSet(null);
      if (typeof window !== 'undefined') localStorage.removeItem('eps_listening_selected_set_id');
      return;
    }

    const target = availableSets.find(s => s.id === targetId || s.name === targetId);
    if (!target) return;
    setSelectedSet(target);
    if (typeof window !== 'undefined') localStorage.setItem('eps_listening_selected_set_id', target.id || target.name);

    setIsSyncing(true);
    setSyncStatus(`Loading Q21–Q40 questions from "${target.name}"...`);

    try {
      let serverQuestions = [];
      try {
        const url = target.id 
          ? `/api/admin/questions?setId=${encodeURIComponent(target.id)}` 
          : `/api/admin/questions?setName=${encodeURIComponent(target.name)}`;
        const res = await fetch(url, { headers: getAuthHeaders(), cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.questions)) serverQuestions = data.questions;
        }
      } catch (e) {}

      let localBank = [];
      try {
        localBank = JSON.parse(localStorage.getItem('questionBank') || '[]');
      } catch (e) {}

      const cleanTargetName = (target.name || '').trim().toUpperCase();
      const mergedSetQuestions = [
        ...serverQuestions,
        ...localBank.filter(q => (q.setId && q.setId === target.id) || (q.set && q.set.trim().toUpperCase() === cleanTargetName))
      ];

      setQuestions(prev => prev.map(sample => {
        const found = mergedSetQuestions.find(q => Number(q.qIndex) === sample.qNum);
        if (!found) return sample;

        const qText = (found.description || found.questionHeading || found.mainHeading || '')
          .replace(/^\[\s*\d+\s*\]\s*/, '')
          .replace(/^[0-9]+번\s*(?:문제입니다)?[\.\,\s]*/, '')
          .trim();

        const rawOpts = Array.isArray(found.options) ? found.options : [];
        const mappedOpts = sample.options.map(opt => {
          const item = rawOpts[opt.id - 1] || rawOpts.find(o => o.id === opt.id);
          const rawText = typeof item === 'string' ? item : (item?.text || opt.text || '');
          const cleanText = rawText.replace(/^[0-9]+번[\.\,\s]*/, '').replace(/^[0-9]+[\.\)\s]+/, '').trim();
          const audioUrl = typeof item === 'object' && item !== null ? (item.audio || null) : null;
          return {
            ...opt,
            text: cleanText || opt.text,
            audioUrl: audioUrl || opt.audioUrl
          };
        });

        return {
          ...sample,
          questionText: qText || sample.questionText,
          questionAudioUrl: found.audio || sample.questionAudioUrl,
          options: mappedOpts
        };
      }));

      setSyncStatus(`✓ Loaded Q21–Q40 from ${target.name}`);
      setTimeout(() => setSyncStatus(''), 3500);
    } catch (err) {
      console.error('Error loading set questions:', err);
      setSyncStatus(`Notice: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Manual save of a single question to target Exam Set (strictly gated to Super Admin or Particular Authorized Institute)
  const syncQuestionToTargetSet = async (qNum, qData, targetSet = selectedSetRef.current) => {
    if (!canSyncToUbtSets || !targetSet) return false;

    try {
      const cleanSetName = (targetSet.name || '').trim().toUpperCase();
      const cleanPkgName = targetSet.packageName || 'Full Set UBT';

      // Text fields: pure question prompt text without question number prefixes ("21번 문제입니다.")
      const qText = (qData.questionText || '')
        .replace(/^\[\s*\d+\s*\]\s*/, '')
        .replace(/^[0-9]+번\s*(?:문제입니다)?[\.\,\s]*/, '')
        .trim();

      // Options: strictly pure text and audio, NO option numbers ("1번.") and NO bell chimes!
      const cleanOptions = qData.options.map((opt) => {
        const pureText = (opt.text || '')
          .replace(/^[0-9]+번[\.\,\s]*/, '')
          .replace(/^[0-9]+[\.\)\s]+/, '')
          .trim();
        const optAudio = opt.permanentUrl || opt.audioUrl || '';
        return {
          text: pureText,
          audio: optAudio,
          image: '',
          video: ''
        };
      });

      const questionAudio = qData.singleAudioPermanentUrl || qData.questionPermanentUrl || qData.singleAudioUrl || qData.questionAudioUrl || '';

      // 1. Update localStorage questionBank
      let localBank = [];
      try {
        localBank = JSON.parse(localStorage.getItem('questionBank') || '[]');
      } catch (e) {}

      const existingIdx = localBank.findIndex(q => 
        Number(q.qIndex) === qNum && 
        (q.set?.trim().toUpperCase() === cleanSetName || (q.setId && q.setId === targetSet.id))
      );

      const existingItem = existingIdx >= 0 ? localBank[existingIdx] : null;

      const updatedPayload = {
        id: existingItem?.id || `q-${targetSet.id || cleanSetName}-${qNum}`,
        package: cleanPkgName,
        set: cleanSetName,
        setId: targetSet.id,
        examSetId: targetSet.id,
        qIndex: qNum,
        type: 'Listening',
        mainHeading: existingItem?.mainHeading || `[ ${qNum} ] 이야기를 듣고 질문에 알맞은 것을 고르십시오.`,
        questionHeading: String(qNum),
        description: qText,
        image: existingItem?.image || '',
        audio: questionAudio,
        options: cleanOptions,
        answer: existingItem?.answer ?? 0
      };

      if (existingIdx >= 0) {
        localBank[existingIdx] = { ...localBank[existingIdx], ...updatedPayload };
      } else {
        localBank.push(updatedPayload);
      }

      try {
        localStorage.setItem('questionBank', JSON.stringify(localBank));
      } catch (e) {}

      // 2. Sync to Server SQLite DB
      if (targetSet.id) {
        const isDbId = updatedPayload.id && !updatedPayload.id.startsWith('q-');
        const res = isDbId
          ? await fetch('/api/admin/questions', {
              method: 'PUT',
              headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
              body: JSON.stringify({
                id: updatedPayload.id,
                qIndex: qNum,
                type: 'Listening',
                mainHeading: updatedPayload.mainHeading,
                questionHeading: updatedPayload.questionHeading,
                description: updatedPayload.description,
                audio: updatedPayload.audio,
                options: updatedPayload.options,
                source: 'listening_studio'
              })
            })
          : await fetch('/api/admin/questions', {
              method: 'POST',
              headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
              body: JSON.stringify({
                examSetId: targetSet.id,
                qIndex: qNum,
                type: 'Listening',
                mainHeading: updatedPayload.mainHeading,
                questionHeading: updatedPayload.questionHeading,
                description: updatedPayload.description,
                audio: updatedPayload.audio,
                options: updatedPayload.options,
                answer: updatedPayload.answer,
                source: 'listening_studio'
              })
            });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Failed to update Q${qNum} (HTTP ${res.status})`);
        }
      }

      setSyncStatus(`✓ Q${qNum} Saved to ${cleanSetName}! (Text & Audio updated, bell/numbers untouched)`);
      setTimeout(() => setSyncStatus(''), 3000);
      return true;
    } catch (err) {
      console.error('Failed to sync question to target set:', err);
      setSyncStatus(`⚠️ ${err.message || 'Update failed'}`);
      return false;
    }
  };

  // Sync All 20 Questions (Q21 to Q40) at once (Manual click only)
  const handleSyncAllQuestions = async () => {
    if (!canSyncToUbtSets) {
      alert('Only Super Admin or an authorized institute can update UBT exam sets.');
      return;
    }
    if (!selectedSet) {
      alert('Please select an Exam Set first!');
      return;
    }
    setIsSyncing(true);
    setSyncStatus(`Updating all 20 listening questions in "${selectedSet.name}"...`);

    try {
      for (const q of questions) {
        const ok = await syncQuestionToTargetSet(q.qNum, q, selectedSet);
        if (!ok) {
          throw new Error(`Could not save Q${q.qNum} to ${selectedSet.name}`);
        }
      }
      setSyncStatus(`✓ Successfully updated Q21–Q40 in ${selectedSet.name}!`);
      setTimeout(() => setSyncStatus(''), 4000);
    } catch (err) {
      alert('Error updating set: ' + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  // Auto-save questions to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        // Strip binary File objects before saving JSON
        const sanitized = questions.map(q => ({
          ...q,
          questionAudioFile: null,
          singleAudioFile: null,
          options: q.options.map(opt => ({ ...opt, audioFile: null }))
        }));
        localStorage.setItem('eps_listening_studio_q21_q40', JSON.stringify(sanitized));
      } catch (e) {}
    }
  }, [questions]);

  // Initialize Default EPS Exam Bell URL on client mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          const ctx = new AudioContextClass();
          const buf = createEpsExamBellBuffer(ctx);
          const wavBlob = audioBufferToWav(buf);
          const url = URL.createObjectURL(wavBlob);
          setDefaultBellUrl(url);
          ctx.close().catch(() => {});
        }
      } catch (e) {
        console.error('Failed to create default bell audio:', e);
      }
    }
  }, []);

  // Play test bell chime
  const playBellPreview = () => {
    const url = customBellAudioUrl || defaultBellUrl;
    if (!url) return;
    const audio = new Audio(url);
    audio.play().catch(e => console.error('Bell play error:', e));
  };

  // Handle custom bell upload
  const handleCustomBellUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setCustomBellAudioUrl(url);
    setCustomBellFileName(file.name);
  };

  const handleResetToDefaultBell = () => {
    setCustomBellAudioUrl(null);
    setCustomBellFileName('');
  };

  // Helper to format question announcement text
  const getQuestionNumberUrl = (qNum) => {
    const text = qNumFormat === 'full' ? `${qNum}번 문제입니다.` : `${qNum}번.`;
    const voice = voiceGender === 'female' ? 'ko-KR-SunHiNeural' : 'ko-KR-InJoonNeural';
    return `/api/tts?text=${encodeURIComponent(text)}&lang=ko&gender=${voiceGender}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(speakingRate)}&pitch=+0Hz`;
  };

  // Helper to format separate option number announcement ("1번.", "2번.", etc.)
  const getOptionNumberUrl = (optId) => {
    const text = `${optId}번.`;
    const voice = voiceGender === 'female' ? 'ko-KR-SunHiNeural' : 'ko-KR-InJoonNeural';
    return `/api/tts?text=${encodeURIComponent(text)}&lang=ko&gender=${voiceGender}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(speakingRate)}&pitch=+0Hz`;
  };

  // Stop sequence preview
  const stopSequencePreview = () => {
    previewCancelRef.current = true;
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
    }
    setPreviewStage(null);
    setPlayingItemKey(null);
  };

  // Preview full sequence for active question
  const handlePreviewSingleSequence = async (qNum) => {
    if (previewStage) {
      stopSequencePreview();
      return;
    }

    const q = questions.find(item => item.qNum === qNum) || currentQuestion;
    previewCancelRef.current = false;

    const playAndWait = (url) => {
      return new Promise((resolve) => {
        if (previewCancelRef.current || !url) return resolve();
        const audio = previewAudioRef.current || new Audio();
        previewAudioRef.current = audio;
        audio.src = url;
        audio.onended = () => resolve();
        audio.onerror = () => resolve();
        audio.play().catch(() => resolve());
      });
    };

    const waitSeconds = (sec) => {
      return new Promise((resolve) => {
        let elapsed = 0;
        const interval = 100;
        const timer = setInterval(() => {
          if (previewCancelRef.current) {
            clearInterval(timer);
            return resolve();
          }
          elapsed += interval / 1000;
          if (elapsed >= sec) {
            clearInterval(timer);
            resolve();
          }
        }, interval);
      });
    };

    try {
      // 1. Bell
      if (includeBell && !previewCancelRef.current) {
        setPreviewStage('bell');
        const bellUrl = customBellAudioUrl || defaultBellUrl;
        await playAndWait(bellUrl);
        if (previewCancelRef.current) return;

        // 1.0s Gap after Bell
        if (bellGapSec > 0) {
          setPreviewStage('gap-bell');
          await waitSeconds(bellGapSec);
          if (previewCancelRef.current) return;
        }
      }

      // 2. Question Number
      if (includeQuestionNumber && !previewCancelRef.current) {
        setPreviewStage('qnum');
        const qNumUrl = getQuestionNumberUrl(q.qNum);
        await playAndWait(qNumUrl);
        if (previewCancelRef.current) return;

        // 1.0s Gap after Question Number
        if (qNumGapSec > 0) {
          setPreviewStage('gap-qnum');
          await waitSeconds(qNumGapSec);
          if (previewCancelRef.current) return;
        }
      }

      // 3. Question Prompt Audio (only if explicit question audio exists or NOT single audio)
      const hasSingleAudio = Boolean(q.isSingleWord || q.singleAudioText?.trim() || q.singleAudioUrl);
      if (!previewCancelRef.current && (q.questionAudioUrl || (!hasSingleAudio && q.questionText?.trim()))) {
        setPreviewStage('prompt');
        let promptUrl = q.questionAudioUrl;
        if (!promptUrl && q.questionText?.trim()) {
          const purePrompt = q.questionText
            .replace(/^\[\s*\d+\s*\]\s*/, '')
            .replace(/^[0-9]+번\s*(?:문제입니다)?[\.\,\s]*/, '')
            .trim();
          const voice = voiceGender === 'female' ? 'ko-KR-SunHiNeural' : 'ko-KR-InJoonNeural';
          promptUrl = `/api/tts?text=${encodeURIComponent(purePrompt || q.questionText.trim())}&lang=ko&gender=${voiceGender}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(speakingRate)}&pitch=+0Hz`;
        }
        if (promptUrl) {
          await playAndWait(promptUrl);
        }
        if (previewCancelRef.current) return;

        // Gap after Question Prompt (only if options follow)
        if (optionGapSec > 0 && !hasSingleAudio) {
          setPreviewStage('gap-prompt');
          await waitSeconds(optionGapSec);
          if (previewCancelRef.current) return;
        }
      }

      // 4. Play Single Audio Text if set (skips options 1-4 entirely)
      if (hasSingleAudio) {
        setPreviewStage('single-word');
        let singleUrl = q.singleAudioUrl;
        if (!singleUrl) {
          const wordToSpeak = (q.singleAudioText || q.options[0]?.text || '').replace(/^[0-9]+번[\.\,\s]*/, '').trim();
          if (wordToSpeak) {
            const voice = voiceGender === 'female' ? 'ko-KR-SunHiNeural' : 'ko-KR-InJoonNeural';
            singleUrl = `/api/tts?text=${encodeURIComponent(wordToSpeak)}&lang=ko&gender=${voiceGender}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(speakingRate)}&pitch=+0Hz`;
          }
        }
        if (singleUrl) {
          await playAndWait(singleUrl);
        }
      } else {
        // Standard flow: Options 1 to 4 with separate option numbers
        for (let i = 0; i < q.options.length; i++) {
          if (previewCancelRef.current) break;
          const opt = q.options[i];

          // 1. Separate Option Number announcement ("1번.", "2번." - separate audio!)
          if (includeOptionNumber && !previewCancelRef.current) {
            setPreviewStage(`optnum-${opt.id}`);
            const optNumUrl = getOptionNumberUrl(opt.id);
            await playAndWait(optNumUrl);
            if (previewCancelRef.current) break;
            await waitSeconds(0.6);
          }

          // 2. Pure Option Text Audio (NO option numbers / ilbeon in the option audio!)
          setPreviewStage(`opt-${opt.id}`);

          let optUrl = opt.audioUrl;
          if (!optUrl && opt.text?.trim()) {
            const pureText = opt.text.replace(/^[0-9]+번[\.\,\s]*/, '').replace(/^[0-9]+[\.\)\s]+/, '').trim();
            const voice = voiceGender === 'female' ? 'ko-KR-SunHiNeural' : 'ko-KR-InJoonNeural';
            optUrl = `/api/tts?text=${encodeURIComponent(pureText)}&lang=ko&gender=${voiceGender}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(speakingRate)}&pitch=+0Hz`;
          }
          if (optUrl) {
            await playAndWait(optUrl);
          }
          if (previewCancelRef.current) break;

          if (i < q.options.length - 1 && optionGapSec > 0) {
            setPreviewStage(`gap-opt-${opt.id}`);
            await waitSeconds(optionGapSec);
          }
        }
      }

      // 5. Gap before next question starts
      const qNextGap = q.nextGapSec !== undefined && q.nextGapSec !== null ? q.nextGapSec : questionGapSec;
      if (qNextGap > 0 && !previewCancelRef.current) {
        setPreviewStage('gap-next');
        await waitSeconds(qNextGap);
      }
    } catch (e) {
      console.error('Sequence preview failed:', e);
    } finally {
      setPreviewStage(null);
    }
  };

  // Handle Question Audio Upload
  const handleQuestionAudioUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const localUrl = URL.createObjectURL(file);
    let finalUrl = localUrl;

    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (res.ok) {
        const data = await res.json();
        if (data.url) finalUrl = data.url;
      }
    } catch (err) {
      console.warn('Audio upload notice:', err);
    }

    const audio = new Audio();
    audio.src = localUrl;
    audio.onloadedmetadata = () => {
      const dur = audio.duration || 0;
      const updates = {
        questionAudioUrl: finalUrl,
        questionPermanentUrl: finalUrl,
        questionAudioFile: file,
        questionDuration: Math.round(dur * 10) / 10
      };
      updateCurrentQuestion(updates, true);
    };
  };

  // Handle Option Audio Upload
  const handleOptionAudioUpload = async (optId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const localUrl = URL.createObjectURL(file);
    let finalUrl = localUrl;

    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (res.ok) {
        const data = await res.json();
        if (data.url) finalUrl = data.url;
      }
    } catch (err) {
      console.warn('Option audio upload notice:', err);
    }

    const audio = new Audio();
    audio.src = localUrl;
    audio.onloadedmetadata = () => {
      const dur = audio.duration || 0;
      updateOption(optId, {
        audioUrl: finalUrl,
        permanentUrl: finalUrl,
        audioFile: file,
        duration: Math.round(dur * 10) / 10
      }, true);
    };
  };

  // Generate Audio for Question Prompt using TTS
  const handleGenerateQuestionAudio = async () => {
    if (!currentQuestion.questionText?.trim()) {
      alert('Please enter Korean text for Question ' + activeQNum);
      return;
    }

    setGeneratingKey('q');
    try {
      const voice = voiceGender === 'female' ? 'ko-KR-SunHiNeural' : 'ko-KR-InJoonNeural';
      // Strictly separate Question Number: synthesize speech ONLY for pure prompt content!
      const purePrompt = currentQuestion.questionText
        .replace(/^\[\s*\d+\s*\]\s*/, '')
        .replace(/^[0-9]+번\s*(?:문제입니다)?[\.\,\s]*/, '')
        .trim();
      const ttsUrl = `/api/tts?text=${encodeURIComponent(purePrompt || currentQuestion.questionText.trim())}&lang=ko&gender=${voiceGender}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(speakingRate)}&pitch=+0Hz`;

      const res = await fetch(ttsUrl);
      if (!res.ok) throw new Error('Speech synthesis failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      const audio = new Audio();
      audio.src = url;
      audio.onloadedmetadata = () => {
        const updates = {
          questionAudioUrl: url,
          questionPermanentUrl: ttsUrl,
          questionAudioFile: new File([blob], `Q${activeQNum}_prompt.mp3`, { type: 'audio/mp3' }),
          questionDuration: Math.round(audio.duration * 10) / 10
        };
        updateCurrentQuestion(updates, true);
        setGeneratingKey(null);
      };
    } catch (err) {
      console.error(err);
      alert('Failed to generate speech: ' + err.message);
      setGeneratingKey(null);
    }
  };

  // Generate Audio for an Option (PURE option text ONLY — strictly no option numbers / ilbeon / ibeon in the audio)
  const handleGenerateOptionAudio = async (optId, text) => {
    if (!text?.trim()) {
      alert(`Please enter text for Option ${optId}`);
      return;
    }

    setGeneratingKey(`opt-${optId}`);
    try {
      // Pure text ONLY — no "1번.", "2번.", "ilbeon", "ibeon" inside the option audio!
      const pureText = text.replace(/^[0-9]+번[\.\,\s]*/, '').replace(/^[0-9]+[\.\)\s]+/, '').trim();

      const voice = voiceGender === 'female' ? 'ko-KR-SunHiNeural' : 'ko-KR-InJoonNeural';
      const ttsUrl = `/api/tts?text=${encodeURIComponent(pureText)}&lang=ko&gender=${voiceGender}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(speakingRate)}&pitch=+0Hz`;

      const res = await fetch(ttsUrl);
      if (!res.ok) throw new Error('Option speech synthesis failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      const audio = new Audio();
      audio.src = url;
      audio.onloadedmetadata = () => {
        updateOption(optId, {
          text: pureText,
          audioUrl: url,
          permanentUrl: ttsUrl,
          audioFile: new File([blob], `Q${activeQNum}_opt${optId}.mp3`, { type: 'audio/mp3' }),
          duration: Math.round(audio.duration * 10) / 10
        }, true);
        setGeneratingKey(null);
      };
    } catch (err) {
      console.error(err);
      alert('Failed to generate option speech: ' + err.message);
      setGeneratingKey(null);
    }
  };

  // Generate All 4 Options in 1 Click
  const handleGenerateAllOptions = async () => {
    for (const opt of currentQuestion.options) {
      await handleGenerateOptionAudio(opt.id, opt.text);
    }
  };

  // Generate Audio for Single Audio Text (skips options 1-4 audio)
  const handleGenerateSingleCustomAudio = async () => {
    if (!currentQuestion.singleAudioText?.trim()) {
      alert('Please enter Korean text to generate single audio.');
      return;
    }

    setGeneratingKey('single-custom');
    try {
      const voice = voiceGender === 'female' ? 'ko-KR-SunHiNeural' : 'ko-KR-InJoonNeural';
      const cleanText = currentQuestion.singleAudioText.trim();
      const ttsUrl = `/api/tts?text=${encodeURIComponent(cleanText)}&lang=ko&gender=${voiceGender}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(speakingRate)}&pitch=+0Hz`;

      const res = await fetch(ttsUrl);
      if (!res.ok) throw new Error('Speech synthesis failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      const audio = new Audio();
      audio.src = url;
      audio.onloadedmetadata = () => {
        const dur = Math.round(audio.duration * 10) / 10;
        let updatedQuestionObj = null;

        setQuestions(prev => {
          const next = prev.map(q => {
            if (q.qNum !== activeQNum) return q;
            const updated = {
              ...q,
              singleAudioUrl: url,
              singleAudioPermanentUrl: ttsUrl,
              singleAudioFile: new File([blob], `Q${activeQNum}_single.mp3`, { type: 'audio/mp3' }),
              singleAudioDuration: dur,
              // Also set on Question Prompt
              questionAudioUrl: url,
              questionPermanentUrl: ttsUrl,
              questionAudioFile: new File([blob], `Q${activeQNum}_prompt.mp3`, { type: 'audio/mp3' }),
              questionDuration: dur,
              questionText: cleanText,
              // Also set on options
              options: q.options.map(opt => ({
                ...opt,
                audioUrl: url,
                permanentUrl: ttsUrl,
                duration: dur
              }))
            };
            updatedQuestionObj = updated;
            return updated;
          });
          return next;
        });

        if (updatedQuestionObj && isAutoSyncRef.current && selectedSetRef.current) {
          syncQuestionToTargetSet(activeQNum, updatedQuestionObj, selectedSetRef.current);
        }

        setGeneratingKey(null);
      };
    } catch (err) {
      console.error(err);
      alert('Failed to generate speech: ' + err.message);
      setGeneratingKey(null);
    }
  };

  // Synchronized Multi-Model Dialogue Generator for Question (Model 1 & Model 2)
  const handleGenerateDialogueAudio = async () => {
    const lines = Array.isArray(currentQuestion.dialogueLines)
      ? currentQuestion.dialogueLines.filter(l => l && l.text && l.text.trim())
      : [];
    if (lines.length === 0) {
      alert('Please add at least one dialogue line.');
      return;
    }

    setGeneratingKey('dialogue-sync');
    try {
      const res = await fetch('/api/elevenlabs/dialogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turns: lines.map((l) => {
            const profId = l.voiceProfileId || (l.speaker === 'male' ? 'ko-male-2' : 'ko-female-1');
            const isMale = profId.includes('male') && !profId.includes('female');
            return {
              speaker: isMale ? '남자' : '여자',
              gender: isMale ? 'male' : 'female',
              voiceProfileId: profId,
              emotion: l.emotion || 'auto',
              text: l.text.trim(),
              lang: 'ko'
            };
          }),
          style: 'natural_conversation'
        })
      });
      if (!res.ok) throw new Error('Dialogue synthesis failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const combinedText = lines.map(l => `${l.speaker === 'male' ? '남' : '여'}: ${l.text.trim()}`).join('\n');

      const audio = new Audio();
      audio.src = url;
      audio.onloadedmetadata = () => {
        const dur = Math.round(audio.duration * 10) / 10;
        let updatedQuestionObj = null;

        setQuestions(prev => prev.map(q => {
          if (q.qNum !== activeQNum) return q;
          const updated = {
            ...q,
            singleAudioUrl: url,
            singleAudioFile: new File([blob], `Q${activeQNum}_dialogue.mp3`, { type: 'audio/mp3' }),
            singleAudioDuration: dur,
            questionAudioUrl: url,
            questionAudioFile: new File([blob], `Q${activeQNum}_dialogue.mp3`, { type: 'audio/mp3' }),
            questionDuration: dur,
            questionText: combinedText
          };
          updatedQuestionObj = updated;
          return updated;
        }));

        if (updatedQuestionObj && isAutoSyncRef.current && selectedSetRef.current) {
          syncQuestionToTargetSet(activeQNum, updatedQuestionObj, selectedSetRef.current);
        }
        setGeneratingKey(null);
      };
    } catch (err) {
      console.error(err);
      alert('Failed to generate dialogue audio: ' + err.message);
      setGeneratingKey(null);
    }
  };

  // Upload custom file for Single Audio Text (also applies to question & options)
  const handleSingleCustomAudioUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const localUrl = URL.createObjectURL(file);
    let finalUrl = localUrl;

    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (res.ok) {
        const data = await res.json();
        if (data.url) finalUrl = data.url;
      }
    } catch (err) {
      console.warn('Single audio upload notice:', err);
    }

    const audio = new Audio();
    audio.src = localUrl;
    audio.onloadedmetadata = () => {
      const dur = Math.round(audio.duration * 10) / 10;
      let updatedQuestionObj = null;

      setQuestions(prev => {
        const next = prev.map(q => {
          if (q.qNum !== activeQNum) return q;
          const updated = {
            ...q,
            singleAudioUrl: finalUrl,
            singleAudioPermanentUrl: finalUrl,
            singleAudioFile: file,
            singleAudioDuration: dur,
            questionAudioUrl: finalUrl,
            questionPermanentUrl: finalUrl,
            questionAudioFile: file,
            questionDuration: dur,
            options: q.options.map(opt => ({
              ...opt,
              audioUrl: finalUrl,
              permanentUrl: finalUrl,
              duration: dur
            }))
          };
          updatedQuestionObj = updated;
          return updated;
        });
        return next;
      });

      if (updatedQuestionObj && isAutoSyncRef.current && selectedSetRef.current) {
        syncQuestionToTargetSet(activeQNum, updatedQuestionObj, selectedSetRef.current);
      }
    };
  };

  // Update current question
  const updateCurrentQuestion = (updates, autoSync = false) => {
    let targetUpdated = null;
    setQuestions(prev => {
      const next = prev.map(q => {
        if (q.qNum !== activeQNum) return q;
        const up = { ...q, ...updates };
        targetUpdated = up;
        return up;
      });
      return next;
    });

    if (autoSync && isAutoSyncRef.current && selectedSetRef.current && targetUpdated) {
      syncQuestionToTargetSet(activeQNum, targetUpdated, selectedSetRef.current);
    }
  };

  // Update a specific option inside current question
  const updateOption = (optId, updates, autoSync = false) => {
    let targetUpdated = null;
    setQuestions(prev => {
      const next = prev.map(q => {
        if (q.qNum !== activeQNum) return q;
        const up = {
          ...q,
          options: q.options.map(opt => opt.id === optId ? { ...opt, ...updates } : opt)
        };
        targetUpdated = up;
        return up;
      });
      return next;
    });

    if (autoSync && isAutoSyncRef.current && selectedSetRef.current && targetUpdated) {
      syncQuestionToTargetSet(activeQNum, targetUpdated, selectedSetRef.current);
    }
  };

  // Play Preview of a single sound
  const handlePlayPreview = (key, url) => {
    if (!url) return;

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }

    if (playingItemKey === key) {
      setPlayingItemKey(null);
      return;
    }

    const audio = new Audio(url);
    previewAudioRef.current = audio;
    setPlayingItemKey(key);
    audio.play();
    audio.onended = () => setPlayingItemKey(null);
    audio.onerror = () => setPlayingItemKey(null);
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // MASTER SYNCHRONIZATION ENGINE (WEB AUDIO API: OFFLINE AUDIO CONTEXT)
  // Concatenates all questions Q21..Q40 with:
  // - Question Audio
  // - 3 seconds pause (configurable optionGapSec)
  // - Option 1 Audio -> 3s pause -> Option 2 Audio -> 3s pause -> Option 3 -> 3s -> Option 4
  // - 7 seconds pause (configurable questionGapSec)
  // - Next Question...
  // Produces 15-20 minutes complete master listening exam track!
  // ─────────────────────────────────────────────────────────────────────────────
  const handleSynchronizeFullListening = async () => {
    setIsSynthesizing(true);
    setSynthProgress(5);
    setSynthStatusText('Initializing Web Audio Engine...');

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        throw new Error('Web Audio API is not supported in this browser.');
      }
      const decodeCtx = new AudioContextClass();

      // Step 1: Collect and decode all audio segments for Q21 to Q40
      const segmentsToStitch = []; // Array of AudioBuffers or silence durations
      const totalQuestionsCount = questions.length;

      for (let i = 0; i < totalQuestionsCount; i++) {
        const q = questions[i];
        const progressPct = 5 + Math.round((i / totalQuestionsCount) * 65);
        setSynthProgress(progressPct);
        setSynthStatusText(`Processing Question ${q.qNum} of 40...`);

        // 1. Bell Chime Before Question (if enabled)
        if (includeBell) {
          let bellBuffer = null;
          if (customBellAudioUrl) {
            bellBuffer = await fetchAndDecodeAudio(decodeCtx, customBellAudioUrl);
          }
          if (!bellBuffer) {
            bellBuffer = createEpsExamBellBuffer(decodeCtx);
          }
          if (bellBuffer) {
            segmentsToStitch.push({ type: 'audio', buffer: bellBuffer, label: `Q${q.qNum} Bell Chime` });
          }

          // 1.0s Gap after Bell (as requested: "KEEP GAP 1. SECOND")
          if (bellGapSec > 0) {
            segmentsToStitch.push({ type: 'silence', durationSec: bellGapSec, label: `Q${q.qNum} Post-Bell Gap (${bellGapSec}s)` });
          }
        }

        // 2. Question Number Announcement (if enabled, e.g. "21번")
        if (includeQuestionNumber) {
          const qNumTtsUrl = getQuestionNumberUrl(q.qNum);
          const qNumBuffer = await fetchAndDecodeAudio(decodeCtx, qNumTtsUrl);
          if (qNumBuffer) {
            segmentsToStitch.push({ type: 'audio', buffer: qNumBuffer, label: `Q${q.qNum} Number Announcement` });
          }

          // 1.0s Gap after Question Number (as requested: "AFTER QUESTION NUMBER ALSO KEEP 1 SECOND GAP")
          if (qNumGapSec > 0) {
            segmentsToStitch.push({ type: 'silence', durationSec: qNumGapSec, label: `Q${q.qNum} Post-Number Gap (${qNumGapSec}s)` });
          }
        }

        const hasSingleAudio = Boolean(q.isSingleWord || q.singleAudioText?.trim() || q.singleAudioUrl);

        // 3. Question Audio Prompt Buffer (only if explicit uploaded audio exists or NOT single audio)
        let qBuffer = null;
        if (q.questionAudioUrl) {
          qBuffer = await fetchAndDecodeAudio(decodeCtx, q.questionAudioUrl);
        } else if (!hasSingleAudio && q.questionText?.trim()) {
          // Auto synthesize question prompt (pure content without question number)
          const purePrompt = q.questionText
            .replace(/^\[\s*\d+\s*\]\s*/, '')
            .replace(/^[0-9]+번\s*(?:문제입니다)?[\.\,\s]*/, '')
            .trim();
          const voice = voiceGender === 'female' ? 'ko-KR-SunHiNeural' : 'ko-KR-InJoonNeural';
          const ttsUrl = `/api/tts?text=${encodeURIComponent(purePrompt || q.questionText.trim())}&lang=ko&gender=${voiceGender}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(speakingRate)}&pitch=+0Hz`;
          qBuffer = await fetchAndDecodeAudio(decodeCtx, ttsUrl);
        }

        if (qBuffer) {
          segmentsToStitch.push({ type: 'audio', buffer: qBuffer, label: `Q${q.qNum} Prompt` });
        }

        if (hasSingleAudio) {
          // Stitch single word audio and SKIP options 1-4!
          let singleBuffer = null;
          if (q.singleAudioUrl) {
            singleBuffer = await fetchAndDecodeAudio(decodeCtx, q.singleAudioUrl);
          } else {
            const wordToSpeak = (q.singleAudioText || q.options[0]?.text || '').replace(/^[0-9]+번[\.\,\s]*/, '').trim();
            if (wordToSpeak) {
              const voice = voiceGender === 'female' ? 'ko-KR-SunHiNeural' : 'ko-KR-InJoonNeural';
              const ttsUrl = `/api/tts?text=${encodeURIComponent(wordToSpeak)}&lang=ko&gender=${voiceGender}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(speakingRate)}&pitch=+0Hz`;
              singleBuffer = await fetchAndDecodeAudio(decodeCtx, ttsUrl);
            }
          }

          if (singleBuffer) {
            segmentsToStitch.push({ type: 'audio', buffer: singleBuffer, label: `Q${q.qNum} Single Word Audio` });
          }
        } else {
          // 4. Insert 3-second gap after question
          segmentsToStitch.push({ type: 'silence', durationSec: optionGapSec, label: `Q${q.qNum} 3s Gap` });

          // 3. Process 4 Options with separate option number announcement & pure option audio
          for (let optIdx = 0; optIdx < q.options.length; optIdx++) {
            const opt = q.options[optIdx];

            // 1. Separate Option Number announcement ("1번.", "2번.") in master track
            if (includeOptionNumber) {
              const optNumTtsUrl = getOptionNumberUrl(opt.id);
              const optNumBuffer = await fetchAndDecodeAudio(decodeCtx, optNumTtsUrl);
              if (optNumBuffer) {
                segmentsToStitch.push({ type: 'audio', buffer: optNumBuffer, label: `Q${q.qNum} Opt ${opt.id} Number` });
                segmentsToStitch.push({ type: 'silence', durationSec: 0.6, label: `Opt Number Gap` });
              }
            }

            // 2. Pure Option Audio (NO option numbers baked into option audio!)
            let optBuffer = null;

            if (opt.audioUrl) {
              optBuffer = await fetchAndDecodeAudio(decodeCtx, opt.audioUrl);
            } else if (opt.text?.trim()) {
              const pureText = opt.text.replace(/^[0-9]+번[\.\,\s]*/, '').replace(/^[0-9]+[\.\)\s]+/, '').trim();
              const voice = voiceGender === 'female' ? 'ko-KR-SunHiNeural' : 'ko-KR-InJoonNeural';
              const ttsUrl = `/api/tts?text=${encodeURIComponent(pureText)}&lang=ko&gender=${voiceGender}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(speakingRate)}&pitch=+0Hz`;
              optBuffer = await fetchAndDecodeAudio(decodeCtx, ttsUrl);
            }

            if (optBuffer) {
              segmentsToStitch.push({ type: 'audio', buffer: optBuffer, label: `Q${q.qNum} Opt ${opt.id}` });
            }

            // Insert 3s gap after option (except if last option, where question gap applies)
            if (optIdx < q.options.length - 1) {
              segmentsToStitch.push({ type: 'silence', durationSec: optionGapSec, label: `Option Gap 3s` });
            }
          }
        }

        // 4. Insert gap between questions (using each question's individual nextGapSec)
        const qNextGap = q.nextGapSec !== undefined && q.nextGapSec !== null ? q.nextGapSec : questionGapSec;
        if (i < totalQuestionsCount - 1 && qNextGap > 0) {
          segmentsToStitch.push({ type: 'silence', durationSec: qNextGap, label: `Q${q.qNum} Next Gap (${qNextGap}s)` });
        }
      }

      setSynthProgress(75);
      setSynthStatusText('Calculating total exam duration and channel structure...');

      // Calculate total sample length
      const targetSampleRate = 44100;
      let totalSamples = 0;

      for (const seg of segmentsToStitch) {
        if (seg.type === 'audio' && seg.buffer) {
          totalSamples += Math.round(seg.buffer.duration * targetSampleRate);
        } else if (seg.type === 'silence') {
          totalSamples += Math.round(seg.durationSec * targetSampleRate);
        }
      }

      if (totalSamples === 0) {
        throw new Error('No audio content found to synchronize. Please upload or generate audio for at least one question.');
      }

      setSynthProgress(85);
      setSynthStatusText(`Stitching ${Math.round(totalSamples / targetSampleRate)} seconds of master listening track...`);

      // Step 2: Render with OfflineAudioContext
      const offlineCtx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(
        2, // Stereo 2-channels
        totalSamples,
        targetSampleRate
      );

      let currentPlaybackTime = 0;

      for (const seg of segmentsToStitch) {
        if (seg.type === 'audio' && seg.buffer) {
          const sourceNode = offlineCtx.createBufferSource();
          sourceNode.buffer = seg.buffer;
          sourceNode.connect(offlineCtx.destination);
          sourceNode.start(currentPlaybackTime);
          currentPlaybackTime += seg.buffer.duration;
        } else if (seg.type === 'silence') {
          currentPlaybackTime += seg.durationSec;
        }
      }

      setSynthProgress(92);
      setSynthStatusText('Rendering final audio waveform...');

      const renderedBuffer = await offlineCtx.startRendering();

      setSynthProgress(97);
      setSynthStatusText('Encoding master WAV listening file...');

      const wavBlob = audioBufferToWav(renderedBuffer);
      const masterUrl = URL.createObjectURL(wavBlob);

      setMasterAudioUrl(masterUrl);
      setMasterDuration(Math.round(renderedBuffer.duration));
      setSynthProgress(100);
      setSynthStatusText('Synchronized listening track complete!');

      if (decodeCtx.state !== 'closed') {
        decodeCtx.close().catch(() => {});
      }
    } catch (err) {
      console.error('Synchronization error:', err);
      alert('Synchronization Error: ' + err.message);
    } finally {
      setIsSynthesizing(false);
    }
  };

  // Helper to fetch and decode audio
  async function fetchAndDecodeAudio(ctx, url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arrayBuffer = await res.arrayBuffer();
      return await ctx.decodeAudioData(arrayBuffer);
    } catch (e) {
      console.warn('Audio decoding fallback error:', e);
      return null;
    }
  }

  // Master Audio Playback Controls
  const toggleMasterPlay = () => {
    if (!masterAudioRef.current) return;
    if (isMasterPlaying) {
      masterAudioRef.current.pause();
      setIsMasterPlaying(false);
    } else {
      masterAudioRef.current.play();
      setIsMasterPlaying(true);
    }
  };

  const handleMasterTimeUpdate = () => {
    if (masterAudioRef.current) {
      setMasterCurrentTime(masterAudioRef.current.currentTime);
    }
  };

  const handleMasterSeek = (e) => {
    const time = parseFloat(e.target.value);
    setMasterCurrentTime(time);
    if (masterAudioRef.current) {
      masterAudioRef.current.currentTime = time;
    }
  };

  const formatTime = (sec) => {
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1.5px solid #e2e8f0', padding: '20px', boxShadow: '0 4px 16px rgba(15,23,42,0.06)' }}>
      {/* Title & Action */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', borderBottom: '1.5px solid #e2e8f0', paddingBottom: '16px', marginBottom: '18px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#1e3a8a' }}>
            EPS-TOPIK Korean Listening Synchronizer (Q21 – Q40)
          </h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: '#64748b' }}>
            Configure Questions 21 to 40, set timing intervals, and export master listening track.
          </p>
        </div>

        {/* Global Action: Synchronize All 20 Questions */}
        <button
          type="button"
          onClick={handleSynchronizeFullListening}
          disabled={isSynthesizing}
          style={{
            background: isSynthesizing
              ? '#94a3b8'
              : 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
            color: '#ffffff',
            border: 'none',
            borderRadius: '9px',
            padding: '11px 22px',
            fontWeight: '700',
            fontSize: '13px',
            cursor: isSynthesizing ? 'wait' : 'pointer',
            boxShadow: '0 3px 10px rgba(22, 163, 74, 0.3)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          {isSynthesizing ? (
            <span>Synchronizing (Q21–Q40)... {synthProgress}%</span>
          ) : (
            <span>Merge &amp; Generate Audio Track (Q21–Q40)</span>
          )}
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────────────────────
          TARGET EXAM SET PANEL (STRICTLY MANUAL SAVE ONLY — SUPER ADMIN OR AUTHORIZED INSTITUTE)
      ───────────────────────────────────────────────────────────────────────────── */}
      {canSyncToUbtSets ? (
        <div style={{
          backgroundColor: '#f0f9ff',
          border: '1.5px solid #38bdf8',
          borderRadius: '12px',
          padding: '16px 18px',
          marginBottom: '20px',
          boxShadow: '0 3px 12px rgba(56, 189, 248, 0.12)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '22px' }}>🎯</span>
              <div>
                <div style={{ fontSize: '15px', fontWeight: '800', color: '#0369a1', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span>Target Exam Set (Manual Update Q21–Q40)</span>
                  {selectedSet && (
                    <span style={{ backgroundColor: '#0284c7', color: '#ffffff', fontSize: '11px', padding: '2px 8px', borderRadius: '10px', fontWeight: '800' }}>
                      Active: {selectedSet.name}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                  Auto-update बन्द छ — सेट छानेर तलको Save बटन थिच्दा मात्र त्यस सेटमा listening text र audio अपडेट हुनेछ।
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {selectedSet && (
                <button
                  type="button"
                  onClick={handleSyncAllQuestions}
                  disabled={isSyncing}
                  style={{
                    backgroundColor: '#0284c7',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '7px 16px',
                    fontWeight: '700',
                    fontSize: '12px',
                    cursor: isSyncing ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 8px rgba(2, 132, 199, 0.3)'
                  }}
                >
                  <span>💾 Save All Q21–Q40 to {selectedSet.name}</span>
                </button>
              )}
            </div>
          </div>

          {/* Set Selector Dropdown */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ flex: '1 1 320px' }}>
              <select
                value={selectedSetId}
                onChange={(e) => handleSelectSet(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1.5px solid #0284c7',
                  fontSize: '13px',
                  fontWeight: '700',
                  color: '#0f172a',
                  backgroundColor: '#ffffff',
                  cursor: 'pointer'
                }}
              >
                <option value="">-- Choose UBT or Chapterwise Exam Set (Manual Update Only) --</option>
                
                {ubtSetsList.length > 0 && (
                  <optgroup label="📂 UBT Exam Sets (Full 40 Qs)">
                    {ubtSetsList.map(s => (
                      <option key={s.id || s.name} value={s.id || s.name}>
                        {s.name} ({s.packageName || 'Full Set UBT'})
                      </option>
                    ))}
                  </optgroup>
                )}

                {chapterSetsList.length > 0 && (
                  <optgroup label="📖 Chapterwise Exam Sets">
                    {chapterSetsList.map(s => (
                      <option key={s.id || s.name} value={s.id || s.name}>
                        {s.name} ({s.packageName || '30 Set Chapter UBT'})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            {selectedSet && (
              <button
                type="button"
                onClick={() => handleSelectSet(selectedSetId)}
                disabled={isSyncing}
                style={{
                  backgroundColor: '#ffffff',
                  border: '1.5px solid #38bdf8',
                  color: '#0369a1',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: isSyncing ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span>🔄 Reload from {selectedSet.name}</span>
              </button>
            )}
          </div>

          {syncStatus && (
            <div style={{
              marginTop: '10px',
              padding: '7px 12px',
              borderRadius: '6px',
              fontSize: '12px',
              fontWeight: '700',
              backgroundColor: syncStatus.startsWith('✓') ? '#f0fdf4' : syncStatus.startsWith('⚠️') ? '#fef2f2' : '#eff6ff',
              color: syncStatus.startsWith('✓') ? '#15803d' : syncStatus.startsWith('⚠️') ? '#b91c1c' : '#1e40af',
              border: syncStatus.startsWith('✓') ? '1px solid #bbf7d0' : syncStatus.startsWith('⚠️') ? '1px solid #fecaca' : '1px solid #bfdbfe',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <span>{syncStatus}</span>
            </div>
          )}
        </div>
      ) : null}

      {/* Synthesis Progress Bar */}
      {isSynthesizing && (
        <div style={{ marginBottom: '20px', backgroundColor: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '10px', padding: '14px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '12.5px', fontWeight: '700', color: '#166534' }}>
            <span>{synthStatusText}</span>
            <span>{synthProgress}%</span>
          </div>
          <div style={{ width: '100%', height: '8px', backgroundColor: '#dcfce7', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ width: `${synthProgress}%`, height: '100%', backgroundColor: '#16a34a', transition: 'width 0.2s ease' }} />
          </div>
        </div>
      )}

      {/* MASTER AUDIO PLAYER & EXPORT BAR */}
      {masterAudioUrl && (
        <div style={{
          backgroundColor: '#0f172a',
          color: '#ffffff',
          borderRadius: '12px',
          padding: '16px 20px',
          marginBottom: '22px',
          boxShadow: '0 6px 20px rgba(15, 23, 42, 0.2)',
          border: '1.5px solid #334155'
        }}>
          <audio
            ref={masterAudioRef}
            src={masterAudioUrl}
            onTimeUpdate={handleMasterTimeUpdate}
            onEnded={() => setIsMasterPlaying(false)}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button
                type="button"
                onClick={toggleMasterPlay}
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  backgroundColor: '#22c55e',
                  color: '#ffffff',
                  border: 'none',
                  fontSize: '16px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 3px 10px rgba(34, 197, 94, 0.35)'
                }}
              >
                {isMasterPlaying ? '⏸' : '▶'}
              </button>
              <div>
                <div style={{ fontWeight: '800', fontSize: '14.5px', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>Master Listening Track (Q21 – Q40)</span>
                  <span style={{ backgroundColor: '#15803d', color: '#ffffff', fontSize: '10.5px', padding: '2px 8px', borderRadius: '10px', fontWeight: '700' }}>20 Questions Merged</span>
                </div>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                  Duration: {formatTime(masterDuration)} ({Math.round(masterDuration / 60)} min) · 44.1kHz Stereo WAV
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <a
                href={masterAudioUrl}
                download="EPS_TOPIK_Listening_Q21-Q40_Merged_Master.wav"
                style={{
                  background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                  color: '#ffffff',
                  padding: '9px 18px',
                  borderRadius: '8px',
                  fontWeight: '700',
                  fontSize: '12.5px',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 3px 10px rgba(37, 99, 235, 0.35)'
                }}
              >
                Download Audio (.wav)
              </a>
            </div>
          </div>

          {/* Master Timeline Scrub Bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '12px', color: '#cbd5e1', fontFamily: 'monospace', minWidth: '45px' }}>
              {formatTime(masterCurrentTime)}
            </span>
            <input
              type="range"
              min="0"
              max={masterDuration || 1}
              step="0.5"
              value={masterCurrentTime}
              onChange={handleMasterSeek}
              style={{ flex: 1, cursor: 'pointer', accentColor: '#22c55e' }}
            />
            <span style={{ fontSize: '12px', color: '#cbd5e1', fontFamily: 'monospace', minWidth: '45px' }}>
              {formatTime(masterDuration)}
            </span>
          </div>
        </div>
      )}

      {/* Global Timing Configuration */}
      <div style={{
        backgroundColor: '#f8fafc',
        borderRadius: '10px',
        border: '1px solid #cbd5e1',
        padding: '14px 18px',
        marginBottom: '20px'
      }}>
        <div style={{ marginBottom: '10px' }}>
          <span style={{ fontSize: '13px', fontWeight: '800', color: '#1e3a8a' }}>
            Exam Timing &amp; Sequence Settings
          </span>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '12px',
          alignItems: 'start'
        }}>
          {/* 1. BELL CHIME */}
          <div style={{ backgroundColor: '#ffffff', borderRadius: '7px', padding: '10px 12px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: '800', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={includeBell}
                  onChange={(e) => setIncludeBell(e.target.checked)}
                  style={{ accentColor: '#1e3a8a' }}
                />
                <span>Exam Bell Chime</span>
              </label>
              <button
                type="button"
                onClick={playBellPreview}
                style={{
                  backgroundColor: '#f1f5f9',
                  color: '#1e293b',
                  border: '1px solid #cbd5e1',
                  borderRadius: '5px',
                  padding: '3px 8px',
                  fontSize: '11px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                Test Bell
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
              <label style={{ fontSize: '11.5px', color: '#475569', fontWeight: '600' }}>Gap after Bell:</label>
              <input
                type="number"
                min="0.5"
                max="3"
                step="0.5"
                value={bellGapSec}
                onChange={(e) => setBellGapSec(parseFloat(e.target.value) || 1.0)}
                style={{ width: '54px', padding: '3px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: '700', fontSize: '12px' }}
              />
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>sec</span>
            </div>

            <div style={{ fontSize: '11px', color: '#64748b' }}>
              {customBellFileName ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ color: '#0284c7', fontWeight: '600' }}>{customBellFileName.slice(0, 16)}</span>
                  <button type="button" onClick={handleResetToDefaultBell} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '11px' }}>Reset</button>
                </div>
              ) : (
                <label style={{ color: '#2563eb', cursor: 'pointer', textDecoration: 'underline' }}>
                  <span>Upload custom bell sound</span>
                  <input type="file" accept="audio/*" onChange={handleCustomBellUpload} style={{ display: 'none' }} />
                </label>
              )}
            </div>
          </div>

          {/* 2. QUESTION NUMBER */}
          <div style={{ backgroundColor: '#ffffff', borderRadius: '7px', padding: '10px 12px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: '800', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={includeQuestionNumber}
                  onChange={(e) => setIncludeQuestionNumber(e.target.checked)}
                  style={{ accentColor: '#1e3a8a' }}
                />
                <span>Number Voice (21번)</span>
              </label>
              <select
                value={qNumFormat}
                onChange={(e) => setQNumFormat(e.target.value)}
                style={{ fontSize: '11px', padding: '2px 4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: '600' }}
              >
                <option value="short">21번.</option>
                <option value="full">21번 문제입니다.</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label style={{ fontSize: '11.5px', color: '#475569', fontWeight: '600' }}>Gap after Number:</label>
              <input
                type="number"
                min="0.5"
                max="3"
                step="0.5"
                value={qNumGapSec}
                onChange={(e) => setQNumGapSec(parseFloat(e.target.value) || 1.0)}
                style={{ width: '54px', padding: '3px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: '700', fontSize: '12px' }}
              />
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>sec</span>
            </div>
          </div>

          {/* 3. OPTION NUMBER VOICE SEPARATION */}
          <div style={{ backgroundColor: '#ffffff', borderRadius: '7px', padding: '10px 12px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: '800', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={includeOptionNumber}
                  onChange={(e) => setIncludeOptionNumber(e.target.checked)}
                  style={{ accentColor: '#1e3a8a' }}
                />
                <span>Option Voice (1번, 2번...)</span>
              </label>
            </div>
            <div style={{ fontSize: '11px', color: '#64748b' }}>
              Separate in master track. UBT options receive pure text audio only.
            </div>
          </div>

          {/* 4. OPTION GAP */}
          <div style={{ backgroundColor: '#ffffff', borderRadius: '7px', padding: '10px 12px', border: '1px solid #e2e8f0' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#1e3a8a', marginBottom: '6px' }}>
              Option Gap
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <input
                type="number"
                min="1"
                max="6"
                step="0.5"
                value={optionGapSec}
                onChange={(e) => setOptionGapSec(parseFloat(e.target.value) || 3.0)}
                style={{ width: '54px', padding: '3px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: '700', fontSize: '12px' }}
              />
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>seconds</span>
            </div>
            <div style={{ fontSize: '11px', color: '#64748b' }}>Between prompt and options</div>
          </div>

          {/* 4. INTER-QUESTION GAP */}
          <div style={{ backgroundColor: '#ffffff', borderRadius: '7px', padding: '10px 12px', border: '1px solid #e2e8f0' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#1e3a8a', marginBottom: '6px' }}>
              Inter-Question Gap
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <input
                type="number"
                min="4"
                max="10"
                step="0.5"
                value={questionGapSec}
                onChange={(e) => setQuestionGapSec(parseFloat(e.target.value) || 7.0)}
                style={{ width: '54px', padding: '3px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: '700', fontSize: '12px' }}
              />
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>seconds</span>
            </div>
            <div style={{ fontSize: '11px', color: '#64748b' }}>Between questions (6–8s)</div>
          </div>

          {/* 5. VOICE & SPEED */}
          <div style={{ backgroundColor: '#ffffff', borderRadius: '7px', padding: '10px 12px', border: '1px solid #e2e8f0' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#1e3a8a', marginBottom: '6px' }}>
              Voice Model &amp; Speed
            </label>
            <div style={{ display: 'flex', gap: '6px' }}>
              <select
                value={voiceGender}
                onChange={(e) => setVoiceGender(e.target.value)}
                style={{ flex: 1, padding: '4px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: '600', fontSize: '11.5px' }}
              >
                <option value="female">SunHi (Female)</option>
                <option value="male">InJoon (Male)</option>
              </select>
              <select
                value={speakingRate}
                onChange={(e) => setSpeakingRate(e.target.value)}
                style={{ flex: 1, padding: '4px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: '600', fontSize: '11.5px' }}
              >
                <option value="-4%">Exam Pace (-4%)</option>
                <option value="+0%">Normal (1.0x)</option>
                <option value="-10%">Slow (-10%)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* QUESTION NAVIGATOR PILLS */}
      <div style={{ marginBottom: '20px' }}>
        <div style={{ marginBottom: '8px' }}>
          <span style={{ fontSize: '12.5px', fontWeight: '800', color: '#334155' }}>
            Select Question:
          </span>
        </div>

        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
          {questions.map((q) => {
            const isSelected = q.qNum === activeQNum;
            const hasQAudio = Boolean(q.questionAudioUrl);
            const hasAllOptions = q.options.every(opt => opt.audioUrl);
            const isComplete = hasQAudio && hasAllOptions;

            return (
              <button
                key={q.qNum}
                type="button"
                onClick={() => setActiveQNum(q.qNum)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: isSelected
                    ? '2px solid #2563eb'
                    : isComplete
                    ? '1.5px solid #86efac'
                    : '1px solid #cbd5e1',
                  backgroundColor: isSelected
                    ? '#2563eb'
                    : isComplete
                    ? '#f0fdf4'
                    : '#ffffff',
                  color: isSelected
                    ? '#ffffff'
                    : isComplete
                    ? '#166534'
                    : '#334155',
                  fontWeight: isSelected ? '800' : '600',
                  fontSize: '12px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                Q{q.qNum}
              </button>
            );
          })}
        </div>
      </div>

      {/* ACTIVE QUESTION EDITOR CARD */}
      <div style={{ backgroundColor: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '12px', padding: '18px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
        {/* Question Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ backgroundColor: '#1e3a8a', color: '#ffffff', padding: '3px 9px', borderRadius: '5px', fontWeight: '800', fontSize: '13px' }}>
              Question {activeQNum}
            </span>
            <span style={{ fontSize: '13px', fontWeight: '600', color: '#475569' }}>
              {currentQuestion.title}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => handlePreviewSingleSequence(activeQNum)}
              style={{
                backgroundColor: previewStage ? '#dc2626' : '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '5px',
                padding: '6px 14px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <span>{previewStage ? '■ Stop' : `▶ Test Q${activeQNum} Audio`}</span>
            </button>
            <button
              type="button"
              disabled={activeQNum <= 21}
              onClick={() => setActiveQNum(prev => Math.max(21, prev - 1))}
              style={{
                padding: '5px 12px',
                borderRadius: '5px',
                border: '1px solid #cbd5e1',
                backgroundColor: activeQNum <= 21 ? '#f8fafc' : '#ffffff',
                color: activeQNum <= 21 ? '#94a3b8' : '#334155',
                fontWeight: '600',
                fontSize: '12px',
                cursor: activeQNum <= 21 ? 'not-allowed' : 'pointer'
              }}
            >
              Previous (Q{activeQNum - 1})
            </button>
            <label style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: '5px',
              padding: '3px 8px',
              fontSize: '11.5px',
              fontWeight: '700',
              color: '#1e40af'
            }}>
              <span>⏱️ Next Q Timing:</span>
              <input
                type="number"
                min="0"
                max="20"
                step="0.5"
                value={currentQuestion.nextGapSec ?? questionGapSec}
                onChange={(e) => updateCurrentQuestion({ nextGapSec: parseFloat(e.target.value) || 0 })}
                style={{
                  width: '46px',
                  padding: '2px 4px',
                  borderRadius: '3px',
                  border: '1px solid #93c5fd',
                  fontWeight: '800',
                  fontSize: '11.5px',
                  textAlign: 'center',
                  color: '#1e3a8a',
                  backgroundColor: '#ffffff'
                }}
              />
              <span>s</span>
            </label>

            <button
              type="button"
              disabled={activeQNum >= 40}
              onClick={() => setActiveQNum(prev => Math.min(40, prev + 1))}
              style={{
                padding: '5px 12px',
                borderRadius: '5px',
                border: '1px solid #cbd5e1',
                backgroundColor: activeQNum >= 40 ? '#f8fafc' : '#ffffff',
                color: activeQNum >= 40 ? '#94a3b8' : '#334155',
                fontWeight: '600',
                fontSize: '12px',
                cursor: activeQNum >= 40 ? 'not-allowed' : 'pointer'
              }}
            >
              Next (Q{activeQNum + 1})
            </button>

            {canSyncToUbtSets && selectedSet && (
              <button
                type="button"
                onClick={() => syncQuestionToTargetSet(activeQNum, currentQuestion, selectedSet)}
                disabled={isSyncing}
                style={{
                  backgroundColor: '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '5px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: isSyncing ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  boxShadow: '0 1px 4px rgba(2, 132, 199, 0.3)'
                }}
                title={`Save Q${activeQNum} to ${selectedSet.name}`}
              >
                <span>💾 Save Q{activeQNum} to Set</span>
              </button>
            )}
          </div>
        </div>

        {/* QUESTION AUDIO PROMPT */}
        <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '14px', marginBottom: '18px' }}>
          {/* Dedicated Separate Question Number Announcement */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', backgroundColor: '#e0f2fe', padding: '7px 12px', borderRadius: '6px', border: '1px solid #bae6fd', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', fontWeight: '800', color: '#0369a1' }}>
              🔢 Separate Question Number:
            </span>
            <span style={{ fontSize: '12px', fontWeight: '800', color: '#0c4a6e', backgroundColor: '#ffffff', padding: '2px 8px', borderRadius: '4px', border: '1px solid #7dd3fc' }}>
              {qNumFormat === 'full' ? `${activeQNum}번 문제입니다.` : `${activeQNum}번.`}
            </span>
            <button
              type="button"
              onClick={() => handlePlayPreview(`qnum-${activeQNum}`, getQuestionNumberUrl(activeQNum))}
              style={{
                backgroundColor: playingItemKey === `qnum-${activeQNum}` ? '#0284c7' : '#ffffff',
                color: playingItemKey === `qnum-${activeQNum}` ? '#ffffff' : '#0284c7',
                border: '1px solid #0284c7',
                borderRadius: '4px',
                padding: '2px 8px',
                fontSize: '11px',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              {playingItemKey === `qnum-${activeQNum}` ? '■ Stop' : '▶ Play Number'}
            </button>
            <span style={{ fontSize: '11px', color: '#0284c7', fontStyle: 'italic', marginLeft: 'auto' }}>
              (Kept separate from pure question content)
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
            <label style={{ fontSize: '13px', fontWeight: '800', color: '#1e3a8a' }}>
              Question Prompt Content (Pure Audio &amp; Text)
            </label>
            {currentQuestion.questionDuration > 0 && (
              <span style={{ fontSize: '11.5px', fontWeight: '700', color: '#0284c7' }}>
                Duration: {currentQuestion.questionDuration}s
              </span>
            )}
          </div>

          <div style={{ marginBottom: '10px' }}>
            <input
              type="text"
              value={currentQuestion.questionText || ''}
              onChange={(e) => updateCurrentQuestion({ questionText: e.target.value }, false)}
              onBlur={() => {
                if (isAutoSyncRef.current && selectedSetRef.current) {
                  syncQuestionToTargetSet(activeQNum, currentQuestion, selectedSetRef.current);
                }
              }}
              placeholder="Enter Korean question text (e.g. 들은 것을 고르십시오.) — Question number is kept separate!"
              style={{ width: '100%', padding: '8px 12px', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              onClick={handleGenerateQuestionAudio}
              disabled={generatingKey === 'q'}
              style={{
                backgroundColor: '#0284c7',
                color: '#ffffff',
                border: 'none',
                borderRadius: '5px',
                padding: '7px 14px',
                fontWeight: '700',
                fontSize: '12px',
                cursor: generatingKey === 'q' ? 'wait' : 'pointer'
              }}
            >
              {generatingKey === 'q' ? 'Generating...' : 'Generate Audio'}
            </button>

            <label style={{
              backgroundColor: '#ffffff',
              color: '#0369a1',
              border: '1px solid #cbd5e1',
              borderRadius: '5px',
              padding: '6px 12px',
              fontWeight: '700',
              fontSize: '12px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center'
            }}>
              <span>Upload Audio</span>
              <input
                type="file"
                accept="audio/*"
                onChange={handleQuestionAudioUpload}
                style={{ display: 'none' }}
              />
            </label>

            {currentQuestion.questionAudioUrl && (
              <button
                type="button"
                onClick={() => handlePlayPreview(`q-${activeQNum}`, currentQuestion.questionAudioUrl)}
                style={{
                  backgroundColor: playingItemKey === `q-${activeQNum}` ? '#dc2626' : '#16a34a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '5px',
                  padding: '7px 12px',
                  fontWeight: '700',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                {playingItemKey === `q-${activeQNum}` ? 'Stop' : 'Play Preview'}
              </button>
            )}
          </div>
        </div>

        {/* OPTIONS OR SINGLE WORD AUDIO */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <label style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: '800',
                color: isSingleWord ? '#15803d' : '#1e3a8a',
                userSelect: 'none'
              }}>
                <input
                  type="checkbox"
                  checked={isSingleWord}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    updateCurrentQuestion({
                      isSingleWord: checked,
                      ...(checked ? {} : { singleAudioText: '', singleAudioUrl: null, singleAudioFile: null, singleAudioDuration: 0 })
                    });
                  }}
                  style={{ width: '16px', height: '16px', accentColor: '#16a34a', cursor: 'pointer' }}
                />
                <span>🎯 Dialogue Synchronization / Single Audio</span>
              </label>

              {!isSingleWord && (
                <span style={{ fontSize: '13px', fontWeight: '800', color: '#1e3a8a' }}>
                  Options (1 to 4)
                </span>
              )}
            </div>

            {!isSingleWord && (
              <button
                type="button"
                onClick={handleGenerateAllOptions}
                disabled={Boolean(generatingKey)}
                style={{
                  backgroundColor: '#4f46e5',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '5px',
                  padding: '5px 12px',
                  fontSize: '11.5px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                Generate All Options
              </button>
            )}
          </div>

          {isSingleWord ? (
            /* CLEAN SINGLE WORD AUDIO (ALL 4 OPTIONS ARE HIDDEN) */
            <div style={{
              backgroundColor: '#f0fdf4',
              border: '1.5px solid #86efac',
              borderRadius: '8px',
              padding: '12px 14px',
              display: 'flex',
              gap: '10px',
              alignItems: 'center',
              flexWrap: 'wrap'
            }}>
              <input
                type="text"
                value={currentQuestion.singleAudioText || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  updateCurrentQuestion({
                    singleAudioText: val,
                    isSingleWord: true,
                    questionText: val
                  }, false);
                }}
                onBlur={() => {
                  if (isAutoSyncRef.current && selectedSetRef.current) {
                    syncQuestionToTargetSet(activeQNum, currentQuestion, selectedSetRef.current);
                  }
                }}
                placeholder="e.g. 들은 것을 고르십시오 / 지갑"
                style={{
                  flex: 1,
                  minWidth: '200px',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  border: '1.5px solid #16a34a',
                  fontSize: '13px',
                  fontWeight: '700',
                  color: '#0f172a',
                  backgroundColor: '#ffffff'
                }}
              />

              <button
                type="button"
                onClick={handleGenerateSingleCustomAudio}
                disabled={generatingKey === 'single-custom' || !currentQuestion.singleAudioText?.trim()}
                style={{
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 16px',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: !currentQuestion.singleAudioText?.trim() ? 'not-allowed' : 'pointer',
                  opacity: !currentQuestion.singleAudioText?.trim() ? 0.6 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap'
                }}
              >
                <span>🎙️</span>
                <span>{generatingKey === 'single-custom' ? 'Generating...' : 'Generate Audio'}</span>
              </button>

              {/* Dialogue Synchronization Builder (Model 1 & Model 2) */}
              <div style={{ width: '100%', marginTop: '8px', paddingTop: '10px', borderTop: '1px dashed #86efac', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: '800', color: '#166534' }}>
                    🗣️ Dialogue Synchronization (Model 1 & Model 2)
                  </span>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const existing = Array.isArray(currentQuestion.dialogueLines) ? currentQuestion.dialogueLines : [];
                        const nextSpeaker = existing.length % 2 === 0 ? 'female' : 'male';
                        updateCurrentQuestion({ dialogueLines: [...existing, { speaker: nextSpeaker, text: '' }] }, false);
                      }}
                      style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #93c5fd', borderRadius: '6px', padding: '5px 10px', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer' }}
                    >
                      + Add Dialogue Line
                    </button>
                    <button
                      type="button"
                      onClick={handleGenerateDialogueAudio}
                      disabled={generatingKey === 'dialogue-sync' || !(Array.isArray(currentQuestion.dialogueLines) && currentQuestion.dialogueLines.some(l => l.text?.trim()))}
                      style={{ backgroundColor: '#0f766e', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '5px 12px', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer' }}
                    >
                      {generatingKey === 'dialogue-sync' ? 'Generating Dialogue...' : '🎙️ Generate Dialogue Audio'}
                    </button>
                  </div>
                </div>
                {(Array.isArray(currentQuestion.dialogueLines) ? currentQuestion.dialogueLines : []).map((line, lIdx) => (
                  <div key={lIdx} style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <select
                      value={line.voiceProfileId || (line.speaker === 'male' ? 'ko-male-2' : 'ko-female-1')}
                      onChange={(e) => {
                        const profId = e.target.value;
                        const isMale = profId.includes('male') && !profId.includes('female');
                        const nextLines = [...currentQuestion.dialogueLines];
                        nextLines[lIdx] = { ...nextLines[lIdx], voiceProfileId: profId, speaker: isMale ? 'male' : 'female' };
                        updateCurrentQuestion({ dialogueLines: nextLines }, false);
                      }}
                      style={{ padding: '6px 8px', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '700', backgroundColor: '#ffffff' }}
                    >
                      <option value="ko-female-1">Female 1 (Ji-eun Warm)</option>
                      <option value="ko-female-2">Female 2 (Seo-yeon Natural)</option>
                      <option value="ko-female-3">Female 3 (Ha-na Bright)</option>
                      <option value="ko-female-4">Female 4 (Su-jin Soft)</option>
                      <option value="ko-female-5">Female 5 (Min-seo Clear)</option>
                      <option value="ko-female-6">Female 6 (Yu-na Calm)</option>
                      <option value="ko-male-1">Male 1 (Min-jun Calm)</option>
                      <option value="ko-male-2">Male 2 (Jun-ho Deep)</option>
                      <option value="ko-male-3">Male 3 (Do-hyun Expressive)</option>
                      <option value="ko-male-4">Male 4 (Hyun-woo Warm)</option>
                      <option value="ko-male-5">Male 5 (Tae-young Clear)</option>
                      <option value="ko-male-6">Male 6 (Seung-min Mature)</option>
                    </select>
                    <select
                      value={line.emotion || 'auto'}
                      onChange={(e) => {
                        const nextLines = [...currentQuestion.dialogueLines];
                        nextLines[lIdx] = { ...nextLines[lIdx], emotion: e.target.value };
                        updateCurrentQuestion({ dialogueLines: nextLines }, false);
                      }}
                      style={{ padding: '6px 8px', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '700', backgroundColor: '#ffffff' }}
                    >
                      <option value="auto">Auto Expression</option>
                      <option value="laugh">😊 Laughing</option>
                      <option value="angry">😠 Angry</option>
                      <option value="sad">😢 Sad / Crying</option>
                      <option value="sympathy">🤝 Sympathy</option>
                      <option value="surprised">😲 Surprised</option>
                      <option value="serious">😐 Serious</option>
                    </select>
                    <input
                      type="text"
                      value={line.text || ''}
                      onChange={(e) => {
                        const nextLines = [...currentQuestion.dialogueLines];
                        nextLines[lIdx] = { ...nextLines[lIdx], text: e.target.value };
                        updateCurrentQuestion({ dialogueLines: nextLines }, false);
                      }}
                      placeholder={`Dialogue line ${lIdx + 1} (Korean)...`}
                      style={{ flex: 1, padding: '6px 10px', borderRadius: '5px', border: '1px solid #cbd5e1', fontSize: '12.5px', backgroundColor: '#ffffff' }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const nextLines = currentQuestion.dialogueLines.filter((_, i) => i !== lIdx);
                        updateCurrentQuestion({ dialogueLines: nextLines }, false);
                      }}
                      style={{ backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: '5px', padding: '5px 9px', fontSize: '12px', fontWeight: '800', cursor: 'pointer' }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              {currentQuestion.singleAudioUrl && (
                <>
                  <button
                    type="button"
                    onClick={() => handlePlayPreview(`single-${activeQNum}`, currentQuestion.singleAudioUrl)}
                    style={{
                      backgroundColor: playingItemKey === `single-${activeQNum}` ? '#dc2626' : '#15803d',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '8px 14px',
                      fontWeight: '700',
                      fontSize: '12px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {playingItemKey === `single-${activeQNum}` ? 'Stop' : 'Play Preview'}
                  </button>

                  <span style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    color: '#15803d',
                    backgroundColor: '#dcfce7',
                    border: '1px solid #bbf7d0',
                    padding: '4px 8px',
                    borderRadius: '5px',
                    whiteSpace: 'nowrap'
                  }}>
                    ✓ Set as Question &amp; Option Audio
                  </span>
                </>
              )}

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginLeft: 'auto', flexWrap: 'wrap' }}>
                <label style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '11.5px',
                  fontWeight: '700',
                  color: '#1e40af',
                  backgroundColor: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: '5px',
                  padding: '4px 8px'
                }}>
                  <span>⏱️ Next Q Timing:</span>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    step="0.5"
                    value={currentQuestion.nextGapSec ?? questionGapSec}
                    onChange={(e) => updateCurrentQuestion({ nextGapSec: parseFloat(e.target.value) || 0 })}
                    style={{
                      width: '46px',
                      padding: '2px 4px',
                      borderRadius: '4px',
                      border: '1px solid #93c5fd',
                      fontWeight: '800',
                      fontSize: '11.5px',
                      textAlign: 'center',
                      color: '#1e3a8a',
                      backgroundColor: '#ffffff'
                    }}
                  />
                  <span>s</span>
                </label>

                <button
                  type="button"
                  disabled={activeQNum >= 40}
                  onClick={() => setActiveQNum(prev => Math.min(40, prev + 1))}
                  style={{
                    backgroundColor: activeQNum >= 40 ? '#94a3b8' : '#1e3a8a',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '8px 16px',
                    fontWeight: '700',
                    fontSize: '12px',
                    cursor: activeQNum >= 40 ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  <span>Next (Q{activeQNum + 1}) →</span>
                </button>
              </div>
            </div>
          ) : (

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
            {currentQuestion.options.map((opt) => (
              <div
                key={opt.id}
                style={{
                  backgroundColor: opt.audioUrl ? '#f0fdf4' : '#f8fafc',
                  border: opt.audioUrl ? '1.5px solid #86efac' : '1px solid #cbd5e1',
                  borderRadius: '7px',
                  padding: '10px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontWeight: '800', fontSize: '12.5px', color: opt.audioUrl ? '#15803d' : '#334155' }}>
                    Option {opt.id}
                  </span>
                  {opt.duration > 0 && (
                    <span style={{ fontSize: '11px', fontWeight: '700', color: '#16a34a' }}>
                      {opt.duration}s
                    </span>
                  )}
                </div>

                <input
                  type="text"
                  value={opt.text}
                  onChange={(e) => updateOption(opt.id, { text: e.target.value }, false)}
                  onBlur={() => {
                    if (isAutoSyncRef.current && selectedSetRef.current) {
                      syncQuestionToTargetSet(activeQNum, currentQuestion, selectedSetRef.current);
                    }
                  }}
                  placeholder={`Option ${opt.id} text`}
                  style={{ width: '100%', padding: '6px 9px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box', marginBottom: '8px' }}
                />

                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => handleGenerateOptionAudio(opt.id, opt.text)}
                    disabled={generatingKey === `opt-${opt.id}`}
                    style={{
                      flex: 1,
                      backgroundColor: '#6366f1',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '5px 8px',
                      fontSize: '11px',
                      fontWeight: '700',
                      cursor: 'pointer'
                    }}
                  >
                    {generatingKey === `opt-${opt.id}` ? '...' : 'Generate'}
                  </button>

                  <label style={{
                    flex: 1,
                    textAlign: 'center',
                    backgroundColor: '#ffffff',
                    color: '#475569',
                    border: '1px solid #cbd5e1',
                    borderRadius: '4px',
                    padding: '5px 8px',
                    fontSize: '11px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}>
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={(e) => handleOptionAudioUpload(opt.id, e)}
                      style={{ display: 'none' }}
                    />
                  </label>

                  {opt.audioUrl && (
                    <button
                      type="button"
                      onClick={() => handlePlayPreview(`opt-${activeQNum}-${opt.id}`, opt.audioUrl)}
                      style={{
                        backgroundColor: playingItemKey === `opt-${activeQNum}-${opt.id}` ? '#dc2626' : '#16a34a',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '5px 9px',
                        fontSize: '11px',
                        fontWeight: '700',
                        cursor: 'pointer'
                      }}
                    >
                      {playingItemKey === `opt-${activeQNum}-${opt.id}` ? 'Stop' : 'Play'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          )}

          {/* BOTTOM NAVIGATION: NEXT BUTTON FOR ALL OPTIONS */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '20px',
            paddingTop: '16px',
            borderTop: '1.5px solid #f1f5f9',
            flexWrap: 'wrap',
            gap: '12px'
          }}>
            <button
              type="button"
              disabled={activeQNum <= 21}
              onClick={() => setActiveQNum(prev => Math.max(21, prev - 1))}
              style={{
                padding: '8px 16px',
                borderRadius: '7px',
                border: '1px solid #cbd5e1',
                backgroundColor: activeQNum <= 21 ? '#f8fafc' : '#ffffff',
                color: activeQNum <= 21 ? '#94a3b8' : '#334155',
                fontWeight: '700',
                fontSize: '12.5px',
                cursor: activeQNum <= 21 ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span>← Previous (Q{activeQNum - 1})</span>
            </button>

            <span style={{ fontSize: '13px', fontWeight: '800', color: '#64748b' }}>
              Question {activeQNum} of 40
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <label style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: '#eff6ff',
                border: '1.5px solid #bfdbfe',
                borderRadius: '6px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: '700',
                color: '#1e40af'
              }}>
                <span>⏱️ Next Question Timing:</span>
                <input
                  type="number"
                  min="0"
                  max="20"
                  step="0.5"
                  value={currentQuestion.nextGapSec ?? questionGapSec}
                  onChange={(e) => updateCurrentQuestion({ nextGapSec: parseFloat(e.target.value) || 0 })}
                  style={{
                    width: '54px',
                    padding: '3px 6px',
                    borderRadius: '4px',
                    border: '1px solid #93c5fd',
                    fontWeight: '800',
                    fontSize: '12.5px',
                    textAlign: 'center',
                    color: '#1e3a8a',
                    backgroundColor: '#ffffff'
                  }}
                />
                <span>sec</span>
              </label>

              <button
                type="button"
                disabled={activeQNum >= 40}
                onClick={() => setActiveQNum(prev => Math.min(40, prev + 1))}
                style={{
                  backgroundColor: activeQNum >= 40 ? '#94a3b8' : '#1e3a8a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '7px',
                  padding: '9px 24px',
                  fontWeight: '700',
                  fontSize: '13px',
                  cursor: activeQNum >= 40 ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: activeQNum >= 40 ? 'none' : '0 2px 8px rgba(30, 58, 138, 0.25)'
                }}
              >
                <span>Next Question (Q{activeQNum + 1})</span>
                <span>→</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
