import React, { useState, useEffect, useCallback, useMemo, useRef, type ChangeEvent } from 'react';
import { Upload, Volume2, RotateCcw, BookOpen, RefreshCw, Trophy, Info, X, Database, Play, CheckCircle, Trash2, Lock, Cloud, Folder, FileUp, Edit3, Shuffle } from 'lucide-react';

// Firebase imports (使用集中管理的 App A 實例)
import { signInWithCustomToken, signInAnonymously, onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, setDoc, addDoc, getDocs, onSnapshot, deleteDoc } from 'firebase/firestore';
import { appA, authA as auth, dbA as db } from '../firebase';

// 全域變數宣告 (用於處理外部注入的設定)
declare global {
  const __firebase_config: string | undefined;
  const __initial_auth_token: string | undefined;
}

/** * 型別定義 (Type Safety)
 */
interface BackLine {
  text: string;
  isExample: boolean;
}

interface Card {
  front: string;
  backLines: BackLine[];
  exampleEng: string;
}

interface Deck {
  id: string;
  name: string;
  count: number;
  uploadedAt: string;
  uploaderId: string;
}

interface Stats {
  again: number;
  hard: number;
  good: number;
  easy: number;
}

interface QuizStats {
  easy: number;
  hard: number;
  again: number;
}

interface UploadProgress {
  fileIndex: number;
  totalFiles: number;
  currentFileName: string;
  cardIndex: number;
  totalCards: number;
}

interface UploadMessage {
  type: 'success' | 'error';
  text: string;
}

type DeckCategory = 'all' | 'exam' | 'extra';

const EXAM_KEYWORD = '國中會考';
const isExamDeck = (deck: Deck): boolean => deck.name.includes(EXAM_KEYWORD);
const getCategoryLabel = (category: DeckCategory): string =>
  category === 'exam' ? '國中會考' : category === 'extra' ? '課外補充' : '全部';

const appId = "b66e3029e9cb-app.jsx-975";

/**
 * 工具函式 (Utilities)
 */
const levenshtein = (s: string, t: string): number => {
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  const arr: number[][] = [];
  for (let i = 0; i <= t.length; i++) {
    arr[i] = [i];
    for (let j = 1; j <= s.length; j++) {
      arr[i][j] = i === 0 ? j : Math.min(
        arr[i - 1][j] + 1,
        arr[i][j - 1] + 1,
        arr[i - 1][j - 1] + (s[j - 1] === t[i - 1] ? 0 : 1)
      );
    }
  }
  return arr[t.length][s.length];
};

const getHint = (word: string): string => {
  if (!word) return '';
  return word.split(' ').map(w => {
    if (w.length <= 1) return w;
    return w[0] + ' _'.repeat(w.length - 1);
  }).join('   ');
};

const extractChinese = (text: string): string => {
  if (!text) return '無中文解釋';
  let cleanedText = text.replace(/[\(（].*?[\)）]/g, '');
  cleanedText = cleanedText.replace(/[a-zA-Z]/g, '');
  cleanedText = cleanedText.trim();
  return cleanedText || '無中文解釋'; 
};

// Wikipedia 縮圖查詢設定與記憶體快取（避免重複查詢同一個單字）
const WIKI_THUMB_SIZE = 400;
const wikiImageCache = new Map<string, string | null>();
const wikiPendingRequests = new Map<string, Promise<string | null>>();

const cleanWordForImage = (raw: string): string => {
  return raw.replace(/[\(（].*?[\)）]/g, '').trim();
};

const fetchWikiThumbnail = (rawWord: string): Promise<string | null> => {
  const cleaned = cleanWordForImage(rawWord);
  if (!cleaned) return Promise.resolve(null);
  const cacheKey = cleaned.toLowerCase();

  if (wikiImageCache.has(cacheKey)) {
    return Promise.resolve(wikiImageCache.get(cacheKey) ?? null);
  }

  const pending = wikiPendingRequests.get(cacheKey);
  if (pending) return pending;

  const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(cleaned)}&prop=pageimages&format=json&pithumbsize=${WIKI_THUMB_SIZE}&redirects=1&origin=*`;

  const promise = fetch(url)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const pages = data?.query?.pages;
      if (!pages || typeof pages !== 'object') {
        wikiImageCache.set(cacheKey, null);
        return null;
      }
      const firstPage = Object.values(pages)[0] as { thumbnail?: { source?: string } } | undefined;
      const src = firstPage?.thumbnail?.source ?? null;
      wikiImageCache.set(cacheKey, src);
      return src;
    })
    .catch(() => {
      wikiImageCache.set(cacheKey, null);
      return null;
    })
    .finally(() => {
      wikiPendingRequests.delete(cacheKey);
    });

  wikiPendingRequests.set(cacheKey, promise);
  return promise;
};

/**
 * 拆分子組件 (Component Extraction)
 */

const Navigation: React.FC<{
  currentView: string;
  setCurrentView: (view: 'learner' | 'uploader' | 'quiz') => void;
  quizInputRef: React.RefObject<HTMLInputElement | null>;
}> = ({ currentView, setCurrentView, quizInputRef }) => (
  <div className="w-full max-w-xl mb-4">
    <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200/60 w-full">
      <button
        onClick={() => setCurrentView('learner')}
        className={`flex-1 py-1.5 sm:py-2 rounded-lg text-sm sm:text-base font-bold transition-all duration-200 flex items-center justify-center gap-1.5 whitespace-nowrap ${
          currentView === 'learner' ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/50' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
        }`}
      >
        <Play size={16} /> 學習
      </button>
      <button
        onClick={() => { setCurrentView('quiz'); setTimeout(() => quizInputRef.current?.focus(), 100); }}
        className={`flex-1 py-1.5 sm:py-2 rounded-lg text-sm sm:text-base font-bold transition-all duration-200 flex items-center justify-center gap-1.5 whitespace-nowrap ${
          currentView === 'quiz' ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/50' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
        }`}
      >
        <Edit3 size={16} /> 測驗
      </button>
      <button
        onClick={() => setCurrentView('uploader')}
        className={`flex-1 py-1.5 sm:py-2 rounded-lg text-sm sm:text-base font-bold transition-all duration-200 flex items-center justify-center gap-1.5 whitespace-nowrap ${
          currentView === 'uploader' ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/50' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
        }`}
      >
        <Upload size={16} /> 管理
      </button>
    </div>
  </div>
);

const DeckSelector: React.FC<{
  learnerMode: 'cloud' | 'local';
  setLearnerMode: (mode: 'cloud' | 'local') => void;
  authError: string | null;
  totalCloudDeckCount: number;
  examDeckCount: number;
  extraDeckCount: number;
  deckCategory: DeckCategory;
  onCategoryChange: (category: DeckCategory) => void;
  filteredDecks: Deck[];
  selectedDeckId: string;
  setSelectedDeckId: (id: string) => void;
  onRandomDeck: () => void;
  localFileName: string;
  localFileInputRef: React.RefObject<HTMLInputElement | null>;
  handleLocalFileUpload: (e: ChangeEvent<HTMLInputElement>) => void;
}> = ({
  learnerMode,
  setLearnerMode,
  authError,
  totalCloudDeckCount,
  examDeckCount,
  extraDeckCount,
  deckCategory,
  onCategoryChange,
  filteredDecks,
  selectedDeckId,
  setSelectedDeckId,
  onRandomDeck,
  localFileName,
  localFileInputRef,
  handleLocalFileUpload,
}) => {
  const categoryLabel = getCategoryLabel(deckCategory);
  const categoryTabs: { key: DeckCategory; label: string; count: number }[] = [
    { key: 'all', label: '全部', count: totalCloudDeckCount },
    { key: 'exam', label: '國中會考', count: examDeckCount },
    { key: 'extra', label: '課外補充', count: extraDeckCount },
  ];

  return (
    <div className="w-full max-w-xl mb-6 bg-white p-4 md:p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col gap-3.5">
      <div className="flex bg-slate-100 p-1 rounded-lg w-full sm:w-fit mx-auto">
        <button
          onClick={() => setLearnerMode('cloud')}
          className={`flex-1 sm:flex-none px-6 py-2 rounded-md text-sm font-bold transition-all flex items-center justify-center gap-2 ${
            learnerMode === 'cloud' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Cloud size={18} /> 雲端題庫
        </button>
        <button
          onClick={() => setLearnerMode('local')}
          className={`flex-1 sm:flex-none px-6 py-2 rounded-md text-sm font-bold transition-all flex items-center justify-center gap-2 ${
            learnerMode === 'local' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Folder size={18} /> 單機字庫
        </button>
      </div>

      {learnerMode === 'cloud' ? (
        authError ? (
          <div className="flex-1 text-sm text-red-600 bg-red-50 p-4 rounded-lg border border-red-200 text-left w-full whitespace-pre-wrap">
            <strong className="flex items-center gap-1 mb-2"><Info size={16}/> 雲端連線失敗</strong>
            {authError}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {/* 題庫分類切換：全部 / 國中會考 / 課外補充 */}
            <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
              {categoryTabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => onCategoryChange(tab.key)}
                  className={`py-2 px-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                    deckCategory === tab.key
                      ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/60'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                      deckCategory === tab.key
                        ? 'bg-indigo-50 text-indigo-600'
                        : 'bg-slate-200/70 text-slate-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            {/* 下拉選單 */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <label className="text-sm font-bold text-slate-500 whitespace-nowrap">選擇雲端題庫：</label>
              {totalCloudDeckCount === 0 ? (
                <div className="flex-1 text-sm text-amber-600 bg-amber-50 p-2.5 rounded-lg border border-amber-200 text-center w-full">
                  資料庫尚無題庫，請先前往「管理題庫」上傳。
                </div>
              ) : filteredDecks.length > 0 ? (
                <select 
                  value={selectedDeckId}
                  onChange={(e) => setSelectedDeckId(e.target.value)}
                  className="flex-1 bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block w-full p-2.5 outline-none transition-colors"
                >
                  {filteredDecks.map(deck => (
                    <option key={deck.id} value={deck.id}>
                      {deck.name} ({deck.count} 字)
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex-1 text-sm text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-center w-full">
                  「{categoryLabel}」分類目前尚無題庫，請切換其他分類查看。
                </div>
              )}
            </div>

            {/* 隨機選題庫按鈕 */}
            <button
              onClick={onRandomDeck}
              disabled={filteredDecks.length === 0}
              className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:from-slate-300 disabled:to-slate-300 disabled:cursor-not-allowed text-white py-2.5 px-4 rounded-xl text-sm font-bold transition-all shadow-sm hover:shadow active:scale-95"
              title={`從「${categoryLabel}」題庫中隨機挑選一組開始練習`}
            >
              <Shuffle size={16} />
              隨機選一組練習（{categoryLabel}）
            </button>
          </div>
        )
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <div className="flex-1 text-sm text-slate-600 truncate w-full text-center sm:text-left">
            {localFileName ? `目前單機檔案：${localFileName}` : '尚未選擇單機 CSV 檔案'}
          </div>
          <button 
            onClick={() => localFileInputRef.current?.click()}
            className="w-full sm:w-auto flex items-center justify-center bg-indigo-100 hover:bg-indigo-200 text-indigo-700 py-2 px-4 rounded-lg font-medium transition-colors flex-shrink-0"
          >
            <Upload size={16} className="mr-2" /> 匯入本機檔案
          </button>
          <input type="file" accept=".csv" ref={localFileInputRef} onChange={handleLocalFileUpload} className="hidden" />
        </div>
      )}
    </div>
  );
};

const InfoModal: React.FC<{ setShowInfo: (val: boolean) => void }> = ({ setShowInfo }) => (
  <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
      <div className="flex justify-between items-center p-5 border-b border-slate-100 bg-slate-50">
        <h3 className="font-bold text-slate-800 flex items-center gap-2"><Info size={20} className="text-indigo-600" />操作說明</h3>
        <button onClick={() => setShowInfo(false)} className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full"><X size={18} /></button>
      </div>
      <div className="p-6">
        <p className="text-sm text-slate-600 leading-relaxed mb-4">這是一個雲端資料庫版本的單字卡。所有資料都會存在資料庫中。</p>
        <ul className="text-sm text-slate-600 space-y-2">
          <li><kbd className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs mr-2">Space</kbd>卡片翻面</li>
          <li><kbd className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs mr-2">Enter</kbd>語音朗讀(學習) / 送出答案(測驗)</li>
          <li><kbd className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs mr-2">1~4</kbd>對應 Again 到 Easy (學習模式)</li>
        </ul>
      </div>
      <div className="p-4 border-t border-slate-100 bg-slate-50">
        <button onClick={() => setShowInfo(false)} className="w-full bg-indigo-600 text-white py-2.5 rounded-xl font-medium">我知道了</button>
      </div>
    </div>
  </div>
);

const DeleteModal: React.FC<{
  deckToDelete: Deck;
  passwordInput: string;
  setPasswordInput: (val: string) => void;
  deleteError: string;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({ deckToDelete, passwordInput, setPasswordInput, deleteError, isDeleting, onCancel, onConfirm }) => (
  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200">
      <div className="p-6 text-center">
        <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
          <Trash2 size={28} />
        </div>
        <h3 className="text-lg font-bold text-slate-800 mb-2">確定要刪除題庫嗎？</h3>
        <p className="text-sm text-slate-500 mb-6">
          即將刪除 <span className="font-bold text-slate-700">「{deckToDelete.name}」</span> ({deckToDelete.count} 張卡片)。此動作無法復原。
        </p>
        
        <div className="relative mb-2">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Lock size={16} className="text-slate-400" />
          </div>
          <input
            type="password"
            placeholder="請輸入管理密碼"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition-all"
            autoFocus
            onKeyDown={(e) => { if (e.key === 'Enter') onConfirm(); }}
          />
        </div>
        {deleteError && <p className="text-red-500 text-xs text-left mb-4 pl-1">{deleteError}</p>}
      </div>
      
      <div className="flex border-t border-slate-100 bg-slate-50 p-3 gap-3">
        <button 
          onClick={onCancel}
          className="flex-1 py-2.5 rounded-xl text-slate-600 font-medium hover:bg-slate-200 transition-colors"
          disabled={isDeleting}
        >
          取消
        </button>
        <button 
          onClick={onConfirm}
          className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-medium shadow-sm transition-colors flex justify-center items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
          disabled={isDeleting}
        >
          {isDeleting ? <RefreshCw size={16} className="animate-spin" /> : '確認刪除'}
        </button>
      </div>
    </div>
  </div>
);

const App = () => {
  // --- 系統共用狀態 ---
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<'learner' | 'uploader' | 'quiz'>('learner');
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // --- 共用學習/測驗題庫選擇狀態 ---
  const [learnerMode, setLearnerMode] = useState<'cloud' | 'local'>('cloud');
  const [localFileName, setLocalFileName] = useState('');
  const [availableDecks, setAvailableDecks] = useState<Deck[]>([]);
  const [deckCategory, setDeckCategory] = useState<DeckCategory>('exam');
  const [selectedDeckId, setSelectedDeckId] = useState('');
  const [cards, setCards] = useState<Card[]>([]);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [randomToast, setRandomToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const loadRequestIdRef = useRef(0);

  // --- 學習端 (App 2) 狀態 ---
  const [reviewQueue, setReviewQueue] = useState<Card[]>([]);
  const [isFlipped, setIsFlipped] = useState(false);
  const [currentImageUrl, setCurrentImageUrl] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats>({ again: 0, hard: 0, good: 0, easy: 0 });
  const [showInfo, setShowInfo] = useState(false);

  // --- 測驗端 (App 3) 狀態 ---
  const [quizQueue, setQuizQueue] = useState<Card[]>([]);
  const [quizStats, setQuizStats] = useState<QuizStats>({ easy: 0, hard: 0, again: 0 });
  const [quizState, setQuizState] = useState('typing'); // 'typing' 或 'revealed'
  const [quizInput, setQuizInput] = useState('');
  const [quizResult, setQuizResult] = useState<keyof QuizStats>('again');
  const quizInputRef = useRef<HTMLInputElement>(null);

  // --- 上傳端 (App 1) 狀態 ---
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress>({ fileIndex: 0, totalFiles: 0, currentFileName: '', cardIndex: 0, totalCards: 0 });
  const [uploadMessage, setUploadMessage] = useState<UploadMessage | null>(null);
  const batchFileInputRef = useRef<HTMLInputElement>(null);
  const localFileInputRef = useRef<HTMLInputElement>(null);

  // --- 刪除管理狀態 ---
  const [deckToDelete, setDeckToDelete] = useState<Deck | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const envConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config as string) : {};
        const isCustomFirebase = appA.options.projectId && envConfig.projectId && appA.options.projectId !== envConfig.projectId;

        if (!isCustomFirebase && typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token as string);
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        const err = error as any;
        if (err.code === 'auth/configuration-not-found' || err.message.includes('configuration-not-found')) {
          setAuthError("【需要啟用驗證功能】\n您已連線至自訂的 Firebase，但尚未啟用身分驗證。\n👉 請前往 Firebase 控制台 -> Authentication -> Sign-in method 頁籤，啟用「匿名 (Anonymous)」登入功能。\n\n* 在您設定完成前，系統已自動切換至「單機字庫」模式供您使用。");
          setLearnerMode('local'); 
        } else {
          setAuthError(`登入失敗: ${err.message}`);
          setLearnerMode('local');
        }
      } finally {
        setIsLoadingAuth(false);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const indexRef = collection(db, 'artifacts', appId, 'public', 'data', 'deck_index');
    const unsubscribe = onSnapshot(indexRef, (snapshot) => {
      const decks: Deck[] = [];
      snapshot.forEach((doc) => decks.push(doc.data() as Deck));
      decks.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant', { numeric: true }));
      setAvailableDecks(decks);
    }, (error) => {
      console.warn("Failed to fetch decks:", error);
    });
    return () => unsubscribe();
  }, [user]);

  const examDecks = useMemo(
    () => availableDecks.filter((deck) => isExamDeck(deck)),
    [availableDecks]
  );

  const extraDecks = useMemo(
    () => availableDecks.filter((deck) => !isExamDeck(deck)),
    [availableDecks]
  );

  const filteredDecks = useMemo(() => {
    if (deckCategory === 'exam') return examDecks;
    if (deckCategory === 'extra') return extraDecks;
    return availableDecks;
  }, [deckCategory, examDecks, extraDecks, availableDecks]);

  const effectiveSelectedDeckId = useMemo(() => {
    if (filteredDecks.length === 0) return '';
    return filteredDecks.some((deck) => deck.id === selectedDeckId)
      ? selectedDeckId
      : filteredDecks[0].id;
  }, [filteredDecks, selectedDeckId]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleCategoryChange = useCallback((nextCategory: DeckCategory) => {
    setDeckCategory(nextCategory);
    const nextList =
      nextCategory === 'exam'
        ? examDecks
        : nextCategory === 'extra'
        ? extraDecks
        : availableDecks;

    if (nextList.length === 0) {
      setSelectedDeckId('');
      setCards([]);
      setReviewQueue([]);
      setQuizQueue([]);
    } else if (!nextList.some((deck) => deck.id === effectiveSelectedDeckId)) {
      setSelectedDeckId(nextList[0].id);
    }
  }, [examDecks, extraDecks, availableDecks, effectiveSelectedDeckId]);

  const loadDeckCards = useCallback(async (deckId: string) => {
    if (!user || !deckId) return;
    const requestId = ++loadRequestIdRef.current;
    setIsLoadingCards(true);
    setCards([]);
    setReviewQueue([]);
    setQuizQueue([]);
    
    try {
      const cardsRef = collection(db, 'artifacts', appId, 'public', 'data', `cards_${deckId}`);
      const snapshot = await getDocs(cardsRef);
      if (requestId !== loadRequestIdRef.current) return;

      const fetchedCards: Card[] = [];
      snapshot.forEach(doc => fetchedCards.push(doc.data() as Card));
      
      setCards(fetchedCards);
      setReviewQueue([...fetchedCards]);
      setQuizQueue([...fetchedCards]);
      setStats({ again: 0, hard: 0, good: 0, easy: 0 });
      setQuizStats({ easy: 0, hard: 0, again: 0 });
      setQuizState('typing');
      setQuizInput('');
      setIsFlipped(false);
    } catch (error) {
      if (requestId === loadRequestIdRef.current) {
        console.warn("Failed to load cards:", error);
      }
    } finally {
      if (requestId === loadRequestIdRef.current) {
        setIsLoadingCards(false);
      }
    }
  }, [user]);

  useEffect(() => {
    if (effectiveSelectedDeckId && (currentView === 'learner' || currentView === 'quiz') && learnerMode === 'cloud') {
      loadDeckCards(effectiveSelectedDeckId);
    }
  }, [effectiveSelectedDeckId, currentView, learnerMode, loadDeckCards]);

  const handleRandomDeck = useCallback(() => {
    if (learnerMode !== 'cloud' || filteredDecks.length === 0) return;

    const candidates =
      filteredDecks.length > 1
        ? filteredDecks.filter((deck) => deck.id !== effectiveSelectedDeckId)
        : filteredDecks;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];

    if (picked.id === effectiveSelectedDeckId) {
      setReviewQueue([...cards]);
      setQuizQueue([...cards]);
      setStats({ again: 0, hard: 0, good: 0, easy: 0 });
      setQuizStats({ easy: 0, hard: 0, again: 0 });
      setQuizState('typing');
      setQuizInput('');
      setIsFlipped(false);
    } else {
      setSelectedDeckId(picked.id);
    }

    const categoryLabel = getCategoryLabel(deckCategory);
    setRandomToast(`已為您隨機抽選（${categoryLabel}）：${picked.name}`);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setRandomToast(null);
    }, 2800);
  }, [learnerMode, filteredDecks, effectiveSelectedDeckId, cards, deckCategory]);


  const parseCSV = (csvText: string): Card[] => {
    const rows: string[][] = [];
    let row = [];
    let currentString = '';
    let inQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
      const char = csvText[i];
      const nextChar = csvText[i + 1];

      if (char === '"' && inQuotes && nextChar === '"') {
        currentString += '"';
        i++; 
      } else if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        row.push(currentString);
        currentString = '';
      } else if ((char === '\n' || char === '\r') && !inQuotes) {
        if (char === '\r' && nextChar === '\n') i++; 
        row.push(currentString);
        if (row.length >= 2) rows.push(row);
        row = [];
        currentString = '';
      } else {
        currentString += char;
      }
    }
    if (currentString || row.length > 0) {
      row.push(currentString);
      if (row.length >= 2) rows.push(row);
    }
    
    return rows.filter(r => r[0] && r[0].trim() !== '').map(row => {
      const frontText = row[0].trim();
      const backText = row[1] ? row[1].trim() : '';
      const lines = backText.split(/\r?\n/).filter(line => line.trim() !== '');
      let exampleEng = "";
      let currentSection = "";
      const processedLines = [];

      for (let j = 0; j < lines.length; j++) {
        const line = lines[j].trim();
        if (/^【.*】$/.test(line)) {
          currentSection = line;
          continue; 
        }
        let isExample = currentSection.includes('例句');
        if (isExample && !exampleEng) {
          exampleEng = line.split(/[\(（]/)[0].trim();
        }
        processedLines.push({ text: line, isExample });
      }

      return { front: frontText, backLines: processedLines, exampleEng: exampleEng };
    });
  };

  const readFileAsync = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = (e) => reject(e);
      reader.readAsText(file);
    });
  };

  const handleBatchUploadToDB = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (!files.length || !user) return;
    
    setUploadMessage(null);
    setIsUploading(true);
    let successDecks = 0;
    let lastDeckId = '';
    let lastDeckName = '';

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const text = await readFileAsync(file);
        const parsedCards = parseCSV(text);
        
        if (parsedCards.length === 0) continue;

        const rawFileName = file.name.replace(/\.[^/.]+$/, "");
        const safeFileName = rawFileName.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_');
        const deckId = `deck_${safeFileName}_${Date.now()}`;
        lastDeckId = deckId;
        lastDeckName = rawFileName;

        setUploadProgress({
          fileIndex: i + 1,
          totalFiles: files.length,
          currentFileName: rawFileName,
          cardIndex: 0,
          totalCards: parsedCards.length
        });

        const indexDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'deck_index', deckId);
        await setDoc(indexDocRef, {
          id: deckId,
          name: rawFileName,
          count: parsedCards.length,
          uploadedAt: new Date().toISOString(),
          uploaderId: user.uid
        });

        const cardsCollectionRef = collection(db, 'artifacts', appId, 'public', 'data', `cards_${deckId}`);
        
        for (let j = 0; j < parsedCards.length; j++) {
          await addDoc(cardsCollectionRef, parsedCards[j]);
          if (j % 10 === 0 || j === parsedCards.length - 1) {
            setUploadProgress(prev => ({ ...prev, cardIndex: j + 1 }));
          }
        }
        successDecks++;
      }

      if (successDecks > 0) {
        setUploadMessage({ type: 'success', text: `成功批次上傳 ${successDecks} 個題庫至資料庫！` });
        setTimeout(() => {
          setDeckCategory((prev) =>
            prev === 'all' ? 'all' : lastDeckName.includes(EXAM_KEYWORD) ? 'exam' : 'extra'
          );
          setSelectedDeckId(lastDeckId);
          setLearnerMode('cloud');
          setCurrentView('learner');
          setUploadMessage(null);
        }, 2000);
      } else {
        setUploadMessage({ type: 'error', text: '無法解析任何選取的 CSV 檔案。' });
      }
    } catch (error) {
      console.warn("Batch upload error:", error);
      setUploadMessage({ type: 'error', text: '上傳至資料庫時發生錯誤。' });
    } finally {
      setIsUploading(false);
      if (event.target) event.target.value = '';
    }
  };

  const handleLocalFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    try {
      const text = await readFileAsync(file);
      const parsedCards = parseCSV(text);
      if (parsedCards.length > 0) {
        setLocalFileName(file.name);
        setCards(parsedCards);
        setReviewQueue([...parsedCards]);
        setQuizQueue([...parsedCards]);
        setStats({ again: 0, hard: 0, good: 0, easy: 0 });
        setQuizStats({ easy: 0, hard: 0, again: 0 });
        setQuizState('typing');
        setQuizInput('');
        setIsFlipped(false);
      } else {
        alert('無法解析 CSV 檔案，請確認格式是否正確。');
      }
    } catch (error) {
      console.warn("Local read error", error);
    }
    event.target.value = '';
  };

  const handleDeleteDeck = async () => {
    if (passwordInput !== '0710') {
      setDeleteError('密碼錯誤！無法刪除。');
      return;
    }

    if (!deckToDelete || !user) return;
    
    setIsDeleting(true);
    setDeleteError('');

    try {
      const cardsRef = collection(db, 'artifacts', appId, 'public', 'data', `cards_${deckToDelete.id}`);
      const snapshot = await getDocs(cardsRef);
      
      const deletePromises: Promise<void>[] = [];
      snapshot.forEach(document => {
        deletePromises.push(deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', `cards_${deckToDelete.id}`, document.id)));
      });
      await Promise.all(deletePromises); 

      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'deck_index', deckToDelete.id));

      if (selectedDeckId === deckToDelete.id || effectiveSelectedDeckId === deckToDelete.id) {
        setSelectedDeckId('');
        setCards([]);
        setReviewQueue([]);
        setQuizQueue([]);
      }

      setDeckToDelete(null);
      setPasswordInput('');
    } catch (error) {
      console.warn("Delete error:", error);
      setDeleteError('刪除失敗，請稍後再試。');
    } finally {
      setIsDeleting(false);
    }
  };

  const restartPractice = () => {
    setReviewQueue([...cards]);
    setStats({ again: 0, hard: 0, good: 0, easy: 0 });
    setIsFlipped(false);
  };

  const speak = useCallback((text: string) => {
    if (!text || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US'; 
    utterance.rate = 0.9;     
    window.speechSynthesis.speak(utterance);
  }, []);

  const playCurrentAudio = useCallback(() => {
    if (reviewQueue.length === 0) return;
    const currentCard = reviewQueue[0];
    
    if (!isFlipped) {
      speak(currentCard.front);
    } else if (currentCard.exampleEng) {
      speak(currentCard.exampleEng);
    }
  }, [reviewQueue, isFlipped, speak]);

  useEffect(() => {
    if (currentView === 'learner' && reviewQueue.length > 0) {
      playCurrentAudio();
    }
  }, [reviewQueue.length, isFlipped, playCurrentAudio, currentView]);

  useEffect(() => {
    if (reviewQueue.length === 0 || currentView !== 'learner') {
      setCurrentImageUrl(null);
      return;
    }

    let cancelled = false;
    const currentWord = reviewQueue[0].front;
    const currentKey = cleanWordForImage(currentWord).toLowerCase();

    // 若快取已有結果則立即套用，否則先清空避免閃現上一張卡的圖片
    setCurrentImageUrl(wikiImageCache.has(currentKey) ? (wikiImageCache.get(currentKey) ?? null) : null);

    fetchWikiThumbnail(currentWord).then((src) => {
      if (!cancelled) {
        setCurrentImageUrl(src);
      }
    });

    // 預載接下來最多 3 張卡片的 Wikipedia 縮圖
    const preloadCount = Math.min(4, reviewQueue.length);
    for (let i = 1; i < preloadCount; i++) {
      const nextWord = reviewQueue[i].front;
      fetchWikiThumbnail(nextWord).then((src) => {
        if (src) {
          const img = new window.Image();
          img.src = src;
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [reviewQueue, currentView]);

  const processSRS = useCallback((action: keyof Stats) => {
    setStats(prev => ({ ...prev, [action]: prev[action] + 1 }));
    
    setReviewQueue(prevQueue => {
      if (prevQueue.length === 0) return prevQueue;
      const currentCard = prevQueue[0];
      const newQueue = [...prevQueue.slice(1)]; 
      
      if (action === 'again') {
        newQueue.splice(1, 0, currentCard);
      } else if (action === 'hard') {
        const mid = Math.floor(newQueue.length / 2);
        newQueue.splice(mid, 0, currentCard);
      } else if (action === 'good') {
        newQueue.push(currentCard);
      } 
      return newQueue;
    });
    
    setIsFlipped(false); 
  }, []);

  const handleSRSClick = (e: React.MouseEvent, action: keyof Stats) => {
    e.stopPropagation(); 
    processSRS(action);
  };

  const toggleFlip = useCallback(() => {
    if (!isFlipped) setIsFlipped(true);
  }, [isFlipped]);

  const handleQuizSubmit = (forceAgain: boolean = false) => {
    if (quizState === 'revealed' || quizQueue.length === 0) return;
    
    const targetWord = quizQueue[0].front;
    let result: keyof QuizStats = 'again';

    if (forceAgain) {
      result = 'again'; 
    } else {
      const input = quizInput.trim().toLowerCase();
      const target = targetWord.trim().toLowerCase();
      
      if (input === target) {
        result = 'easy';
      } else if (input === '') {
        result = 'again';
      } else {
        const dist = levenshtein(input, target);
        const len = target.length;
        let tolerance = 0;
        
        if (len >= 5 && len <= 7) tolerance = 1;
        else if (len >= 8) tolerance = 2;
        
        if (dist <= tolerance) {
          result = 'hard';
        } else {
          result = 'again';
        }
      }
    }

    setQuizResult(result);
    setQuizStats(prev => ({ ...prev, [result]: prev[result] + 1 }));
    setQuizState('revealed');
    
    // 顯示答案時，自動朗讀正確單字
    speak(targetWord);
  };

  const nextQuizCard = useCallback(() => {
    if (quizState !== 'revealed' || quizQueue.length === 0) return;

    setQuizQueue((prev: Card[]) => {
      const current = prev[0];
      const newQueue = prev.slice(1);
      if (quizResult === 'again') {
        newQueue.push(current); 
      }
      return newQueue;
    });
    setQuizState('typing');
    setQuizInput('');
    setTimeout(() => quizInputRef.current?.focus(), 50);
  }, [quizState, quizQueue.length, quizResult]);

  useEffect(() => {
    const handleNextAction = (e: Event) => {
      if (currentView === 'quiz' && quizState === 'revealed') {
        if (e instanceof KeyboardEvent) {
          if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        }
        e.preventDefault();
        e.stopPropagation(); // 攔截事件，防止點到畫面上其他按鈕（如選單或放棄按鈕）
        nextQuizCard();
      }
    };
    
    if (quizState === 'revealed' && currentView === 'quiz') {
      const timer = setTimeout(() => {
        // 使用 capture: true 確保在捕獲階段就優先處理進入下一題
        window.addEventListener('keydown', handleNextAction, { capture: true });
        window.addEventListener('click', handleNextAction, { capture: true });
      }, 150); 
      return () => {
        clearTimeout(timer);
        window.removeEventListener('keydown', handleNextAction, { capture: true });
        window.removeEventListener('click', handleNextAction, { capture: true });
      }
    }
  }, [currentView, quizState, nextQuizCard]);

  const restartQuiz = () => {
    setQuizQueue([...cards]);
    setQuizStats({ easy: 0, hard: 0, again: 0 });
    setQuizState('typing');
    setQuizInput('');
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showInfo || currentView !== 'learner' || reviewQueue.length === 0) return;

      if (e.key === 'Enter') {
        e.preventDefault();
        playCurrentAudio();
      } else if (e.code === 'Space') {
        e.preventDefault(); 
        toggleFlip();
      } else if (isFlipped) {
        if (e.key === '1') { e.preventDefault(); processSRS('again'); } 
        else if (e.key === '2') { e.preventDefault(); processSRS('hard'); } 
        else if (e.key === '3') { e.preventDefault(); processSRS('good'); } 
        else if (e.key === '4') { e.preventDefault(); processSRS('easy'); }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [playCurrentAudio, isFlipped, reviewQueue.length, showInfo, processSRS, toggleFlip, currentView]);

  if (isLoadingAuth) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500">正在連接雲端資料庫...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      
      {/* 修正：大幅壓縮 Header 高度 (h-14 改為 h-10)，並稍微縮小 Logo 字體與圖示 */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 h-10 flex items-center justify-center sm:justify-start">
          <div className="flex items-center gap-1.5 text-indigo-600 font-bold text-base">
            <Database size={18} />
            <span>雲端單字庫 SRS</span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center py-3 md:py-4 px-4">
        <Navigation currentView={currentView} setCurrentView={setCurrentView} quizInputRef={quizInputRef} />

        {/* 隨機抽選提示 Toast */}
        {randomToast && (
          <div className="w-full max-w-xl mb-3 bg-indigo-600 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-md flex items-center justify-center gap-2">
            <Shuffle size={15} />
            <span>{randomToast}</span>
          </div>
        )}

        {/* ========================================== */}
        {/* 模式 1：上傳題庫 (Uploader App)                */}
        {/* ========================================== */}
        {}
        {currentView === 'uploader' && (
          <div className="w-full max-w-xl animate-in fade-in zoom-in-95 duration-300">
            {authError ? (
              <div className="bg-white p-8 md:p-10 rounded-2xl shadow-xl border border-red-200 text-center mb-8">
                 <div className="w-20 h-20 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                   <Lock size={36} />
                 </div>
                 <h2 className="text-xl font-bold mb-4 text-slate-800">資料庫權限設定未完成</h2>
                 <p className="text-slate-600 text-sm mb-6 whitespace-pre-wrap text-left bg-red-50 p-4 rounded-xl border border-red-100">{authError}</p>
              </div>
            ) : (
              <div className="bg-white p-8 md:p-10 rounded-2xl shadow-xl border border-slate-100 text-center">
                <div className="w-20 h-20 bg-indigo-50 text-indigo-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                  <Database size={36} />
                </div>
                <h2 className="text-2xl font-bold mb-2 text-slate-800">批次新增題庫至資料庫</h2>
                <p className="text-slate-500 mb-8 text-sm">選擇一或多個 CSV 檔案，檔名將自動成為資料庫的題庫名稱。</p>
                
                {!isUploading ? (
                  <>
                    <button 
                      onClick={() => batchFileInputRef.current?.click()}
                      className="flex items-center justify-center w-full bg-indigo-600 hover:bg-indigo-700 text-white py-4 px-6 rounded-xl font-medium transition-colors shadow-md hover:shadow-lg active:scale-95 duration-200"
                    >
                      <FileUp className="mr-2" size={20} />
                      選擇多個 CSV 檔案批次寫入
                    </button>
                    <input type="file" multiple accept=".csv" ref={batchFileInputRef} onChange={handleBatchUploadToDB} className="hidden" />
                  </>
                ) : (
                  <div className="bg-slate-50 p-6 rounded-xl border border-slate-100">
                    <div className="text-sm font-bold text-slate-700 mb-1 text-left">
                      處理中: {uploadProgress.currentFileName} ({uploadProgress.fileIndex} / {uploadProgress.totalFiles})
                    </div>
                    <div className="flex justify-between text-xs font-medium text-slate-500 mb-2">
                      <span>寫入單字卡...</span>
                      <span>{uploadProgress.cardIndex} / {uploadProgress.totalCards}</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                      <div 
                        className="bg-indigo-500 h-2.5 transition-all duration-200" 
                        style={{ width: `${(uploadProgress.cardIndex / Math.max(uploadProgress.totalCards, 1)) * 100}%` }}
                      ></div>
                    </div>
                  </div>
                )}

                {uploadMessage && (
                  <div className={`mt-6 p-4 rounded-xl flex items-center justify-center gap-2 text-sm font-medium ${
                    uploadMessage.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
                  }`}>
                    {uploadMessage.type === 'success' ? <CheckCircle size={18} /> : <Info size={18} />}
                    {uploadMessage.text}
                  </div>
                )}
              </div>
            )}

            {/* 現有題庫列表 */}
            <div className="mt-8 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-lg font-bold text-slate-800 mb-4">資料庫現有題庫 ({availableDecks.length})</h3>
              {availableDecks.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-4">尚無任何題庫，請先上傳。</p>
              ) : (
                <ul className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                  {availableDecks.map(deck => (
                    <li key={deck.id} className="flex justify-between items-center p-3 hover:bg-slate-50 rounded-lg border border-slate-100 transition-colors">
                      <div className="flex-1 truncate pr-2">
                        <span className="font-medium text-slate-700">{deck.name}</span>
                        <span className="text-xs text-slate-400 ml-2">({deck.count} 卡)</span>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="text-xs text-slate-400 hidden sm:inline-block">
                          {new Date(deck.uploadedAt).toLocaleDateString()}
                        </span>
                        <button 
                          onClick={() => {
                            setDeckToDelete(deck);
                            setPasswordInput('');
                            setDeleteError('');
                          }}
                          className="text-slate-400 hover:text-red-500 hover:bg-red-50 p-1.5 rounded-md transition-colors"
                          title="刪除此題庫"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {(currentView === 'learner' || currentView === 'quiz') && (
          <DeckSelector 
            learnerMode={learnerMode} setLearnerMode={(mode) => {
              setLearnerMode(mode);
              setCards([]);
              setReviewQueue([]);
              setQuizQueue([]);
              if (mode === 'local') setLocalFileName('');
            }}
            authError={authError}
            totalCloudDeckCount={availableDecks.length}
            examDeckCount={examDecks.length}
            extraDeckCount={extraDecks.length}
            deckCategory={deckCategory}
            onCategoryChange={handleCategoryChange}
            filteredDecks={filteredDecks}
            selectedDeckId={effectiveSelectedDeckId}
            setSelectedDeckId={setSelectedDeckId}
            onRandomDeck={handleRandomDeck}
            localFileName={localFileName} localFileInputRef={localFileInputRef} handleLocalFileUpload={handleLocalFileUpload}
          />
        )}

        {/* ========================================== */}
        {/* 模式 2：學習模式 (Learner App)                 */}
        {/* ========================================== */}
        {}
        {currentView === 'learner' && (
          <div className="w-full max-w-xl flex flex-col items-center">
            {isLoadingCards ? (
              <div className="py-20 text-slate-500 flex flex-col items-center gap-4">
                <RefreshCw className="animate-spin text-indigo-500" size={32} />
                <p>從資料庫載入卡片中...</p>
              </div>
            ) : cards.length > 0 ? (
              <>
                {reviewQueue.length === 0 ? (
                  /* 學習完成畫面 */
                  <div className="bg-white p-10 rounded-3xl shadow-xl w-full text-center border border-slate-100 animate-in fade-in zoom-in duration-500">
                    <div className="w-24 h-24 bg-amber-100 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                      <Trophy size={48} />
                    </div>
                    <h1 className="text-3xl font-bold mb-2 text-slate-800 tracking-tight">完成練習！</h1>
                    <p className="text-slate-500 mb-8 font-medium">您已將所有單字標記為 Easy</p>
                    
                    <div className="bg-slate-50 p-6 rounded-2xl mb-8 space-y-3 border border-slate-100 shadow-inner text-left">
                      <div className="flex justify-between items-center text-sm font-medium">
                        <span className="text-red-500 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-red-500"></div>Again</span>
                        <span className="text-slate-700">{stats.again} 次</span>
                      </div>
                      <div className="flex justify-between items-center text-sm font-medium">
                        <span className="text-orange-500 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-orange-500"></div>Hard</span>
                        <span className="text-slate-700">{stats.hard} 次</span>
                      </div>
                      <div className="flex justify-between items-center text-sm font-medium">
                        <span className="text-green-500 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-green-500"></div>Good</span>
                        <span className="text-slate-700">{stats.good} 次</span>
                      </div>
                      <div className="flex justify-between items-center text-sm font-medium border-t border-slate-200 pt-3 mt-3">
                        <span className="text-blue-500 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-500"></div>Easy</span>
                        <span className="text-slate-700">{stats.easy} 次</span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button 
                        onClick={restartPractice}
                        className="flex-1 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 py-4 px-4 rounded-xl font-medium transition-colors"
                      >
                        <RefreshCw size={18} className="mr-2" /> 重新練習此題庫
                      </button>
                      {learnerMode === 'cloud' && filteredDecks.length > 0 && (
                        <button
                          onClick={handleRandomDeck}
                          className="flex-1 flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white py-4 px-4 rounded-xl font-medium transition-colors shadow-md hover:shadow-lg active:scale-95 duration-200"
                        >
                          <Shuffle size={18} className="mr-2" /> 隨機換下一組
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  /* 學習卡片畫面 */
                  <div className="w-full flex flex-col items-center">
                    <div className="w-full flex items-center gap-2 md:gap-3 mb-6 px-1">
                      <span className="flex-shrink-0 text-sm md:text-base font-bold text-slate-600 font-mono tracking-tighter">
                        {reviewQueue.length} / {cards.length}
                      </span>
                      <div className="flex-shrink-0 flex items-center gap-1">
                        <span className="text-red-500 bg-red-50 px-1.5 py-0.5 rounded text-[10px] md:text-xs font-bold">{stats.again}</span>
                        <span className="text-orange-500 bg-orange-50 px-1.5 py-0.5 rounded text-[10px] md:text-xs font-bold">{stats.hard}</span>
                        <span className="text-green-600 bg-green-50 px-1.5 py-0.5 rounded text-[10px] md:text-xs font-bold">{stats.good}</span>
                        <span className="text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded text-[10px] md:text-xs font-bold">{stats.easy}</span>
                      </div>
                      <div className="flex-1 bg-slate-200 rounded-full h-1.5 overflow-hidden shadow-inner min-w-[2rem]">
                        <div className="bg-indigo-500 h-full transition-all duration-500 ease-out" style={{ width: `${((cards.length - reviewQueue.length) / cards.length) * 100}%` }}></div>
                      </div>
                      <button onClick={() => setShowInfo(true)} className="text-slate-400 hover:text-indigo-600 bg-white shadow-sm border border-slate-200 p-1.5 rounded-full">
                        <Info size={16} />
                      </button>
                    </div>

                    <div className="w-full perspective-1000 flex flex-col relative">
                      <div 
                        onClick={toggleFlip}
                        className={`relative w-full bg-white rounded-2xl md:rounded-3xl shadow-xl border border-slate-100 min-h-[480px] max-h-[600px] transition-transform duration-300 flex flex-col overflow-hidden ${!isFlipped ? 'cursor-pointer hover:shadow-2xl' : ''}`}
                      >
                        {!isFlipped && (
                          <div className="flex-1 flex flex-col items-center justify-center p-8 animate-in fade-in duration-300 relative">
                            <div className="flex items-center justify-center gap-4">
                              <h2 className="text-5xl md:text-6xl font-bold text-slate-800 tracking-tight text-center break-words">
                                {reviewQueue[0]?.front}
                              </h2>
                              <button onClick={(e) => { e.stopPropagation(); playCurrentAudio(); }} className="p-3 text-indigo-500 hover:bg-indigo-50 rounded-full transition-colors">
                                <Volume2 size={32} strokeWidth={2.5} />
                              </button>
                            </div>
                            <p className="absolute bottom-6 text-slate-400 text-xs md:text-sm tracking-widest uppercase flex items-center gap-2 opacity-60">
                              <RotateCcw size={14} /> 點擊卡片 或按 <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 text-[10px] font-mono">Space</kbd> 顯示答案
                            </p>
                          </div>
                        )}

                        {isFlipped && (
                          <div className="flex-1 flex flex-col bg-slate-800 text-slate-50 animate-in fade-in duration-300 h-full overflow-hidden">
                            <div className="flex-1 p-4 md:p-6 flex flex-col overflow-hidden">
                              {currentImageUrl && (
                                <img 
                                  src={currentImageUrl} 
                                  alt={reviewQueue[0]?.front}
                                  onError={() => setCurrentImageUrl(null)}
                                  className="w-full h-32 md:h-40 object-cover rounded-xl mb-3 shadow-md bg-slate-700 flex-shrink-0"
                                />
                              )}
                              <div className="space-y-1.5 overflow-y-auto pr-1 flex-1">
                                {reviewQueue[0]?.backLines.map((lineObj, idx) => (
                                  <div key={idx} className={`${lineObj.isExample ? 'flex items-start gap-2 mt-2 p-2.5 bg-slate-700/60 rounded-lg shadow-sm' : 'text-slate-200 text-sm md:text-base leading-snug px-1'}`}>
                                    {lineObj.isExample ? (
                                      <>
                                        <button onClick={(e) => { e.stopPropagation(); speak(reviewQueue[0]?.exampleEng); }} className="p-1 mt-0.5 flex-shrink-0 text-indigo-400 hover:text-indigo-300 hover:bg-slate-600 rounded-full transition-colors">
                                          <Volume2 size={18} strokeWidth={2.5} />
                                        </button>
                                        <p className="text-slate-50 text-sm md:text-base tracking-wide leading-snug">{lineObj.text}</p>
                                      </>
                                    ) : (
                                      <p>{lineObj.text}</p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                            <div className="p-3 md:p-4 bg-slate-900 border-t border-slate-700/50 flex-shrink-0">
                              <div className="grid grid-cols-4 gap-2 md:gap-3">
                                <button onClick={(e) => handleSRSClick(e, 'again')} className="py-3 md:py-4 rounded-xl bg-slate-800 text-red-400 hover:bg-red-500/10 border border-slate-700 hover:border-red-500/30 transition-all active:scale-95"><span className="font-bold text-sm md:text-base">Again</span></button>
                                <button onClick={(e) => handleSRSClick(e, 'hard')} className="py-3 md:py-4 rounded-xl bg-slate-800 text-orange-400 hover:bg-orange-500/10 border border-slate-700 hover:border-orange-500/30 transition-all active:scale-95"><span className="font-bold text-sm md:text-base">Hard</span></button>
                                <button onClick={(e) => handleSRSClick(e, 'good')} className="py-3 md:py-4 rounded-xl bg-slate-800 text-green-400 hover:bg-green-500/10 border border-slate-700 hover:border-green-500/30 transition-all active:scale-95"><span className="font-bold text-sm md:text-base">Good</span></button>
                                <button onClick={(e) => handleSRSClick(e, 'easy')} className="py-3 md:py-4 rounded-xl bg-slate-800 text-blue-400 hover:bg-blue-500/10 border border-slate-700 hover:border-blue-500/30 transition-all active:scale-95"><span className="font-bold text-sm md:text-base">Easy</span></button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="py-20 text-slate-400 flex flex-col items-center text-center px-4">
                <BookOpen size={48} className="mb-4 opacity-50" />
                <p>
                  {learnerMode === 'cloud' 
                    ? (authError ? '雲端連線失敗，請完成設定或切換至「單機字庫」模式' : '請從上方選單選擇要練習的題庫') 
                    : '請點擊上方按鈕匯入本機的 CSV 單字卡檔案'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ========================================== */}
        {/* 模式 3：測驗模式 (Quiz App)                  */}
        {/* ========================================== */}
        {currentView === 'quiz' && (
          <div className="w-full max-w-xl flex flex-col items-center">
            {isLoadingCards ? (
              <div className="py-20 text-slate-500 flex flex-col items-center gap-4">
                <RefreshCw className="animate-spin text-indigo-500" size={32} />
                <p>從資料庫載入卡片中...</p>
              </div>
            ) : cards.length > 0 ? (
              <>
                {quizQueue.length === 0 ? (
                  /* 測驗完成畫面 */
                  <div className="bg-white p-10 rounded-3xl shadow-xl w-full text-center border border-slate-100 animate-in fade-in zoom-in duration-500">
                    <div className="w-24 h-24 bg-indigo-100 text-indigo-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                      <Trophy size={48} />
                    </div>
                    <h1 className="text-3xl font-bold mb-2 text-slate-800 tracking-tight">測驗完成！</h1>
                    <p className="text-slate-500 mb-8 font-medium">您已拼寫完成所有單字</p>
                    
                    <div className="bg-slate-50 p-6 rounded-2xl mb-8 space-y-3 border border-slate-100 shadow-inner text-left">
                      <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 border-b border-slate-200 pb-2">測驗成績結算</h3>
                      <div className="flex justify-between items-center text-sm font-medium">
                        <span className="text-green-500 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-green-500"></div>Easy (完美拼寫)</span>
                        <span className="text-slate-700 font-bold">{quizStats.easy} 題</span>
                      </div>
                      <div className="flex justify-between items-center text-sm font-medium">
                        <span className="text-orange-500 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-orange-500"></div>Hard (部分正確)</span>
                        <span className="text-slate-700 font-bold">{quizStats.hard} 題</span>
                      </div>
                      <div className="flex justify-between items-center text-sm font-medium border-t border-slate-200 pt-3 mt-3">
                        <span className="text-red-500 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-red-500"></div>Again (錯誤重試)</span>
                        <span className="text-slate-700 font-bold">{quizStats.again} 次</span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button 
                        onClick={restartQuiz}
                        className="flex-1 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 py-4 px-4 rounded-xl font-medium transition-colors"
                      >
                        <RefreshCw size={18} className="mr-2" /> 重新測驗此題庫
                      </button>
                      {learnerMode === 'cloud' && filteredDecks.length > 0 && (
                        <button
                          onClick={handleRandomDeck}
                          className="flex-1 flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white py-4 px-4 rounded-xl font-medium transition-colors shadow-md hover:shadow-lg active:scale-95 duration-200"
                        >
                          <Shuffle size={18} className="mr-2" /> 隨機換下一組
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  /* 測驗卡片畫面 */
                  <div className="w-full flex flex-col items-center">
                    {/* 進度列 */}
                    <div className="w-full flex items-center gap-2 md:gap-3 mb-6 px-1">
                      <span className="flex-shrink-0 text-sm md:text-base font-bold text-slate-600 font-mono tracking-tighter">
                        {quizQueue.length} / {cards.length}
                      </span>
                      <div className="flex-shrink-0 flex items-center gap-1">
                        <span className="text-red-500 bg-red-50 px-2 py-0.5 rounded text-xs font-bold" title="重試">{quizStats.again}</span>
                        <span className="text-orange-500 bg-orange-50 px-2 py-0.5 rounded text-xs font-bold" title="部分正確">{quizStats.hard}</span>
                        <span className="text-green-600 bg-green-50 px-2 py-0.5 rounded text-xs font-bold" title="完美">{quizStats.easy}</span>
                      </div>
                      <div className="flex-1 bg-slate-200 rounded-full h-1.5 overflow-hidden shadow-inner min-w-[2rem]">
                        <div className="bg-indigo-500 h-full transition-all duration-500 ease-out" style={{ width: `${((cards.length - quizQueue.length) / cards.length) * 100}%` }}></div>
                      </div>
                    </div>

                    {/* 測驗主體 */}
                    <div className="w-full bg-white rounded-2xl md:rounded-3xl shadow-xl border border-slate-100 overflow-hidden flex flex-col animate-in fade-in duration-300 relative">
                      <div className="p-8 md:p-12 flex-1 flex flex-col items-center justify-center min-h-[350px]">
                        
                        {/* 第一行：過濾後的純中文翻譯 */}
                        <h2 className="text-2xl md:text-3xl font-bold text-slate-800 text-center mb-6">
                          {extractChinese(quizQueue[0]?.backLines[0]?.text)}
                        </h2>
                        
                        {/* 第二行：英文提示或正確答案 */}
                        <div className="bg-slate-50 border border-slate-100 px-4 md:px-6 py-3 rounded-xl mb-8 w-full max-w-full overflow-x-auto flex justify-center" style={{ scrollbarWidth: 'none' }}>
                          <span className={`font-mono text-xl sm:text-2xl md:text-3xl tracking-normal font-bold block text-center whitespace-nowrap ${
                            quizState === 'revealed'
                              ? (quizResult === 'easy' ? 'text-green-600' : quizResult === 'hard' ? 'text-orange-500' : 'text-red-500')
                              : 'text-indigo-500'
                          }`}>
                            {quizState === 'revealed' ? quizQueue[0]?.front : getHint(quizQueue[0]?.front)}
                          </span>
                        </div>

                        {/* 第三行：輸入框 */}
                        <div className="w-full max-w-sm relative group">
                          <input 
                            ref={quizInputRef}
                            type="text"
                            value={quizInput}
                            onChange={(e) => setQuizInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleQuizSubmit();
                            }}
                            readOnly={quizState === 'revealed'}
                            placeholder="輸入完整英文單字..."
                            className="w-full text-center text-xl md:text-2xl py-4 border-b-2 border-slate-200 focus:border-indigo-500 bg-transparent outline-none transition-colors text-slate-800 placeholder-slate-300 font-bold"
                            autoComplete="off"
                            autoCapitalize="off"
                            spellCheck="false"
                          />
                        </div>
                      </div>

                      {/* 底部狀態與操作區 */}
                      {quizState === 'revealed' ? (
                        <div className={`relative p-4 md:p-6 border-t flex items-center justify-center animate-in slide-in-from-bottom-2 duration-200 ${
                          quizResult === 'easy' ? 'bg-green-50 border-green-100' :
                          quizResult === 'hard' ? 'bg-orange-50 border-orange-100' :
                          'bg-red-50 border-red-100'
                        }`}>
                          <div className={`text-lg font-bold flex items-center gap-2 ${
                            quizResult === 'easy' ? 'text-green-600' :
                            quizResult === 'hard' ? 'text-orange-600' :
                            'text-red-600'
                          }`}>
                            {quizResult === 'easy' ? <CheckCircle size={24}/> :
                             quizResult === 'hard' ? <Info size={24}/> :
                             <X size={24}/>}
                            {quizResult === 'easy' ? '完美拼寫！' :
                             quizResult === 'hard' ? '部分正確 (容錯過關)' :
                             '需重試'}
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-center z-20 relative">
                          <button 
                            onClick={() => handleQuizSubmit(true)}
                            className="bg-slate-800 hover:bg-slate-700 text-white px-8 py-3 rounded-xl font-bold transition-colors active:scale-95 shadow-md flex items-center gap-2 relative z-30"
                          >
                            <CheckCircle size={18} /> 看解答 (放棄)
                          </button>
                        </div>
                      )}
                    </div>

                  </div>
                )}
              </>
            ) : (
              <div className="py-20 text-slate-400 flex flex-col items-center text-center px-4">
                <Edit3 size={48} className="mb-4 opacity-50" />
                <p>
                  {learnerMode === 'cloud' 
                    ? (authError ? '雲端連線失敗，請完成設定或切換至「單機字庫」模式' : '請從上方選單選擇要測驗的雲端題庫') 
                    : '請點擊上方按鈕匯入本機的 CSV 單字卡檔案'}
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      {showInfo && <InfoModal setShowInfo={setShowInfo} />}
      {deckToDelete && <DeleteModal 
        deckToDelete={deckToDelete} passwordInput={passwordInput} setPasswordInput={setPasswordInput}
        deleteError={deleteError} isDeleting={isDeleting} onCancel={() => setDeckToDelete(null)} onConfirm={handleDeleteDeck}
      />}
    </div>
  );
};

export default App;