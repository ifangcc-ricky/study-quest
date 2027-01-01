import React, { useState, useEffect, useCallback, useMemo, useRef, type ChangeEvent } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  FileUp,
  Folder,
  Info,
  Layers,
  PenTool,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import {
  BUILTIN_ZHUYIN_FORM_DECKS,
  SAMPLE_ZHUYIN_FORM_CSV,
  parseZhuyinFormCSV,
  type QuestionKind,
  type ZhuyinFormCard,
  type ZhuyinFormDeck,
} from '../data/zhuyinFormDecks';

const LOCAL_DECKS_STORAGE_KEY = 'zhuyin_form_local_decks_v1';
const WRONG_CARDS_STORAGE_KEY = 'zhuyin_form_wrong_ids_v1';
const ALL_BUILTIN_DECK_ID = 'builtin_all_mixed';
const WRONG_BOOK_DECK_ID = 'special_wrong_book';

type ViewMode = 'quiz' | 'srs' | 'decks';
type KindFilter = 'all' | QuestionKind;

interface QuizStats {
  correct: number;
  wrong: number;
}

interface SRSStats {
  again: number;
  hard: number;
  good: number;
  easy: number;
}

/** Fisher-Yates 洗牌（不改動原陣列） */
const shuffleArray = <T,>(arr: T[]): T[] => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const readFileAsync = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve((e.target?.result as string) || '');
    reader.onerror = (e) => reject(e);
    reader.readAsText(file, 'utf-8');
  });

const ZhuyinForm: React.FC = () => {
  const [currentView, setCurrentView] = useState<ViewMode>('quiz');
  const [autoSpeak, setAutoSpeak] = useState<boolean>(false);
  const [showInfo, setShowInfo] = useState<boolean>(false);
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');

  // --- 本機自訂題庫 ---
  const [localDecks, setLocalDecks] = useState<ZhuyinFormDeck[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_DECKS_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved) as ZhuyinFormDeck[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // --- 錯題本 ID 記錄 ---
  const [wrongCardIds, setWrongCardIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WRONG_CARDS_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved) as string[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [selectedDeckId, setSelectedDeckId] = useState<string>(ALL_BUILTIN_DECK_ID);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [uploadMessage, setUploadMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 同步本機題庫與錯題本至 localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_DECKS_STORAGE_KEY, JSON.stringify(localDecks));
    } catch {
      // ignore quota error
    }
  }, [localDecks]);

  useEffect(() => {
    try {
      localStorage.setItem(WRONG_CARDS_STORAGE_KEY, JSON.stringify(wrongCardIds));
    } catch {
      // ignore quota error
    }
  }, [wrongCardIds]);

  // 所有卡片索引（供錯題本與全題庫隨機挑戰使用）
  const allBuiltinCards = useMemo(
    () => BUILTIN_ZHUYIN_FORM_DECKS.flatMap((d) => d.cards),
    []
  );
  const soundBuiltinDecks = useMemo(
    () => BUILTIN_ZHUYIN_FORM_DECKS.filter((d) => d.category === 'sound'),
    []
  );
  const formBuiltinDecks = useMemo(
    () => BUILTIN_ZHUYIN_FORM_DECKS.filter((d) => d.category === 'form'),
    []
  );
  const mixedBuiltinDecks = useMemo(
    () => BUILTIN_ZHUYIN_FORM_DECKS.filter((d) => d.category === 'mixed'),
    []
  );
  const totalSoundCount = useMemo(
    () => allBuiltinCards.filter((c) => c.kind === 'sound').length,
    [allBuiltinCards]
  );
  const totalFormCount = useMemo(
    () => allBuiltinCards.filter((c) => c.kind === 'form').length,
    [allBuiltinCards]
  );

  const allKnownCardsMap = useMemo(() => {
    const map = new Map<string, ZhuyinFormCard>();
    for (const c of allBuiltinCards) map.set(c.id, c);
    for (const d of localDecks) {
      for (const c of d.cards) map.set(c.id, c);
    }
    return map;
  }, [allBuiltinCards, localDecks]);

  const wrongCards = useMemo(
    () =>
      wrongCardIds
        .map((id) => allKnownCardsMap.get(id))
        .filter((c): c is ZhuyinFormCard => Boolean(c)),
    [wrongCardIds, allKnownCardsMap]
  );

  // 取得目前選中題庫的原始卡片
  const activeDeckCards = useMemo(() => {
    let base: ZhuyinFormCard[] = [];
    if (selectedDeckId === ALL_BUILTIN_DECK_ID) {
      base = allBuiltinCards;
    } else if (selectedDeckId === WRONG_BOOK_DECK_ID) {
      base = wrongCards;
    } else {
      const builtin = BUILTIN_ZHUYIN_FORM_DECKS.find((d) => d.id === selectedDeckId);
      if (builtin) {
        base = builtin.cards;
      } else {
        const local = localDecks.find((d) => d.id === selectedDeckId);
        base = local ? local.cards : [];
      }
    }

    if (kindFilter === 'all') return base;
    return base.filter((c) => c.kind === kindFilter);
  }, [selectedDeckId, allBuiltinCards, wrongCards, localDecks, kindFilter]);

  // --- 測驗模式狀態 ---
  const [quizQueue, setQuizQueue] = useState<ZhuyinFormCard[]>([]);
  const [quizOptions, setQuizOptions] = useState<string[]>([]);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [quizStats, setQuizStats] = useState<QuizStats>({ correct: 0, wrong: 0 });
  const [quizTotalCount, setQuizTotalCount] = useState<number>(0);

  // --- 翻卡 SRS 模式狀態 ---
  const [srsQueue, setSrsQueue] = useState<ZhuyinFormCard[]>([]);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [srsStats, setSrsStats] = useState<SRSStats>({
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
  });

  // 切換題庫或篩選條件時重置測驗與翻卡隊列
  const resetSessionWithCards = useCallback((cardsToLoad: ZhuyinFormCard[]) => {
    const shuffled = shuffleArray(cardsToLoad);
    setQuizQueue(shuffled);
    setQuizTotalCount(shuffled.length);
    setSelectedOption(null);
    setQuizStats({ correct: 0, wrong: 0 });
    setQuizOptions(shuffled.length > 0 ? shuffleArray(shuffled[0].options) : []);

    setSrsQueue([...cardsToLoad]);
    setIsFlipped(false);
    setSrsStats({ again: 0, hard: 0, good: 0, easy: 0 });
  }, []);

  useEffect(() => {
    resetSessionWithCards(activeDeckCards);
  }, [activeDeckCards, resetSessionWithCards]);

  // --- 語音朗讀 (zh-TW) ---
  const speak = useCallback((text: string) => {
    if (!text || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-TW';
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech errors
    }
  }, []);

  const currentQuizCard = quizQueue[0];
  const currentSrsCard = srsQueue[0];

  // --- 測驗模式作答 ---
  const handleSelectOption = useCallback(
    (option: string) => {
      if (!currentQuizCard || selectedOption !== null) return;
      setSelectedOption(option);

      const isCorrect = option === currentQuizCard.answer;
      setQuizStats((prev) => ({
        correct: prev.correct + (isCorrect ? 1 : 0),
        wrong: prev.wrong + (isCorrect ? 0 : 1),
      }));

      if (!isCorrect) {
        setWrongCardIds((prev) =>
          prev.includes(currentQuizCard.id) ? prev : [...prev, currentQuizCard.id]
        );
      } else if (selectedDeckId === WRONG_BOOK_DECK_ID) {
        // 在錯題本模式答對，自動移出錯題本
        setWrongCardIds((prev) => prev.filter((id) => id !== currentQuizCard.id));
      }

      if (autoSpeak) {
        speak(currentQuizCard.word);
      }
    },
    [currentQuizCard, selectedOption, selectedDeckId, autoSpeak, speak]
  );

  const handleNextQuizCard = useCallback(() => {
    if (!currentQuizCard || selectedOption === null) return;
    const isCorrect = selectedOption === currentQuizCard.answer;

    setQuizQueue((prev) => {
      if (prev.length === 0) return prev;
      const [current, ...rest] = prev;
      const nextQueue = isCorrect
        ? rest
        : (() => {
            // 答錯後隔 2~3 題重新出現，強化記憶
            const copy = [...rest];
            const insertAt = Math.min(2, copy.length);
            copy.splice(insertAt, 0, current);
            return copy;
          })();
      setQuizOptions(nextQueue.length > 0 ? shuffleArray(nextQueue[0].options) : []);
      return nextQueue;
    });

    setSelectedOption(null);
  }, [currentQuizCard, selectedOption]);

  // --- 翻卡 SRS 操作 ---
  const processSRS = useCallback((action: keyof SRSStats) => {
    setSrsStats((prev) => ({ ...prev, [action]: prev[action] + 1 }));
    setSrsQueue((prev) => {
      if (prev.length === 0) return prev;
      const [current, ...rest] = prev;
      const next = [...rest];
      if (action === 'again') {
        next.splice(Math.min(1, next.length), 0, current);
      } else if (action === 'hard') {
        next.splice(Math.floor(next.length / 2), 0, current);
      } else if (action === 'good') {
        next.push(current);
      }
      return next;
    });
    setIsFlipped(false);
  }, []);

  // --- 鍵盤快捷鍵 ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showInfo) return;

      if (currentView === 'quiz' && currentQuizCard) {
        if (selectedOption === null) {
          if (['1', '2', '3', '4'].includes(e.key)) {
            const idx = Number(e.key) - 1;
            if (quizOptions[idx]) {
              e.preventDefault();
              handleSelectOption(quizOptions[idx]);
            }
          }
        } else if (e.key === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleNextQuizCard();
        }
      } else if (currentView === 'srs' && currentSrsCard) {
        if (e.code === 'Space') {
          e.preventDefault();
          if (!isFlipped) setIsFlipped(true);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          speak(currentSrsCard.word);
        } else if (isFlipped) {
          if (e.key === '1') {
            e.preventDefault();
            processSRS('again');
          } else if (e.key === '2') {
            e.preventDefault();
            processSRS('hard');
          } else if (e.key === '3') {
            e.preventDefault();
            processSRS('good');
          } else if (e.key === '4') {
            e.preventDefault();
            processSRS('easy');
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showInfo,
    currentView,
    currentQuizCard,
    selectedOption,
    quizOptions,
    handleSelectOption,
    handleNextQuizCard,
    currentSrsCard,
    isFlipped,
    speak,
    processSRS,
  ]);

  // --- 隨機選一組題庫 ---
  const handleRandomDeck = () => {
    const pool = [...BUILTIN_ZHUYIN_FORM_DECKS, ...localDecks];
    const candidates = pool.length > 1 ? pool.filter((d) => d.id !== selectedDeckId) : pool;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    if (!picked) return;
    setKindFilter('all');
    setSelectedDeckId(picked.id);
    const msg = `已隨機切換：${picked.name}`;
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2500);
  };

  // --- 匯入本機 CSV ---
  const handleImportLocalCSV = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    setUploadMessage(null);
    const imported: ZhuyinFormDeck[] = [];

    try {
      for (const file of files) {
        const text = await readFileAsync(file);
        const baseName = file.name.replace(/\.[^/.]+$/, '');
        const deckId = `local_${baseName}`;
        const cards = parseZhuyinFormCSV(text, deckId);
        if (cards.length === 0) continue;

        const hasSound = cards.some((c) => c.kind === 'sound');
        const hasForm = cards.some((c) => c.kind === 'form');
        const category = hasSound && hasForm ? 'mixed' : hasForm ? 'form' : 'sound';

        imported.push({
          id: deckId,
          name: baseName,
          category,
          description: `本機匯入題庫（共 ${cards.length} 題）`,
          source: 'local',
          sourceLabel: '本機匯入',
          cards,
        });
      }

      if (imported.length === 0) {
        setUploadMessage({
          type: 'error',
          text: '無法解析 CSV，請下載範本確認欄位格式（kind, word, targetChar, zhuyin, options）。',
        });
        return;
      }

      setLocalDecks((prev) => {
        const map = new Map<string, ZhuyinFormDeck>();
        prev.forEach((d) => map.set(d.id, d));
        imported.forEach((d) => map.set(d.id, d));
        return Array.from(map.values());
      });
      setKindFilter('all');
      setSelectedDeckId(imported[0].id);
      setUploadMessage({
        type: 'success',
        text: `成功匯入 ${imported.length} 組本機題庫！`,
      });
    } catch {
      setUploadMessage({ type: 'error', text: '讀取 CSV 檔案失敗，請確認檔案為 UTF-8 編碼。' });
    } finally {
      if (event.target) event.target.value = '';
    }
  };

  // --- 下載 CSV 範本 ---
  const handleDownloadTemplate = () => {
    const blob = new Blob(['\uFEFF' + SAMPLE_ZHUYIN_FORM_CSV], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'zhuyin_form_template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  /** 繪製大字詞語（字音題標亮目標字；字形題挖空目標字並附上注音提示） */
  const renderPromptWord = (card: ZhuyinFormCard, revealBlank: boolean) => {
    const chars = Array.from(card.word);
    return (
      <div className="flex items-center justify-center flex-wrap gap-1.5 sm:gap-2">
        {chars.map((ch, idx) => {
          const isTarget = idx === card.targetIndex;
          if (!isTarget) {
            return (
              <span
                key={idx}
                className="font-kai text-5xl sm:text-6xl font-semibold text-slate-800 leading-none"
              >
                {ch}
              </span>
            );
          }

          if (card.kind === 'sound') {
            return (
              <span
                key={idx}
                className="font-kai text-5xl sm:text-6xl font-semibold text-indigo-700 bg-indigo-50 ring-2 ring-indigo-300 rounded-2xl px-2.5 py-1 leading-none"
              >
                {ch}
              </span>
            );
          }

          // 字形題
          if (revealBlank) {
            return (
              <span
                key={idx}
                className="font-kai text-5xl sm:text-6xl font-semibold text-emerald-700 bg-emerald-50 ring-2 ring-emerald-300 rounded-2xl px-2.5 py-1 leading-none"
              >
                {ch}
              </span>
            );
          }

          return (
            <span
              key={idx}
              className="inline-flex flex-col items-center justify-center bg-amber-50 border-2 border-dashed border-amber-400 rounded-2xl px-3 py-1 min-w-[3.4rem] sm:min-w-[4.2rem]"
            >
              <span className="font-kai text-4xl sm:text-5xl font-semibold text-amber-400 leading-none">
                ？
              </span>
              <span className="text-xs sm:text-sm font-bold text-amber-700 mt-1 tracking-wide">
                {card.zhuyin}
              </span>
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      {/* 次導覽列 */}
      <header className="bg-white border-b border-slate-200 sticky top-14 z-30 shadow-xs">
        <div className="max-w-5xl mx-auto px-4 h-12 flex items-center justify-between">
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-base">
            <PenTool size={18} />
            <span>字音字形特訓</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              內建 {allBuiltinCards.length} 題
            </span>
            {wrongCards.length > 0 && (
              <button
                onClick={() => {
                  setKindFilter('all');
                  setSelectedDeckId(WRONG_BOOK_DECK_ID);
                  setCurrentView('quiz');
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 transition-colors"
                title="點此立即複習錯題本"
              >
                <AlertCircle size={12} /> 錯題 {wrongCards.length}
              </button>
            )}
          </div>
          <button
            onClick={() => setAutoSpeak((v) => !v)}
            className={`text-xs font-bold px-2.5 py-1 rounded-full border flex items-center gap-1 transition-colors ${
              autoSpeak
                ? 'bg-indigo-50 text-indigo-600 border-indigo-200'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
          >
            {autoSpeak ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {autoSpeak ? '答題朗讀：開' : '答題朗讀：關'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center py-4 px-4">
        {/* 模式切換分頁 */}
        <div className="w-full max-w-xl mb-4">
          <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200/60 w-full">
            <button
              onClick={() => setCurrentView('quiz')}
              className={`flex-1 py-1.5 sm:py-2 rounded-lg text-sm sm:text-base font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                currentView === 'quiz'
                  ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/50'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
              }`}
            >
              <Sparkles size={16} /> 測驗刷題
            </button>
            <button
              onClick={() => setCurrentView('srs')}
              className={`flex-1 py-1.5 sm:py-2 rounded-lg text-sm sm:text-base font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                currentView === 'srs'
                  ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/50'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
              }`}
            >
              <Layers size={16} /> 翻卡 SRS
            </button>
            <button
              onClick={() => setCurrentView('decks')}
              className={`flex-1 py-1.5 sm:py-2 rounded-lg text-sm sm:text-base font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                currentView === 'decks'
                  ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/50'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
              }`}
            >
              <Folder size={16} /> 題庫管理
            </button>
          </div>
        </div>

        {/* Toast 提示 */}
        {toastMsg && (
          <div className="w-full max-w-xl mb-3 bg-indigo-600 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-md flex items-center justify-center gap-2">
            <Shuffle size={15} />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* 題庫選擇器（測驗與翻卡模式共用） */}
        {(currentView === 'quiz' || currentView === 'srs') && (
          <div className="w-full max-w-xl mb-5 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex flex-col gap-3">
              {/* 醒目的 字音 / 字形 / 綜合 快速切換列 */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => {
                    setSelectedDeckId(ALL_BUILTIN_DECK_ID);
                    setKindFilter('all');
                  }}
                  className={`py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                    selectedDeckId === ALL_BUILTIN_DECK_ID && kindFilter === 'all'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  綜合練習 ({allBuiltinCards.length})
                </button>
                <button
                  onClick={() => {
                    setSelectedDeckId(ALL_BUILTIN_DECK_ID);
                    setKindFilter('sound');
                  }}
                  className={`py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                    selectedDeckId === ALL_BUILTIN_DECK_ID && kindFilter === 'sound'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  專攻字音 ({totalSoundCount})
                </button>
                <button
                  onClick={() => {
                    setSelectedDeckId(ALL_BUILTIN_DECK_ID);
                    setKindFilter('form');
                  }}
                  className={`py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                    selectedDeckId === ALL_BUILTIN_DECK_ID && kindFilter === 'form'
                      ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-amber-50 hover:text-amber-800'
                  }`}
                >
                  專攻字形 ({totalFormCount})
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-600 whitespace-nowrap">
                  <Folder size={16} className="text-indigo-500" />
                  <span>分主題題庫：</span>
                </div>
                <select
                  value={selectedDeckId}
                  onChange={(e) => {
                    setSelectedDeckId(e.target.value);
                    setKindFilter('all');
                  }}
                  className="flex-1 bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block w-full p-2.5 outline-none"
                >
                  <optgroup label="綜合題庫">
                    <option value={ALL_BUILTIN_DECK_ID}>
                      全部內建題庫混合挑戰 ({allBuiltinCards.length} 題：字音 {totalSoundCount} ＋ 字形 {totalFormCount})
                    </option>
                    {mixedBuiltinDecks.map((deck) => (
                      <option key={deck.id} value={deck.id}>
                        {deck.name} ({deck.cards.length} 題)
                      </option>
                    ))}
                  </optgroup>

                  {soundBuiltinDecks.length > 0 && (
                    <optgroup label={`字音題庫 CSV (${soundBuiltinDecks.length} 組)`}>
                      {soundBuiltinDecks.map((deck) => (
                        <option key={deck.id} value={deck.id}>
                          {deck.name} ({deck.cards.length} 題)
                        </option>
                      ))}
                    </optgroup>
                  )}

                  {formBuiltinDecks.length > 0 && (
                    <optgroup label={`字形題庫 CSV (${formBuiltinDecks.length} 組)`}>
                      {formBuiltinDecks.map((deck) => (
                        <option key={deck.id} value={deck.id}>
                          {deck.name} ({deck.cards.length} 題)
                        </option>
                      ))}
                    </optgroup>
                  )}

                  {wrongCards.length > 0 && (
                    <optgroup label="個人弱點加強">
                      <option value={WRONG_BOOK_DECK_ID}>
                        我的錯題本 ({wrongCards.length} 題)
                      </option>
                    </optgroup>
                  )}

                  {localDecks.length > 0 && (
                    <optgroup label={`本機匯入題庫 (${localDecks.length} 組)`}>
                      {localDecks.map((deck) => (
                        <option key={deck.id} value={deck.id}>
                          {deck.name} ({deck.cards.length} 題)
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* 題型篩選 */}
                <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs font-bold">
                  {(
                    [
                      { key: 'all', label: '全部' },
                      { key: 'sound', label: '只練字音' },
                      { key: 'form', label: '只練字形' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      onClick={() => setKindFilter(tab.key)}
                      className={`px-2.5 py-1.5 rounded-md transition-colors ${
                        kindFilter === tab.key
                          ? 'bg-white text-indigo-600 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleRandomDeck}
                    className="flex items-center gap-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-xs active:scale-95"
                  >
                    <Shuffle size={15} /> 隨機換一組
                  </button>
                  <button
                    onClick={() => setShowInfo(true)}
                    className="text-slate-400 hover:text-indigo-600 bg-slate-50 border border-slate-200 p-2 rounded-xl"
                    title="操作與快捷鍵說明"
                  >
                    <Info size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* 模式 1：4 選 1 測驗刷題                                       */}
        {/* ============================================================ */}
        {currentView === 'quiz' && (
          <div className="w-full max-w-xl flex flex-col items-center">
            {activeDeckCards.length === 0 ? (
              <div className="w-full bg-white p-10 rounded-3xl shadow-sm border border-slate-200 text-center text-slate-500">
                <BookOpen size={42} className="mx-auto mb-3 opacity-40" />
                <p className="font-bold text-slate-700 mb-1">此篩選條件下沒有題目</p>
                <p className="text-sm mb-4">
                  請切換上方的「全部 / 只練字音 / 只練字形」或選擇其他題庫。
                </p>
                {kindFilter !== 'all' && (
                  <button
                    onClick={() => setKindFilter('all')}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-bold"
                  >
                    顯示此題庫全部題目
                  </button>
                )}
              </div>
            ) : quizQueue.length === 0 ? (
              <div className="bg-white p-10 rounded-3xl shadow-xl w-full text-center border border-slate-100">
                <div className="w-20 h-20 bg-amber-100 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner">
                  <Trophy size={42} />
                </div>
                <h2 className="text-2xl font-bold mb-2 text-slate-800">本組測驗通關！</h2>
                <p className="text-slate-500 mb-6 text-sm">
                  答錯的題目也已經全部複習過關了
                </p>

                <div className="bg-slate-50 p-5 rounded-2xl mb-6 space-y-2.5 border border-slate-100 text-left text-sm">
                  <div className="flex justify-between">
                    <span className="text-emerald-600 font-medium">答對次數</span>
                    <span className="font-bold text-slate-700">{quizStats.correct} 次</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-rose-500 font-medium">答錯重練次數</span>
                    <span className="font-bold text-slate-700">{quizStats.wrong} 次</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2.5">
                    <span className="text-indigo-600 font-medium">正確率</span>
                    <span className="font-bold text-slate-700">
                      {quizStats.correct + quizStats.wrong > 0
                        ? Math.round(
                            (quizStats.correct / (quizStats.correct + quizStats.wrong)) * 100
                          )
                        : 100}
                      %
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    onClick={() => resetSessionWithCards(activeDeckCards)}
                    className="flex-1 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 py-3.5 px-4 rounded-xl font-bold transition-colors"
                  >
                    <RefreshCw size={18} className="mr-2" /> 再刷一次
                  </button>
                  <button
                    onClick={handleRandomDeck}
                    className="flex-1 flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 px-4 rounded-xl font-bold transition-colors shadow-md"
                  >
                    <Shuffle size={18} className="mr-2" /> 隨機換下一組
                  </button>
                </div>
              </div>
            ) : (
              currentQuizCard && (
                <div className="w-full flex flex-col items-center">
                  {/* 進度列 */}
                  <div className="w-full flex items-center gap-3 mb-4 px-1">
                    <span className="flex-shrink-0 text-sm font-bold text-slate-600 font-mono">
                      剩餘 {quizQueue.length} / {quizTotalCount}
                    </span>
                    <div className="flex-1 bg-slate-200 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-indigo-500 h-full transition-all duration-300"
                        style={{
                          width: `${
                            quizTotalCount > 0
                              ? ((quizTotalCount - quizQueue.length) / quizTotalCount) * 100
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                        ✓ {quizStats.correct}
                      </span>
                      <span className="text-rose-500 bg-rose-50 px-2 py-0.5 rounded">
                        ✗ {quizStats.wrong}
                      </span>
                    </div>
                  </div>

                  {/* 題目主卡片 */}
                  <div className="w-full bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden">
                    <div className="p-6 sm:p-8 flex flex-col items-center">
                      {/* 題型與標籤列 */}
                      <div className="w-full flex items-center justify-between gap-2 mb-6">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`text-xs font-extrabold px-2.5 py-1 rounded-full ${
                              currentQuizCard.kind === 'sound'
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {currentQuizCard.kind === 'sound' ? '考字音' : '考字形'}
                          </span>
                          {currentQuizCard.tags?.map((tag) => (
                            <span
                              key={tag}
                              className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-500"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>

                        <button
                          onClick={() => speak(currentQuizCard.word)}
                          className="p-2 text-indigo-500 hover:bg-indigo-50 rounded-full transition-colors"
                          title="朗讀詞語"
                        >
                          <Volume2 size={20} />
                        </button>
                      </div>

                      {/* 題目提示說明 */}
                      <p className="text-xs sm:text-sm font-medium text-slate-400 mb-5">
                        {currentQuizCard.kind === 'sound'
                          ? '請選出標示國字的正確讀音（教育部標準音）'
                          : '請依注音與詞義，選出空格處正確的國字'}
                      </p>

                      {/* 大字標楷詞語 */}
                      <div className="mb-8">
                        {renderPromptWord(currentQuizCard, selectedOption !== null)}
                      </div>

                      {/* 4 選 1 選項按鈕 */}
                      <div className="w-full grid grid-cols-2 gap-3">
                        {quizOptions.map((opt, idx) => {
                          const isAnswered = selectedOption !== null;
                          const isSelected = selectedOption === opt;
                          const isCorrectOption = opt === currentQuizCard.answer;

                          let btnStyle =
                            'bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 border-slate-200 text-slate-800';
                          if (isAnswered) {
                            if (isCorrectOption) {
                              btnStyle =
                                'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-200';
                            } else if (isSelected) {
                              btnStyle =
                                'bg-rose-50 border-rose-400 text-rose-700 ring-2 ring-rose-200';
                            } else {
                              btnStyle = 'bg-slate-50 border-slate-100 text-slate-300';
                            }
                          }

                          return (
                            <button
                              key={opt}
                              onClick={() => handleSelectOption(opt)}
                              disabled={isAnswered}
                              className={`relative py-4 px-3 rounded-2xl border-2 transition-all flex items-center justify-center gap-2 active:scale-[0.98] ${btnStyle}`}
                            >
                              <span className="absolute top-2 left-2.5 text-[11px] font-mono text-slate-400">
                                {idx + 1}
                              </span>
                              <span
                                className={
                                  currentQuizCard.kind === 'form'
                                    ? 'font-kai text-4xl font-semibold leading-none'
                                    : 'text-xl sm:text-2xl font-bold tracking-wider'
                                }
                              >
                                {opt}
                              </span>
                              {isAnswered && isCorrectOption && (
                                <CheckCircle2
                                  size={20}
                                  className="text-emerald-600 absolute right-3"
                                />
                              )}
                              {isAnswered && isSelected && !isCorrectOption && (
                                <XCircle size={20} className="text-rose-500 absolute right-3" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* 答題解析區塊 */}
                      {selectedOption !== null && (
                        <div
                          className={`w-full mt-6 p-4 rounded-2xl border text-left space-y-2 ${
                            selectedOption === currentQuizCard.answer
                              ? 'bg-emerald-50/70 border-emerald-200'
                              : 'bg-rose-50/70 border-rose-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-sm font-extrabold flex items-center gap-1.5 ${
                                selectedOption === currentQuizCard.answer
                                  ? 'text-emerald-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {selectedOption === currentQuizCard.answer ? (
                                <>
                                  <CheckCircle2 size={17} /> 答對了！
                                </>
                              ) : (
                                <>
                                  <XCircle size={17} /> 答錯了（已加入本輪重練與錯題本）
                                </>
                              )}
                            </span>
                            <span className="text-xs font-bold text-slate-600 bg-white/80 px-2 py-0.5 rounded-md border border-slate-200">
                              {currentQuizCard.targetChar}：{currentQuizCard.zhuyin}
                            </span>
                          </div>

                          <p className="text-sm text-slate-700 leading-relaxed">
                            {currentQuizCard.explanation}
                          </p>

                          {currentQuizCard.contrast && (
                            <p className="text-xs font-bold text-indigo-700 bg-indigo-50/80 px-3 py-1.5 rounded-lg inline-block">
                              對照記憶：{currentQuizCard.contrast}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* 底部下一題按鈕 */}
                    {selectedOption !== null && (
                      <button
                        onClick={handleNextQuizCard}
                        className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-base transition-colors flex items-center justify-center gap-2"
                      >
                        下一題
                        <kbd className="text-xs font-mono bg-indigo-500 px-1.5 py-0.5 rounded">
                          Enter
                        </kbd>
                      </button>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* 模式 2：翻卡 SRS 複習                                         */}
        {/* ============================================================ */}
        {currentView === 'srs' && (
          <div className="w-full max-w-xl flex flex-col items-center">
            {activeDeckCards.length === 0 ? (
              <div className="w-full bg-white p-10 rounded-3xl shadow-sm border border-slate-200 text-center text-slate-500">
                <BookOpen size={42} className="mx-auto mb-3 opacity-40" />
                <p className="font-bold text-slate-700">此篩選條件下沒有卡片</p>
              </div>
            ) : srsQueue.length === 0 ? (
              <div className="bg-white p-10 rounded-3xl shadow-xl w-full text-center border border-slate-100">
                <div className="w-20 h-20 bg-amber-100 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-5">
                  <Trophy size={42} />
                </div>
                <h2 className="text-2xl font-bold mb-2 text-slate-800">本組翻卡複習完成！</h2>
                <p className="text-slate-500 mb-6 text-sm">所有字音字形卡片都已標記為 Easy</p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    onClick={() => resetSessionWithCards(activeDeckCards)}
                    className="flex-1 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 py-3.5 px-4 rounded-xl font-bold"
                  >
                    <RefreshCw size={18} className="mr-2" /> 重新複習
                  </button>
                  <button
                    onClick={handleRandomDeck}
                    className="flex-1 flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 px-4 rounded-xl font-bold"
                  >
                    <Shuffle size={18} className="mr-2" /> 隨機換下一組
                  </button>
                </div>
              </div>
            ) : (
              currentSrsCard && (
                <div className="w-full flex flex-col items-center">
                  {/* 進度列 */}
                  <div className="w-full flex items-center gap-2 md:gap-3 mb-4 px-1">
                    <span className="flex-shrink-0 text-sm font-bold text-slate-600 font-mono">
                      {srsQueue.length} / {activeDeckCards.length}
                    </span>
                    <div className="flex-shrink-0 flex items-center gap-1">
                      <span className="text-red-500 bg-red-50 px-1.5 py-0.5 rounded text-xs font-bold">
                        {srsStats.again}
                      </span>
                      <span className="text-orange-500 bg-orange-50 px-1.5 py-0.5 rounded text-xs font-bold">
                        {srsStats.hard}
                      </span>
                      <span className="text-green-600 bg-green-50 px-1.5 py-0.5 rounded text-xs font-bold">
                        {srsStats.good}
                      </span>
                      <span className="text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded text-xs font-bold">
                        {srsStats.easy}
                      </span>
                    </div>
                    <div className="flex-1 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-indigo-500 h-full transition-all duration-300"
                        style={{
                          width: `${
                            ((activeDeckCards.length - srsQueue.length) /
                              activeDeckCards.length) *
                            100
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* 翻卡主體 */}
                  <div
                    onClick={() => !isFlipped && setIsFlipped(true)}
                    className={`relative w-full bg-white rounded-3xl shadow-xl border border-slate-100 min-h-[420px] flex flex-col overflow-hidden transition-shadow ${
                      !isFlipped ? 'cursor-pointer hover:shadow-2xl' : ''
                    }`}
                  >
                    {!isFlipped ? (
                      <div className="flex-1 flex flex-col items-center justify-center p-8 relative">
                        <span
                          className={`absolute top-6 left-6 text-xs font-extrabold px-3 py-1 rounded-full ${
                            currentSrsCard.kind === 'sound'
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {currentSrsCard.kind === 'sound' ? '字音記憶卡' : '字形記憶卡'}
                        </span>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            speak(currentSrsCard.word);
                          }}
                          className="absolute top-5 right-5 p-2.5 text-indigo-500 hover:bg-indigo-50 rounded-full transition-colors"
                          title="朗讀詞語"
                        >
                          <Volume2 size={24} />
                        </button>

                        <div className="mb-4">{renderPromptWord(currentSrsCard, false)}</div>

                        <p className="text-sm text-slate-400">
                          {currentSrsCard.kind === 'sound'
                            ? '想一想：標示字的正確讀音是？'
                            : '想一想：空格處該寫哪一個國字？'}
                        </p>

                        <p className="absolute bottom-6 text-slate-400 text-xs sm:text-sm tracking-widest flex items-center gap-2 opacity-75">
                          <RotateCcw size={14} /> 點擊卡片或按{' '}
                          <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 text-[10px] font-mono">
                            Space
                          </kbd>{' '}
                          翻面看解析
                        </p>
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col bg-slate-800 text-slate-50">
                        <div className="px-6 py-4 bg-slate-900/70 border-b border-slate-700/70 flex items-center justify-between">
                          <div className="flex items-baseline gap-3">
                            <span className="font-kai text-3xl font-semibold text-white tracking-wider">
                              {currentSrsCard.word}
                            </span>
                            <span className="text-sm font-bold text-indigo-300">
                              {currentSrsCard.targetChar}：{currentSrsCard.zhuyin}
                            </span>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              speak(currentSrsCard.word);
                            }}
                            className="p-1.5 text-indigo-300 hover:bg-slate-700 rounded-full"
                          >
                            <Volume2 size={18} />
                          </button>
                        </div>

                        <div className="flex-1 p-6 space-y-4">
                          <div className="bg-slate-700/50 rounded-2xl p-4">
                            <span className="text-xs font-bold uppercase tracking-wider text-indigo-300 block mb-1">
                              辨析重點
                            </span>
                            <p className="text-slate-100 text-sm sm:text-base leading-relaxed">
                              {currentSrsCard.explanation}
                            </p>
                          </div>

                          {currentSrsCard.contrast && (
                            <div className="bg-indigo-500/15 border border-indigo-400/30 rounded-2xl p-3.5">
                              <span className="text-xs font-bold text-indigo-300 block mb-1">
                                對照記憶
                              </span>
                              <p className="text-indigo-100 text-sm font-semibold">
                                {currentSrsCard.contrast}
                              </p>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-xs text-slate-400">常見混淆項：</span>
                            {currentSrsCard.options.map((opt) => (
                              <span
                                key={opt}
                                className={`text-xs px-2.5 py-1 rounded-full border ${
                                  opt === currentSrsCard.answer
                                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40 font-bold'
                                    : 'bg-slate-700/60 text-slate-300 border-slate-600'
                                }`}
                              >
                                {opt}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* 底部 SRS 評分按鈕 */}
                        <div className="p-3.5 bg-slate-900 border-t border-slate-700/60">
                          <div className="grid grid-cols-4 gap-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                processSRS('again');
                              }}
                              className="py-3 rounded-xl bg-slate-800 text-red-400 hover:bg-red-500/10 border border-slate-700 font-bold text-sm"
                            >
                              Again
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                processSRS('hard');
                              }}
                              className="py-3 rounded-xl bg-slate-800 text-orange-400 hover:bg-orange-500/10 border border-slate-700 font-bold text-sm"
                            >
                              Hard
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                processSRS('good');
                              }}
                              className="py-3 rounded-xl bg-slate-800 text-green-400 hover:bg-green-500/10 border border-slate-700 font-bold text-sm"
                            >
                              Good
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                processSRS('easy');
                              }}
                              className="py-3 rounded-xl bg-slate-800 text-blue-400 hover:bg-blue-500/10 border border-slate-700 font-bold text-sm"
                            >
                              Easy
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* 模式 3：題庫管理（內建題庫清單 + 錯題本 + 本機 CSV 匯入）       */}
        {/* ============================================================ */}
        {currentView === 'decks' && (
          <div className="w-full max-w-xl space-y-5">
            {/* 錯題本管理 */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <AlertCircle size={18} className="text-rose-500" />
                  我的錯題本（{wrongCards.length} 題）
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  測驗答錯會自動收入這裡；在錯題本模式答對後會自動移出。
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  disabled={wrongCards.length === 0}
                  onClick={() => {
                    setKindFilter('all');
                    setSelectedDeckId(WRONG_BOOK_DECK_ID);
                    setCurrentView('quiz');
                  }}
                  className="bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-colors"
                >
                  開始複習
                </button>
                {wrongCards.length > 0 && (
                  <button
                    onClick={() => setWrongCardIds([])}
                    className="text-xs text-slate-400 hover:text-rose-500 px-2 py-2"
                    title="清空錯題本"
                  >
                    清空
                  </button>
                )}
              </div>
            </div>

            {/* 內建精選題庫（自動載入自 src/data/zhuyin-form/*.csv） */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-5">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <BookOpen size={18} className="text-indigo-500" />
                  內建 CSV 題庫（共 {allBuiltinCards.length} 題：字音 {totalSoundCount} ＋ 字形 {totalFormCount}）
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  自動讀取 <code className="bg-slate-100 px-1.5 py-0.5 rounded">src/data/zhuyin-form/*.csv</code>，日後只要放入新 CSV 檔即可自動新增題庫。
                </p>
              </div>

              {[
                { title: '字音題庫 (.csv)', badgeClass: 'bg-indigo-100 text-indigo-700', decks: soundBuiltinDecks },
                { title: '字形題庫 (.csv)', badgeClass: 'bg-amber-100 text-amber-800', decks: formBuiltinDecks },
                ...(mixedBuiltinDecks.length > 0
                  ? [{ title: '綜合題庫 (.csv)', badgeClass: 'bg-emerald-100 text-emerald-700', decks: mixedBuiltinDecks }]
                  : []),
              ].map((group) => (
                <div key={group.title}>
                  <h4 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-2">
                    {group.title}
                  </h4>
                  <ul className="space-y-2">
                    {group.decks.map((deck) => (
                      <li
                        key={deck.id}
                        className={`p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                          selectedDeckId === deck.id
                            ? 'bg-indigo-50/60 border-indigo-200'
                            : 'border-slate-100 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-800 text-sm">{deck.name}</span>
                            {deck.sourceLabel && (
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${group.badgeClass}`}
                              >
                                {deck.sourceLabel}
                              </span>
                            )}
                          </div>
                          {deck.fileName && (
                            <p className="text-[11px] font-mono text-slate-400 mt-1 truncate">
                              {deck.fileName}
                            </p>
                          )}
                        </div>
                        <button
                          onClick={() => {
                            setKindFilter('all');
                            setSelectedDeckId(deck.id);
                            setCurrentView('quiz');
                          }}
                          className="flex-shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3 py-2 rounded-lg"
                        >
                          練習 ({deck.cards.length})
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* 本機 CSV 匯入 */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <FileUp size={18} className="text-indigo-500" />
                  匯入自訂 CSV 題庫（存於本機瀏覽器）
                </h3>
                <button
                  onClick={handleDownloadTemplate}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg"
                >
                  <Download size={14} /> 下載範本
                </button>
              </div>
              <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                支援欄位：<code className="bg-slate-100 px-1 rounded">kind</code>（sound/form）、
                <code className="bg-slate-100 px-1 rounded">word</code>、
                <code className="bg-slate-100 px-1 rounded">targetChar</code>、
                <code className="bg-slate-100 px-1 rounded">zhuyin</code>、
                <code className="bg-slate-100 px-1 rounded">options</code>（以{' '}
                <code className="bg-slate-100 px-1 rounded">|</code> 分隔）、
                <code className="bg-slate-100 px-1 rounded">explanation</code>、
                <code className="bg-slate-100 px-1 rounded">contrast</code>
              </p>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-900 text-white py-3 px-4 rounded-xl text-sm font-bold transition-colors"
              >
                <FileUp size={18} /> 選擇 CSV 檔案匯入（可多選）
              </button>
              <input
                type="file"
                multiple
                accept=".csv"
                ref={fileInputRef}
                onChange={handleImportLocalCSV}
                className="hidden"
              />

              {uploadMessage && (
                <div
                  className={`mt-3 p-3 rounded-xl text-xs font-medium ${
                    uploadMessage.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {uploadMessage.text}
                </div>
              )}

              {localDecks.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {localDecks.map((deck) => (
                    <li
                      key={deck.id}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-100 hover:bg-slate-50 text-sm"
                    >
                      <button
                        onClick={() => {
                          setKindFilter('all');
                          setSelectedDeckId(deck.id);
                          setCurrentView('quiz');
                        }}
                        className="flex-1 text-left font-bold text-slate-700 truncate pr-2"
                      >
                        {deck.name}
                        <span className="text-xs font-normal text-slate-400 ml-2">
                          ({deck.cards.length} 題)
                        </span>
                      </button>
                      <button
                        onClick={() => {
                          setLocalDecks((prev) => prev.filter((d) => d.id !== deck.id));
                          if (selectedDeckId === deck.id) {
                            setSelectedDeckId(BUILTIN_ZHUYIN_FORM_DECKS[0].id);
                          }
                        }}
                        className="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg"
                        title="刪除此本機題庫"
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </main>

      {/* 操作說明 Modal */}
      {showInfo && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex justify-between items-center p-5 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Info size={20} className="text-indigo-600" />
                字音字形操作說明
              </h3>
              <button
                onClick={() => setShowInfo(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 space-y-3 text-sm text-slate-600">
              <p className="leading-relaxed">
                內建 {BUILTIN_ZHUYIN_FORM_DECKS.length} 組 CSV 共 {allBuiltinCards.length}{' '}
                題（字音 {totalSoundCount} ＋ 字形 {totalFormCount}），支援「4 選 1 測驗刷題」與「翻卡 SRS」雙模式。
              </p>
              <ul className="space-y-2 pt-1">
                <li>
                  <kbd className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs mr-2">
                    1 ~ 4
                  </kbd>
                  測驗模式快速選擇選項；翻卡模式翻面後評分（Again / Hard / Good / Easy）
                </li>
                <li>
                  <kbd className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs mr-2">
                    Enter / Space
                  </kbd>
                  測驗答題後進入下一題；翻卡模式按 Space 翻面、Enter 朗讀
                </li>
                <li>
                  <strong>錯題自動強化</strong>：測驗答錯會在本輪幾題後重考，並自動收入「我的錯題本」。
                </li>
              </ul>
            </div>
            <div className="p-4 border-t border-slate-100 bg-slate-50">
              <button
                onClick={() => setShowInfo(false)}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl font-bold"
              >
                我知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ZhuyinForm;
