import React, { useState, useEffect, useCallback, useRef, type ChangeEvent } from 'react';
import { collection, doc, getDoc, getDocs, setDoc, deleteDoc } from 'firebase/firestore';
import { appB, dbB } from '../firebase';

/**
 * ============================================================================
 * 內嵌 SVG 圖示元件（完全相容 React 18 / 19，避免外部圖示套件版本衝突）
 * ============================================================================
 */
interface IconProps {
  size?: number;
  strokeWidth?: number;
  className?: string;
}

const BaseIcon: React.FC<IconProps & { children: React.ReactNode }> = ({
  size = 20,
  strokeWidth = 2,
  className = '',
  children,
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {children}
  </svg>
);

const Upload: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </BaseIcon>
);

const Volume2: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
  </BaseIcon>
);

const VolumeX: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <line x1="22" y1="9" x2="16" y2="15" />
    <line x1="16" y1="9" x2="22" y2="15" />
  </BaseIcon>
);

const RotateCcw: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </BaseIcon>
);

const BookOpen: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </BaseIcon>
);

const RefreshCw: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
    <path d="M21 3v5h-5" />
    <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
    <path d="M8 16H3v5" />
  </BaseIcon>
);

const Trophy: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
  </BaseIcon>
);

const Info: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </BaseIcon>
);

const X: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </BaseIcon>
);

const Database: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <ellipse cx="12" cy="5" rx="9" ry="3" />
    <path d="M3 5V19A9 3 0 0 0 21 19V5" />
    <path d="M3 12A9 3 0 0 0 21 12" />
  </BaseIcon>
);

const Play: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <polygon points="5 3 19 12 5 21 5 3" />
  </BaseIcon>
);

const CheckCircle: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </BaseIcon>
);

const Trash2: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M3 6h18" />
    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </BaseIcon>
);

const Folder: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
  </BaseIcon>
);

const FileUp: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
    <polyline points="14 2 14 8 20 8" />
    <path d="M12 12v6" />
    <path d="m15 15-3-3-3 3" />
  </BaseIcon>
);

const Edit3: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </BaseIcon>
);

const Eye: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </BaseIcon>
);

const EyeOff: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
    <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
    <line x1="2" y1="2" x2="22" y2="22" />
  </BaseIcon>
);

const Sparkles: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    <path d="M5 3v4" />
    <path d="M19 17v4" />
    <path d="M3 5h4" />
    <path d="M17 19h4" />
  </BaseIcon>
);

const AlertTriangle: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </BaseIcon>
);

const Shuffle: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22" />
    <path d="m18 2 4 4-4 4" />
    <path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2" />
    <path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8" />
    <path d="m18 14 4 4-4 4" />
  </BaseIcon>
);

const Loader2: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
  </BaseIcon>
);

const Cloud: React.FC<IconProps> = (props) => (
  <BaseIcon {...props}>
    <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
  </BaseIcon>
);

/**
 * ============================================================================
 * Firebase Firestore SDK 設定（使用集中管理的 App B 實例 dbB）
 * 資料庫路徑：
 *   - 索引：artifacts/idiom-srs-v1/public/data/deck_index/{deckId}
 *   - 內容：artifacts/idiom-srs-v1/public/data/deck_contents/{deckId} (保留原始 CSV)
 * ============================================================================
 */
const IDIOM_APP_ID = 'idiom-srs-v1';
const DECK_INDEX_COLLECTION = `artifacts/${IDIOM_APP_ID}/public/data/deck_index`;
const DECK_CONTENTS_COLLECTION = `artifacts/${IDIOM_APP_ID}/public/data/deck_contents`;
const LOCAL_STORAGE_KEY = 'idiom_srs_local_decks_v1';

export interface IdiomCard {
  id: string;
  order: number;
  idiom: string;
  zhuyin: string;
  definition: string;
  examples: string[];
  synonyms: string[];
  antonyms: string[];
}

export interface IdiomDeck {
  id: string;
  name: string;
  count: number;
  uploadedAt: string;
  cards: IdiomCard[];
  source: 'cloud' | 'local' | 'sample';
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

interface UploadMessage {
  type: 'success' | 'error';
  text: string;
}

type HintMode = 'mask' | 'zhuyin' | 'none';

/**
 * Firestore SDK 工具函式（透過 dbB 讀寫）
 */
const formatFirestoreError = (err: unknown): Error => {
  const code = (err as { code?: string })?.code || '';
  const message = (err as { message?: string })?.message || String(err);
  if (code === 'permission-denied' || message.toLowerCase().includes('permission')) {
    return new Error('權限不足（Firestore 安全性規則目前禁止此操作，請檢查 Firebase Console 規則設定）');
  }
  return new Error(message || '雲端資料庫操作失敗');
};

/** 取得所有雲端題庫索引 */
const fetchCloudDeckIndex = async (): Promise<IdiomDeck[]> => {
  try {
    const snap = await getDocs(collection(dbB, DECK_INDEX_COLLECTION));
    const results: IdiomDeck[] = [];

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const id = (typeof data.id === 'string' && data.id) || docSnap.id;
      if (!id) return;

      results.push({
        id,
        name: typeof data.name === 'string' && data.name ? data.name : id,
        count: Number(data.count || 0),
        uploadedAt: typeof data.uploadedAt === 'string' ? data.uploadedAt : '',
        cards: [],
        source: 'cloud',
      });
    });

    return results.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant', { numeric: true }));
  } catch (err) {
    throw formatFirestoreError(err);
  }
};

/** 讀取單一雲端題庫的原始 CSV 並解析為卡片 */
const fetchCloudDeckCSV = async (deckId: string): Promise<string> => {
  try {
    const snap = await getDoc(doc(dbB, DECK_CONTENTS_COLLECTION, deckId));
    if (!snap.exists()) return '';
    const data = snap.data();
    return typeof data.csvText === 'string' ? data.csvText : '';
  } catch (err) {
    throw formatFirestoreError(err);
  }
};

/** 將單一 CSV 題庫寫入 Firestore（同時寫入內容與索引） */
const saveCloudDeck = async (
  deckId: string,
  name: string,
  count: number,
  csvText: string
): Promise<void> => {
  try {
    const uploadedAt = new Date().toISOString();

    // 1. 寫入完整 CSV 內容文件
    await setDoc(doc(dbB, DECK_CONTENTS_COLLECTION, deckId), {
      id: deckId,
      name,
      count,
      uploadedAt,
      csvText,
    });

    // 2. 寫入輕量目錄索引文件
    await setDoc(doc(dbB, DECK_INDEX_COLLECTION, deckId), {
      id: deckId,
      name,
      count,
      uploadedAt,
    });
  } catch (err) {
    throw formatFirestoreError(err);
  }
};

/** 刪除單一雲端題庫（同時刪除索引與內容） */
const deleteCloudDeckById = async (deckId: string): Promise<void> => {
  try {
    await Promise.all([
      deleteDoc(doc(dbB, DECK_INDEX_COLLECTION, deckId)),
      deleteDoc(doc(dbB, DECK_CONTENTS_COLLECTION, deckId)),
    ]);
  } catch (err) {
    throw formatFirestoreError(err);
  }
};

/**
 * 內建範例題庫（讓初次開啟、雲端尚未上傳資料時也能直接體驗）
 */
const SAMPLE_DECK: IdiomDeck = {
  id: 'sample_idiom_demo',
  name: '精選範例題庫（體驗用）',
  count: 6,
  uploadedAt: 'sample',
  source: 'sample',
  cards: [
    {
      id: '1',
      order: 1,
      idiom: '一毛不拔',
      zhuyin: 'ㄧ ㄇㄠˊ ㄅㄨˋ ㄅㄚˊ',
      definition: '原指戰國時楊朱「拔一毛而利天下，不為也」的為我主張。後用以形容人非常吝嗇、極度小氣。',
      examples: [
        '他雖然家財萬貫，卻一毛不拔，從不曾捐助公益。',
        '別指望從他那裡借到錢，他向來是一毛不拔的鐵公雞。',
      ],
      synonyms: ['慳吝成性', '斤斤計較', '吝嗇鬼'],
      antonyms: ['慷慨解囊', '樂善好施', '一擲千金'],
    },
    {
      id: '2',
      order: 2,
      idiom: '畫蛇添足',
      zhuyin: 'ㄏㄨㄚˋ ㄕㄜˊ ㄊㄧㄢ ㄗㄨˊ',
      definition: '畫好蛇之後又替蛇加上腳。比喻做了多餘的事，不但無益，反而弄巧成拙。',
      examples: [
        '這篇文章結構已經非常嚴謹，再加這段結尾反而是畫蛇添足。',
        '簡報重點清楚就好，過度堆砌動畫只會顯得畫蛇添足。',
      ],
      synonyms: ['多此一舉', '節外生枝', '弄巧成拙'],
      antonyms: ['畫龍點睛', '錦上添花', '恰到好處'],
    },
    {
      id: '3',
      order: 3,
      idiom: '破釜沉舟',
      zhuyin: 'ㄆㄛˋ ㄈㄨˇ ㄔㄣˊ ㄓㄡ',
      definition: '砸破煮飯的鍋子，鑿沉渡河的船隻。比喻下定決心，不留後路，全力以赴爭取勝利。',
      examples: [
        '為了通過這次國家考試，他辭去工作，展現破釜沉舟的決心。',
        '球隊在最後一場比賽抱著破釜沉舟的氣勢，終於逆轉奪冠。',
      ],
      synonyms: ['背水一戰', '義無反顧', '決一死戰'],
      antonyms: ['猶豫不決', '畏首畏尾', '瞻前顧後'],
    },
    {
      id: '4',
      order: 4,
      idiom: '刻舟求劍',
      zhuyin: 'ㄎㄜˋ ㄓㄡ ㄑㄧㄡˊ ㄐㄧㄢˋ',
      definition: '楚國人過江時劍掉入水中，只在船舷刻記號等船靠岸後再下水尋找。比喻拘泥成法、不知變通。',
      examples: [
        '市場環境變化迅速，若還套用十年前的做法，無異於刻舟求劍。',
        '面對新問題應當靈活應變，切忌刻舟求劍。',
      ],
      synonyms: ['墨守成規', '固步自封', '膠柱鼓瑟'],
      antonyms: ['隨機應變', '因時制宜', '審時度勢'],
    },
    {
      id: '5',
      order: 5,
      idiom: '雪中送炭',
      zhuyin: 'ㄒㄩㄝˇ ㄓㄨㄥ ㄙㄨㄥˋ ㄊㄢˋ',
      definition: '在大雪紛飛的寒冷天氣裡送來取暖的木炭。比喻在別人最困難急需幫助的時候，給予及時的援助。',
      examples: [
        '在公司資金周轉最困難時，這筆投資簡直是雪中送炭。',
        '錦上添花易，雪中送炭難，患難時才見真情。',
      ],
      synonyms: ['解囊相助', '濟困扶危', '及時雨'],
      antonyms: ['落井下石', '雪上加霜', '袖手旁觀'],
    },
    {
      id: '6',
      order: 6,
      idiom: '水落石出',
      zhuyin: 'ㄕㄨㄟˇ ㄌㄨㄛˋ ㄕˊ ㄔㄨ',
      definition: '水位下降後，原本被淹沒的石頭顯露出來。後用以比喻事情的真相完全顯露明白。',
      examples: [
        '經過警方抽絲剝繭的調查，這起懸案終於水落石出。',
        '別急著下定論，等所有證據齊備，自然會水落石出。',
      ],
      synonyms: ['真相大白', '大白於天下', '原形畢露'],
      antonyms: ['撲朔迷離', '雲裡霧裡', '真假難辨'],
    },
  ],
};

/**
 * ============================================================================
 * 工具函式 (Utilities)
 * ============================================================================
 */
const levenshtein = (s: string, t: string): number => {
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  const arr: number[][] = [];
  for (let i = 0; i <= t.length; i++) {
    arr[i] = [i];
    for (let j = 1; j <= s.length; j++) {
      arr[i][j] =
        i === 0
          ? j
          : Math.min(
              arr[i - 1][j] + 1,
              arr[i][j - 1] + 1,
              arr[i - 1][j - 1] + (s[j - 1] === t[i - 1] ? 0 : 1)
            );
    }
  }
  return arr[t.length][s.length];
};

/** 產生缺字提示，例如「一毛不拔」→「一 _ 不 _」 */
const getCharMaskHint = (idiom: string): string => {
  const chars = Array.from(idiom.trim());
  if (chars.length <= 1) return idiom;
  if (chars.length === 2) return `${chars[0]} _`;
  return chars
    .map((ch, idx) => {
      if (ch === '，' || ch === '、' || ch === ' ') return ch;
      return idx === 0 || idx === 2 ? ch : '_';
    })
    .join(' ');
};

/** 測驗時遮蔽釋義中出現的成語本身，避免直接爆雷 */
const maskIdiomInDefinition = (definition: string, idiom: string): string => {
  if (!definition || !idiom) return definition || '無釋義';
  const escaped = idiom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return definition.replace(new RegExp(escaped, 'g'), '＿＿＿＿');
};

/** 拆解近義／反義成語字串 */
const splitTerms = (raw: string): string[] => {
  if (!raw) return [];
  return raw
    .split(/[、,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
};

/** 解析 RFC-4180 CSV（支援多行引號欄位與 UTF-8 BOM） */
const parseIdiomCSV = (csvText: string): IdiomCard[] => {
  const cleanedText = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < cleanedText.length; i++) {
    const ch = cleanedText[i];
    const next = cleanedText[i + 1];

    if (ch === '"' && inQuotes && next === '"') {
      current += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      row.push(current);
      current = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      row.push(current);
      if (row.some((cell) => cell.trim() !== '')) {
        rows.push(row);
      }
      row = [];
      current = '';
    } else {
      current += ch;
    }
  }
  if (current || row.length > 0) {
    row.push(current);
    if (row.some((cell) => cell.trim() !== '')) {
      rows.push(row);
    }
  }

  if (rows.length === 0) return [];

  const firstRow = rows[0].map((c) => c.trim().toLowerCase());
  const hasHeader =
    firstRow.includes('idiom') || firstRow.includes('成語') || firstRow[0] === 'id';

  const headerMap: Record<string, number> = {};
  if (hasHeader) {
    rows[0].forEach((col, idx) => {
      headerMap[col.trim().toLowerCase()] = idx;
    });
  }

  const dataRows = hasHeader ? rows.slice(1) : rows;

  const getCol = (r: string[], keys: string[], fallbackIdx: number): string => {
    for (const k of keys) {
      if (headerMap[k] !== undefined) {
        return (r[headerMap[k]] || '').trim();
      }
    }
    return (r[fallbackIdx] || '').trim();
  };

  return dataRows
    .map((r, index): IdiomCard | null => {
      const idiom = getCol(r, ['idiom', '成語'], 1);
      if (!idiom) return null;

      const id = getCol(r, ['id', '編號'], 0) || String(index + 1);
      const zhuyin = getCol(r, ['zhuyin', '注音'], 2);
      const definition = getCol(r, ['definition', '釋義'], 3);
      const examplesRaw = getCol(r, ['examples', '例句'], 4);
      const synonymsRaw = getCol(r, ['synonyms', '近義成語'], 5);
      const antonymsRaw = getCol(r, ['antonyms', '反義成語'], 6);

      const examples = examplesRaw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      return {
        id,
        order: index + 1,
        idiom,
        zhuyin,
        definition,
        examples,
        synonyms: splitTerms(synonymsRaw),
        antonyms: splitTerms(antonymsRaw),
      };
    })
    .filter((card): card is IdiomCard => card !== null);
};

const readFileAsync = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve((e.target?.result as string) || '');
    reader.onerror = (e) => reject(e);
    reader.readAsText(file, 'utf-8');
  });

/**
 * ============================================================================
 * 子組件
 * ============================================================================
 */
const Navigation: React.FC<{
  currentView: 'learner' | 'quiz' | 'uploader';
  setCurrentView: (view: 'learner' | 'quiz' | 'uploader') => void;
  quizInputRef: React.RefObject<HTMLInputElement | null>;
}> = ({ currentView, setCurrentView, quizInputRef }) => (
  <div className="w-full max-w-xl mb-4">
    <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner border border-slate-200/60 w-full">
      <button
        onClick={() => setCurrentView('learner')}
        className={`flex-1 py-1.5 sm:py-2 rounded-lg text-sm sm:text-base font-bold transition-all duration-200 flex items-center justify-center gap-1.5 whitespace-nowrap ${
          currentView === 'learner'
            ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/50'
            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
        }`}
      >
        <Play size={16} /> 學習
      </button>
      <button
        onClick={() => {
          setCurrentView('quiz');
          setTimeout(() => quizInputRef.current?.focus(), 100);
        }}
        className={`flex-1 py-1.5 sm:py-2 rounded-lg text-sm sm:text-base font-bold transition-all duration-200 flex items-center justify-center gap-1.5 whitespace-nowrap ${
          currentView === 'quiz'
            ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/50'
            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
        }`}
      >
        <Edit3 size={16} /> 測驗
      </button>
      <button
        onClick={() => setCurrentView('uploader')}
        className={`flex-1 py-1.5 sm:py-2 rounded-lg text-sm sm:text-base font-bold transition-all duration-200 flex items-center justify-center gap-1.5 whitespace-nowrap ${
          currentView === 'uploader'
            ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/50'
            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
        }`}
      >
        <Upload size={16} /> 題庫管理
      </button>
    </div>
  </div>
);

const DeckSelector: React.FC<{
  cloudDecks: IdiomDeck[];
  localDecks: IdiomDeck[];
  selectedDeckId: string;
  setSelectedDeckId: (id: string) => void;
  onRandomDeck: () => void;
  onGoToUploader: () => void;
  isLoadingIndex: boolean;
}> = ({
  cloudDecks,
  localDecks,
  selectedDeckId,
  setSelectedDeckId,
  onRandomDeck,
  onGoToUploader,
  isLoadingIndex,
}) => (
  <div className="w-full max-w-xl mb-5 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
    <div className="flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-600 whitespace-nowrap">
          <Folder size={16} className="text-indigo-500" />
          <span>成語題庫：</span>
        </div>

        <select
          value={selectedDeckId}
          onChange={(e) => setSelectedDeckId(e.target.value)}
          disabled={isLoadingIndex}
          className="flex-1 bg-slate-50 border border-slate-200 text-slate-800 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block w-full p-2.5 outline-none transition-colors"
        >
          {cloudDecks.length > 0 && (
            <optgroup label={`Firebase 雲端題庫 (${cloudDecks.length} 組)`}>
              {cloudDecks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name} ({deck.count} 則)
                </option>
              ))}
            </optgroup>
          )}

          <optgroup label="內建範例（體驗用）">
            <option value={SAMPLE_DECK.id}>
              {SAMPLE_DECK.name} ({SAMPLE_DECK.count} 則)
            </option>
          </optgroup>

          {localDecks.length > 0 && (
            <optgroup label={`本機暫存題庫 (${localDecks.length} 組)`}>
              {localDecks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name} ({deck.count} 則)
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>

      {/* 操作按鈕列：隨機選一組 + 管理/上傳雲端 */}
      <div className="flex items-center gap-2">
        <button
          onClick={onRandomDeck}
          disabled={cloudDecks.length + localDecks.length === 0}
          className="flex-1 flex items-center justify-center gap-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:from-slate-300 disabled:to-slate-300 disabled:cursor-not-allowed text-white py-2.5 px-4 rounded-xl text-sm font-bold transition-all shadow-sm hover:shadow active:scale-95"
          title="從雲端題庫中隨機挑選一組開始練習"
        >
          <Shuffle size={16} />
          隨機選一組練習
        </button>

        <button
          onClick={onGoToUploader}
          className="flex items-center justify-center bg-indigo-50 hover:bg-indigo-100 text-indigo-700 py-2.5 px-4 rounded-xl text-sm font-bold transition-colors flex-shrink-0 border border-indigo-100"
        >
          <Cloud size={15} className="mr-1.5" /> 雲端題庫
        </button>
      </div>
    </div>
  </div>
);

const InfoModal: React.FC<{ setShowInfo: (val: boolean) => void }> = ({ setShowInfo }) => (
  <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
      <div className="flex justify-between items-center p-5 border-b border-slate-100 bg-slate-50">
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          <Info size={20} className="text-indigo-600" />
          操作說明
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
          本系統已串接 Firebase Firestore 雲端資料庫（保留原始 CSV 格式），您可在「題庫管理」一次批次上傳 56 組 CSV 檔，之後即可隨時隨地切換或點擊「隨機選一組練習」。
        </p>
        <ul className="space-y-2 pt-1">
          <li>
            <kbd className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs mr-2">Space</kbd>
            卡片翻面（顯示釋義、例句與近反義詞）
          </li>
          <li>
            <kbd className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs mr-2">Enter</kbd>
            語音朗讀 zh-TW（正面讀成語／背面讀釋義；測驗模式為送出答案）
          </li>
          <li>
            <kbd className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs mr-2">1~4</kbd>
            翻面後快速評分：Again / Hard / Good / Easy
          </li>
        </ul>
      </div>
      <div className="p-4 border-t border-slate-100 bg-slate-50">
        <button
          onClick={() => setShowInfo(false)}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl font-medium transition-colors"
        >
          我知道了
        </button>
      </div>
    </div>
  </div>
);

const ConfirmClearModal: React.FC<{
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ onConfirm, onCancel }) => (
  <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
      <div className="p-6 text-center">
        <div className="w-12 h-12 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertTriangle size={24} />
        </div>
        <h3 className="text-lg font-bold text-slate-800 mb-2">確定要清除所有本機暫存題庫？</h3>
        <p className="text-sm text-slate-500">
          此操作只會清除瀏覽器本機暫存的題庫，不會影響 Firebase 雲端資料庫裡的題庫。
        </p>
      </div>
      <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3">
        <button
          onClick={onCancel}
          className="flex-1 py-2.5 rounded-xl font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition-colors"
        >
          取消
        </button>
        <button
          onClick={onConfirm}
          className="flex-1 py-2.5 rounded-xl font-medium text-white bg-red-600 hover:bg-red-700 transition-colors"
        >
          確定清除
        </button>
      </div>
    </div>
  </div>
);

/**
 * ============================================================================
 * 主元件 App
 * ============================================================================
 */
const App: React.FC = () => {
  // --- 系統與題庫狀態 ---
  const [currentView, setCurrentView] = useState<'learner' | 'quiz' | 'uploader'>('learner');
  const [cloudDecks, setCloudDecks] = useState<IdiomDeck[]>([]);
  const [isLoadingIndex, setIsLoadingIndex] = useState<boolean>(true);
  const [cloudIndexError, setCloudIndexError] = useState<string | null>(null);

  const [localDecks, setLocalDecks] = useState<IdiomDeck[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved) as IdiomDeck[];
      return Array.isArray(parsed)
        ? parsed.map((d) => ({ ...d, source: 'local' as const }))
        : [];
    } catch {
      return [];
    }
  });

  const [selectedDeckId, setSelectedDeckId] = useState<string>(SAMPLE_DECK.id);
  const [isLoadingDeck, setIsLoadingDeck] = useState<boolean>(false);
  const [deckLoadError, setDeckLoadError] = useState<string | null>(null);
  const [randomToast, setRandomToast] = useState<string | null>(null);

  // 記憶體快取：避免重複讀取同一份雲端 CSV
  const cloudCacheRef = useRef<Map<string, IdiomCard[]>>(new Map());

  // --- 語音開關 ---
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);

  // --- 學習端狀態 ---
  const [cards, setCards] = useState<IdiomCard[]>([]);
  const [reviewQueue, setReviewQueue] = useState<IdiomCard[]>([]);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [stats, setStats] = useState<Stats>({ again: 0, hard: 0, good: 0, easy: 0 });
  const [showInfo, setShowInfo] = useState<boolean>(false);
  const [showClearConfirm, setShowClearConfirm] = useState<boolean>(false);

  // --- 測驗端狀態 ---
  const [quizQueue, setQuizQueue] = useState<IdiomCard[]>([]);
  const [quizStats, setQuizStats] = useState<QuizStats>({ easy: 0, hard: 0, again: 0 });
  const [quizState, setQuizState] = useState<'typing' | 'revealed'>('typing');
  const [quizInput, setQuizInput] = useState<string>('');
  const [quizResult, setQuizResult] = useState<keyof QuizStats>('again');
  const [hintMode, setHintMode] = useState<HintMode>('mask');
  const quizInputRef = useRef<HTMLInputElement | null>(null);

  // --- 上傳管理狀態 ---
  const [uploadMessage, setUploadMessage] = useState<UploadMessage | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
    fileName: string;
  } | null>(null);
  const [deletingCloudId, setDeletingCloudId] = useState<string | null>(null);
  const cloudUploadInputRef = useRef<HTMLInputElement | null>(null);
  const localImportInputRef = useRef<HTMLInputElement | null>(null);

  // 載入雲端題庫目錄
  const loadCloudIndex = useCallback(async (autoSelectFirst = false) => {
    setIsLoadingIndex(true);
    setCloudIndexError(null);
    try {
      const list = await fetchCloudDeckIndex();
      setCloudDecks(list);
      if (autoSelectFirst && list.length > 0) {
        setSelectedDeckId((prev) => (prev === SAMPLE_DECK.id ? list[0].id : prev));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '無法連線至 Firebase Firestore';
      setCloudIndexError(msg);
    } finally {
      setIsLoadingIndex(false);
    }
  }, []);

  // 啟動時自動讀取 Firestore 題庫索引
  useEffect(() => {
    loadCloudIndex(true);
  }, [loadCloudIndex]);

  // 同步儲存本機暫存題庫至 localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localDecks));
    } catch (err) {
      console.warn('無法寫入 localStorage（可能超出瀏覽器容量限制）:', err);
    }
  }, [localDecks]);

  // 套用已載入的卡片到學習與測驗狀態
  const applyDeckCards = useCallback((loadedCards: IdiomCard[]) => {
    setCards(loadedCards);
    setReviewQueue([...loadedCards]);
    setQuizQueue([...loadedCards]);
    setStats({ again: 0, hard: 0, good: 0, easy: 0 });
    setQuizStats({ easy: 0, hard: 0, again: 0 });
    setQuizState('typing');
    setQuizInput('');
    setIsFlipped(false);
  }, []);

  // 切換題庫時載入對應卡片（支援雲端 Firestore、本機暫存、內建範例）
  useEffect(() => {
    let cancelled = false;
    setDeckLoadError(null);

    if (selectedDeckId === SAMPLE_DECK.id) {
      setIsLoadingDeck(false);
      applyDeckCards(SAMPLE_DECK.cards);
      return;
    }

    const localDeck = localDecks.find((d) => d.id === selectedDeckId);
    if (localDeck) {
      setIsLoadingDeck(false);
      applyDeckCards(localDeck.cards);
      return;
    }

    const cloudDeck = cloudDecks.find((d) => d.id === selectedDeckId);
    if (cloudDeck) {
      const cached = cloudCacheRef.current.get(cloudDeck.id);
      if (cached) {
        setIsLoadingDeck(false);
        applyDeckCards(cached);
        return;
      }

      const fetchContent = async () => {
        setIsLoadingDeck(true);
        try {
          const csvText = await fetchCloudDeckCSV(cloudDeck.id);
          const parsed = parseIdiomCSV(csvText);
          if (parsed.length === 0) {
            throw new Error(`雲端題庫「${cloudDeck.name}」內容為空或無法解析`);
          }
          if (!cancelled) {
            cloudCacheRef.current.set(cloudDeck.id, parsed);
            applyDeckCards(parsed);
          }
        } catch (err) {
          if (!cancelled) {
            const msg = err instanceof Error ? err.message : '從 Firestore 讀取題庫失敗';
            setDeckLoadError(msg);
            applyDeckCards([]);
          }
        } finally {
          if (!cancelled) {
            setIsLoadingDeck(false);
          }
        }
      };

      fetchContent();
      return () => {
        cancelled = true;
      };
    }

    applyDeckCards([]);
    return () => {
      cancelled = true;
    };
  }, [selectedDeckId, localDecks, cloudDecks, applyDeckCards]);

  // --- 隨機挑選一組題庫 ---
  const handleRandomDeck = useCallback(() => {
    // 優先從 Firebase 雲端題庫中隨機抽選；若雲端尚未上傳，則從本機暫存題庫抽
    const pool: IdiomDeck[] = cloudDecks.length > 0 ? cloudDecks : localDecks;
    if (pool.length === 0) return;

    const candidates = pool.length > 1 ? pool.filter((d) => d.id !== selectedDeckId) : pool;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    setSelectedDeckId(picked.id);
    setRandomToast(`已為您隨機抽選：${picked.name}`);
    setTimeout(() => {
      setRandomToast((prev) => (prev === `已為您隨機抽選：${picked.name}` ? null : prev));
    }, 2800);
  }, [cloudDecks, localDecks, selectedDeckId]);

  // --- 中文語音朗讀 (zh-TW) ---
  const speak = useCallback((text: string) => {
    if (!text || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-TW';
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn('語音朗讀失敗:', err);
    }
  }, []);

  const playCurrentAudio = useCallback(() => {
    if (reviewQueue.length === 0) return;
    const currentCard = reviewQueue[0];
    if (!isFlipped) {
      speak(currentCard.idiom);
    } else {
      speak(currentCard.definition || currentCard.examples[0] || currentCard.idiom);
    }
  }, [reviewQueue, isFlipped, speak]);

  useEffect(() => {
    if (autoSpeak && currentView === 'learner' && reviewQueue.length > 0 && !isLoadingDeck) {
      playCurrentAudio();
    }
  }, [autoSpeak, reviewQueue.length, isFlipped, playCurrentAudio, currentView, isLoadingDeck]);

  // --- 批次上傳 CSV 到 Firebase Firestore ---
  const handleBatchUploadToCloud = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []).sort((a, b) =>
      a.name.localeCompare(b.name, 'zh-Hant', { numeric: true })
    );
    if (!files.length) return;

    setUploadMessage(null);
    setUploadProgress({ current: 0, total: files.length, fileName: files[0].name });

    let successCount = 0;
    let totalIdioms = 0;
    let firstUploadedId = '';
    const failedFiles: string[] = [];

    try {
      // 每次併發上傳 4 個檔案，兼顧速度與穩定度
      const CONCURRENCY = 4;
      let completed = 0;

      for (let i = 0; i < files.length; i += CONCURRENCY) {
        const batch = files.slice(i, i + CONCURRENCY);
        await Promise.all(
          batch.map(async (file) => {
            try {
              const csvText = await readFileAsync(file);
              const parsedCards = parseIdiomCSV(csvText);
              if (parsedCards.length === 0) {
                failedFiles.push(`${file.name} (無有效成語)`);
                return;
              }

              const baseName = file.name.replace(/\.[^/.]+$/, '');
              // 清理 ID 中不適合做為 Firestore Document ID 的字元
              const deckId = baseName.replace(/[/\\#?[\]]+/g, '_');

              await saveCloudDeck(deckId, baseName, parsedCards.length, csvText);
              cloudCacheRef.current.set(deckId, parsedCards);

              successCount += 1;
              totalIdioms += parsedCards.length;
              if (!firstUploadedId) firstUploadedId = deckId;
            } catch (err) {
              const reason = err instanceof Error ? err.message : '上傳失敗';
              failedFiles.push(`${file.name} (${reason})`);
            } finally {
              completed += 1;
              setUploadProgress({
                current: completed,
                total: files.length,
                fileName: file.name,
              });
            }
          })
        );
      }

      // 重新抓取雲端清單
      await loadCloudIndex(false);
      if (firstUploadedId) {
        setSelectedDeckId(firstUploadedId);
      }

      if (failedFiles.length === 0) {
        setUploadMessage({
          type: 'success',
          text: `成功上傳 ${successCount} 組題庫（共 ${totalIdioms} 則成語）至 Firebase Firestore！`,
        });
      } else if (successCount > 0) {
        setUploadMessage({
          type: 'error',
          text: `已上傳 ${successCount} 組，另有 ${failedFiles.length} 個失敗：${failedFiles[0]}`,
        });
      } else {
        setUploadMessage({
          type: 'error',
          text: `上傳失敗：${failedFiles[0] || '請確認 Firestore 規則與 CSV 格式'}`,
        });
      }
    } finally {
      setUploadProgress(null);
      if (event.target) event.target.value = '';
    }
  };

  // --- 刪除單一雲端題庫 ---
  const handleDeleteCloudDeck = async (deckId: string) => {
    setDeletingCloudId(deckId);
    setUploadMessage(null);
    try {
      await deleteCloudDeckById(deckId);
      cloudCacheRef.current.delete(deckId);
      setCloudDecks((prev) => {
        const next = prev.filter((d) => d.id !== deckId);
        if (selectedDeckId === deckId) {
          setSelectedDeckId(next[0]?.id || SAMPLE_DECK.id);
        }
        return next;
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '刪除雲端題庫失敗';
      setUploadMessage({ type: 'error', text: msg });
    } finally {
      setDeletingCloudId(null);
    }
  };

  // --- 批次匯入本機暫存 CSV（備用） ---
  const handleBatchImportLocalCSV = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    setUploadMessage(null);
    const importedDecks: IdiomDeck[] = [];

    try {
      for (const file of files) {
        const text = await readFileAsync(file);
        const parsedCards = parseIdiomCSV(text);
        if (parsedCards.length === 0) continue;

        const baseName = file.name.replace(/\.[^/.]+$/, '');
        const id = `local_${baseName}`;
        importedDecks.push({
          id,
          name: baseName,
          count: parsedCards.length,
          uploadedAt: new Date().toISOString(),
          cards: parsedCards,
          source: 'local',
        });
      }

      if (importedDecks.length === 0) {
        setUploadMessage({
          type: 'error',
          text: '無法解析選取的 CSV，請確認檔案包含「idiom / 成語」欄位。',
        });
        return;
      }

      setLocalDecks((prev) => {
        const map = new Map<string, IdiomDeck>();
        prev.forEach((d) => map.set(d.id, d));
        importedDecks.forEach((d) => map.set(d.id, d));
        return Array.from(map.values()).sort((a, b) =>
          a.name.localeCompare(b.name, 'zh-Hant', { numeric: true })
        );
      });

      setSelectedDeckId(importedDecks[0].id);
      setUploadMessage({
        type: 'success',
        text: `已暫存 ${importedDecks.length} 組題庫至本機瀏覽器。`,
      });
    } catch (error) {
      console.warn('CSV import error:', error);
      setUploadMessage({ type: 'error', text: '讀取 CSV 檔案時發生錯誤。' });
    } finally {
      if (event.target) event.target.value = '';
    }
  };

  const handleDeleteLocalDeck = (deckId: string) => {
    setLocalDecks((prev) => {
      const next = prev.filter((d) => d.id !== deckId);
      if (selectedDeckId === deckId) {
        setSelectedDeckId(cloudDecks[0]?.id || next[0]?.id || SAMPLE_DECK.id);
      }
      return next;
    });
  };

  const confirmClearAllLocalDecks = () => {
    setLocalDecks([]);
    if (selectedDeckId.startsWith('local_')) {
      setSelectedDeckId(cloudDecks[0]?.id || SAMPLE_DECK.id);
    }
    setUploadMessage(null);
    setShowClearConfirm(false);
  };

  // --- SRS 學習操作 ---
  const processSRS = useCallback((action: keyof Stats) => {
    setStats((prev) => ({ ...prev, [action]: prev[action] + 1 }));

    setReviewQueue((prevQueue) => {
      if (prevQueue.length === 0) return prevQueue;
      const currentCard = prevQueue[0];
      const newQueue = [...prevQueue.slice(1)];

      if (action === 'again') {
        newQueue.splice(Math.min(1, newQueue.length), 0, currentCard);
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

  const restartPractice = () => {
    setReviewQueue([...cards]);
    setStats({ again: 0, hard: 0, good: 0, easy: 0 });
    setIsFlipped(false);
  };

  // --- 測驗邏輯 ---
  const handleQuizSubmit = (forceAgain = false) => {
    if (quizState === 'revealed' || quizQueue.length === 0) return;

    const target = quizQueue[0].idiom.trim();
    let result: keyof QuizStats = 'again';

    if (forceAgain) {
      result = 'again';
    } else {
      const input = quizInput.trim();
      if (input === target) {
        result = 'easy';
      } else if (!input) {
        result = 'again';
      } else {
        const dist = levenshtein(input, target);
        result = dist <= 1 && target.length >= 3 ? 'hard' : 'again';
      }
    }

    setQuizResult(result);
    setQuizStats((prev) => ({ ...prev, [result]: prev[result] + 1 }));
    setQuizState('revealed');
    if (autoSpeak) speak(target);
  };

  const nextQuizCard = useCallback(() => {
    if (quizState !== 'revealed' || quizQueue.length === 0) return;

    setQuizQueue((prev) => {
      const current = prev[0];
      const rest = prev.slice(1);
      if (quizResult === 'again') {
        rest.push(current);
      }
      return rest;
    });
    setQuizState('typing');
    setQuizInput('');
    setTimeout(() => quizInputRef.current?.focus(), 50);
  }, [quizState, quizQueue.length, quizResult]);

  const restartQuiz = () => {
    setQuizQueue([...cards]);
    setQuizStats({ easy: 0, hard: 0, again: 0 });
    setQuizState('typing');
    setQuizInput('');
    setTimeout(() => quizInputRef.current?.focus(), 50);
  };

  // 學習模式鍵盤快捷鍵
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showInfo || currentView !== 'learner' || reviewQueue.length === 0 || isLoadingDeck) return;

      if (e.key === 'Enter') {
        e.preventDefault();
        playCurrentAudio();
      } else if (e.code === 'Space') {
        e.preventDefault();
        toggleFlip();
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
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    playCurrentAudio,
    isFlipped,
    reviewQueue.length,
    showInfo,
    processSRS,
    toggleFlip,
    currentView,
    isLoadingDeck,
  ]);

  // 測驗模式顯示答案後按 Enter 進下一題
  useEffect(() => {
    if (currentView !== 'quiz' || quizState !== 'revealed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        nextQuizCard();
      }
    };
    const timer = setTimeout(() => window.addEventListener('keydown', onKeyDown), 120);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [currentView, quizState, nextQuizCard]);

  const currentCard = reviewQueue[0];
  const currentQuizCard = quizQueue[0];

  // 共用載入中 / 雲端讀取錯誤卡片
  const renderLoadingOrError = () => {
    if (isLoadingDeck) {
      return (
        <div className="w-full bg-white rounded-3xl shadow-sm border border-slate-200 p-12 flex flex-col items-center justify-center text-slate-500">
          <Loader2 size={36} className="animate-spin text-indigo-500 mb-3" />
          <p className="text-sm font-medium">正在從 Firebase Firestore 載入成語題庫...</p>
        </div>
      );
    }

    if (deckLoadError) {
      return (
        <div className="w-full bg-white rounded-3xl shadow-sm border border-amber-200 p-8 text-center">
          <div className="w-14 h-14 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle size={28} />
          </div>
          <h3 className="text-lg font-bold text-slate-800 mb-2">載入雲端題庫時發生問題</h3>
          <p className="text-sm text-slate-500 mb-5 leading-relaxed">{deckLoadError}</p>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              onClick={() => loadCloudIndex(false)}
              className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 px-4 rounded-xl text-sm font-bold transition-colors"
            >
              <RefreshCw size={16} /> 重新連線
            </button>
            <button
              onClick={() => setSelectedDeckId(SAMPLE_DECK.id)}
              className="flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 px-4 rounded-xl text-sm font-bold transition-colors"
            >
              <Sparkles size={16} /> 切換回範例題庫試玩
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 h-12 flex items-center justify-between">
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-base">
            <BookOpen size={18} />
            <span>成語 SRS 閃卡</span>
            <span
              className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                cloudIndexError
                  ? 'bg-red-50 text-red-600 border-red-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              <Cloud size={12} />
              {isLoadingIndex
                ? '連線中...'
                : cloudIndexError
                ? 'Firestore 離線'
                : `雲端 ${cloudDecks.length} 組`}
            </span>
          </div>
          <button
            onClick={() => setAutoSpeak((v) => !v)}
            className={`text-xs font-bold px-2.5 py-1 rounded-full border flex items-center gap-1 transition-colors ${
              autoSpeak
                ? 'bg-indigo-50 text-indigo-600 border-indigo-200'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
            title="切換自動語音朗讀"
          >
            {autoSpeak ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {autoSpeak ? '自動朗讀：開' : '自動朗讀：關'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center py-4 px-4">
        <Navigation
          currentView={currentView}
          setCurrentView={setCurrentView}
          quizInputRef={quizInputRef}
        />

        {/* 隨機抽選提示 Toast */}
        {randomToast && (
          <div className="w-full max-w-xl mb-3 bg-indigo-600 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-md flex items-center justify-center gap-2">
            <Shuffle size={15} />
            <span>{randomToast}</span>
          </div>
        )}

        {/* ========================================== */}
        {/* 模式 1：題庫管理 (批次上傳至 Firestore)     */}
        {/* ========================================== */}
        {currentView === 'uploader' && (
          <div className="w-full max-w-xl space-y-5">
            {/* 雲端批次上傳區塊 */}
            <div className="bg-white p-7 rounded-2xl shadow-sm border border-slate-200 text-center">
              <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner">
                <Cloud size={28} />
              </div>
              <h2 className="text-xl font-bold mb-1.5 text-slate-800">
                批次上傳 CSV 至 Firebase Firestore
              </h2>
              <p className="text-slate-500 mb-5 text-sm leading-relaxed">
                已連接專案 <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs">{appB.options.projectId}</code>。一次全選您的 56 個 <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs">idiom_*.csv</code> 檔案，即可保留原始 CSV 格式同步至雲端。
              </p>

              <button
                onClick={() => cloudUploadInputRef.current?.click()}
                disabled={Boolean(uploadProgress)}
                className="flex items-center justify-center w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white py-3.5 px-6 rounded-xl font-bold transition-colors shadow-md hover:shadow-lg active:scale-95 duration-200"
              >
                {uploadProgress ? (
                  <>
                    <Loader2 className="mr-2 animate-spin" size={20} />
                    上傳中 ({uploadProgress.current} / {uploadProgress.total})...
                  </>
                ) : (
                  <>
                    <FileUp className="mr-2" size={20} />
                    選擇多個 CSV 批次上傳至雲端（可全選 56 檔）
                  </>
                )}
              </button>
              <input
                type="file"
                multiple
                accept=".csv"
                ref={cloudUploadInputRef}
                onChange={handleBatchUploadToCloud}
                className="hidden"
              />

              {/* 上傳進度條 */}
              {uploadProgress && (
                <div className="mt-4 text-left">
                  <div className="flex justify-between text-xs text-slate-500 mb-1">
                    <span className="truncate pr-2">正在處理：{uploadProgress.fileName}</span>
                    <span className="font-mono font-bold">
                      {Math.round((uploadProgress.current / uploadProgress.total) * 100)}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-indigo-600 h-full transition-all duration-200"
                      style={{
                        width: `${(uploadProgress.current / uploadProgress.total) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {uploadMessage && (
                <div
                  className={`mt-4 p-3.5 rounded-xl flex items-center justify-center gap-2 text-sm font-medium text-left ${
                    uploadMessage.type === 'success'
                      ? 'bg-green-50 text-green-700 border border-green-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {uploadMessage.type === 'success' ? (
                    <CheckCircle size={18} className="flex-shrink-0" />
                  ) : (
                    <Info size={18} className="flex-shrink-0" />
                  )}
                  <span>{uploadMessage.text}</span>
                </div>
              )}

              {cloudIndexError && (
                <div className="mt-4 p-3.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs text-left leading-relaxed">
                  <strong>Firestore 連線提示：</strong> {cloudIndexError}
                </div>
              )}
            </div>

            {/* 雲端題庫列表 */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <Database size={17} className="text-indigo-500" />
                  Firebase 雲端題庫 ({cloudDecks.length} 組)
                </h3>
                <div className="flex items-center gap-2">
                  {cloudDecks.length > 0 && (
                    <button
                      onClick={() => {
                        handleRandomDeck();
                        setCurrentView('learner');
                      }}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition-colors"
                    >
                      <Shuffle size={13} /> 隨機抽一組
                    </button>
                  )}
                  <button
                    onClick={() => loadCloudIndex(false)}
                    disabled={isLoadingIndex}
                    className="text-xs font-medium text-slate-500 hover:text-indigo-600 bg-slate-100 hover:bg-slate-200 p-1.5 rounded-lg transition-colors"
                    title="重新整理雲端清單"
                  >
                    <RefreshCw size={14} className={isLoadingIndex ? 'animate-spin' : ''} />
                  </button>
                </div>
              </div>

              {isLoadingIndex ? (
                <div className="py-8 flex items-center justify-center text-slate-400 text-sm gap-2">
                  <Loader2 size={18} className="animate-spin" /> 讀取雲端目錄中...
                </div>
              ) : cloudDecks.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-6">
                  雲端尚無題庫，請點擊上方按鈕一次選擇 56 個 CSV 檔上傳！
                </p>
              ) : (
                <ul className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {cloudDecks.map((deck) => (
                    <li
                      key={deck.id}
                      className={`flex justify-between items-center p-3 rounded-lg border transition-colors ${
                        deck.id === selectedDeckId
                          ? 'bg-indigo-50/60 border-indigo-200'
                          : 'hover:bg-slate-50 border-slate-100'
                      }`}
                    >
                      <button
                        onClick={() => {
                          setSelectedDeckId(deck.id);
                          setCurrentView('learner');
                        }}
                        className="flex-1 text-left truncate pr-2"
                      >
                        <span className="font-bold text-slate-700">{deck.name}</span>
                        <span className="text-xs text-slate-400 ml-2">({deck.count} 則)</span>
                      </button>
                      <button
                        onClick={() => handleDeleteCloudDeck(deck.id)}
                        disabled={deletingCloudId === deck.id}
                        className="text-slate-400 hover:text-red-500 hover:bg-red-50 p-1.5 rounded-md transition-colors disabled:opacity-40"
                        title="從雲端刪除此組題庫"
                      >
                        {deletingCloudId === deck.id ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Trash2 size={16} />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 本機暫存匯入（備用） */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-600">
                  本機暫存題庫 ({localDecks.length} 組，不寫入雲端)
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => localImportInputRef.current?.click()}
                    className="text-xs font-bold text-slate-600 hover:text-indigo-600 bg-slate-100 hover:bg-indigo-50 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    + 暫存匯入
                  </button>
                  {localDecks.length > 0 && (
                    <button
                      onClick={() => setShowClearConfirm(true)}
                      className="text-xs text-red-500 hover:text-red-600 font-medium hover:underline"
                    >
                      清除
                    </button>
                  )}
                </div>
                <input
                  type="file"
                  multiple
                  accept=".csv"
                  ref={localImportInputRef}
                  onChange={handleBatchImportLocalCSV}
                  className="hidden"
                />
              </div>

              {localDecks.length > 0 && (
                <ul className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                  {localDecks.map((deck) => (
                    <li
                      key={deck.id}
                      className="flex justify-between items-center p-2.5 rounded-lg border border-slate-100 hover:bg-slate-50 text-sm"
                    >
                      <button
                        onClick={() => {
                          setSelectedDeckId(deck.id);
                          setCurrentView('learner');
                        }}
                        className="flex-1 text-left truncate pr-2"
                      >
                        <span className="font-medium text-slate-700">{deck.name}</span>
                        <span className="text-xs text-slate-400 ml-2">({deck.count} 則)</span>
                      </button>
                      <button
                        onClick={() => handleDeleteLocalDeck(deck.id)}
                        className="text-slate-400 hover:text-red-500 p-1 rounded"
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {(currentView === 'learner' || currentView === 'quiz') && (
          <DeckSelector
            cloudDecks={cloudDecks}
            localDecks={localDecks}
            selectedDeckId={selectedDeckId}
            setSelectedDeckId={setSelectedDeckId}
            onRandomDeck={handleRandomDeck}
            onGoToUploader={() => setCurrentView('uploader')}
            isLoadingIndex={isLoadingIndex}
          />
        )}

        {/* ========================================== */}
        {/* 模式 2：成語學習模式 (SRS 翻卡)             */}
        {/* ========================================== */}
        {currentView === 'learner' && (
          <div className="w-full max-w-xl flex flex-col items-center">
            {isLoadingDeck || deckLoadError ? (
              renderLoadingOrError()
            ) : cards.length > 0 ? (
              reviewQueue.length === 0 ? (
                <div className="bg-white p-10 rounded-3xl shadow-xl w-full text-center border border-slate-100">
                  <div className="w-20 h-20 bg-amber-100 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner">
                    <Trophy size={42} />
                  </div>
                  <h1 className="text-2xl font-bold mb-2 text-slate-800">本組練習完成！</h1>
                  <p className="text-slate-500 mb-6 text-sm">您已將本組所有成語標記為 Easy</p>

                  <div className="bg-slate-50 p-5 rounded-2xl mb-6 space-y-2.5 border border-slate-100 text-left text-sm">
                    <div className="flex justify-between">
                      <span className="text-red-500 font-medium">Again</span>
                      <span className="font-bold text-slate-700">{stats.again} 次</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-orange-500 font-medium">Hard</span>
                      <span className="font-bold text-slate-700">{stats.hard} 次</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-green-600 font-medium">Good</span>
                      <span className="font-bold text-slate-700">{stats.good} 次</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-2.5">
                      <span className="text-blue-600 font-medium">Easy</span>
                      <span className="font-bold text-slate-700">{stats.easy} 次</span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      onClick={restartPractice}
                      className="flex-1 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 py-3.5 px-4 rounded-xl font-medium transition-colors"
                    >
                      <RefreshCw size={18} className="mr-2" /> 重新練習此組
                    </button>
                    <button
                      onClick={handleRandomDeck}
                      className="flex-1 flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 px-4 rounded-xl font-medium transition-colors shadow-md"
                    >
                      <Shuffle size={18} className="mr-2" /> 隨機換下一組
                    </button>
                  </div>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center">
                  {/* 進度列 */}
                  <div className="w-full flex items-center gap-2 md:gap-3 mb-4 px-1">
                    <span className="flex-shrink-0 text-sm font-bold text-slate-600 font-mono">
                      {reviewQueue.length} / {cards.length}
                    </span>
                    <div className="flex-shrink-0 flex items-center gap-1">
                      <span className="text-red-500 bg-red-50 px-1.5 py-0.5 rounded text-xs font-bold">
                        {stats.again}
                      </span>
                      <span className="text-orange-500 bg-orange-50 px-1.5 py-0.5 rounded text-xs font-bold">
                        {stats.hard}
                      </span>
                      <span className="text-green-600 bg-green-50 px-1.5 py-0.5 rounded text-xs font-bold">
                        {stats.good}
                      </span>
                      <span className="text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded text-xs font-bold">
                        {stats.easy}
                      </span>
                    </div>
                    <div className="flex-1 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-indigo-500 h-full transition-all duration-300"
                        style={{
                          width: `${((cards.length - reviewQueue.length) / cards.length) * 100}%`,
                        }}
                      />
                    </div>
                    <button
                      onClick={() => setShowInfo(true)}
                      className="text-slate-400 hover:text-indigo-600 bg-white shadow-sm border border-slate-200 p-1.5 rounded-full"
                      title="操作說明"
                    >
                      <Info size={16} />
                    </button>
                  </div>

                  {/* 成語閃卡主體 */}
                  <div
                    onClick={toggleFlip}
                    className={`relative w-full bg-white rounded-3xl shadow-xl border border-slate-100 min-h-[440px] max-h-[600px] flex flex-col overflow-hidden transition-shadow ${
                      !isFlipped ? 'cursor-pointer hover:shadow-2xl' : ''
                    }`}
                  >
                    {/* 正面：成語 + 注音 */}
                    {!isFlipped && currentCard && (
                      <div className="flex-1 flex flex-col items-center justify-center p-8 relative">
                        <div className="flex items-center justify-center gap-3 mb-4">
                          <h2 className="font-kai text-6xl md:text-7xl font-semibold text-slate-800 tracking-widest text-center">
                            {currentCard.idiom}
                          </h2>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              speak(currentCard.idiom);
                            }}
                            className="p-2.5 text-indigo-500 hover:bg-indigo-50 rounded-full transition-colors"
                            title="朗讀成語"
                          >
                            <Volume2 size={30} strokeWidth={2.2} />
                          </button>
                        </div>

                        {currentCard.zhuyin && (
                          <p className="text-lg md:text-xl text-indigo-600/90 font-medium tracking-wide text-center bg-indigo-50/70 px-4 py-1.5 rounded-full">
                            {currentCard.zhuyin}
                          </p>
                        )}

                        <p className="absolute bottom-6 text-slate-400 text-xs md:text-sm tracking-widest flex items-center gap-2 opacity-70">
                          <RotateCcw size={14} /> 點擊卡片或按{' '}
                          <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 text-[10px] font-mono">
                            Space
                          </kbd>{' '}
                          顯示釋義
                        </p>
                      </div>
                    )}

                    {/* 背面：釋義 + 精選例句 + 近／反義詞 */}
                    {isFlipped && currentCard && (
                      <div className="flex-1 flex flex-col bg-slate-800 text-slate-50 h-full overflow-hidden">
                        {/* 頂部小標：成語 + 注音 */}
                        <div className="px-5 py-3.5 bg-slate-900/70 border-b border-slate-700/70 flex items-center justify-between gap-2 flex-shrink-0">
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <span className="text-xl font-bold text-white tracking-wider">
                              {currentCard.idiom}
                            </span>
                            <span className="text-xs text-indigo-300">{currentCard.zhuyin}</span>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              speak(currentCard.idiom);
                            }}
                            className="p-1.5 text-indigo-300 hover:bg-slate-700 rounded-full transition-colors flex-shrink-0"
                            title="朗讀成語"
                          >
                            <Volume2 size={18} />
                          </button>
                        </div>

                        {/* 中間內容區 */}
                        <div className="flex-1 p-5 space-y-4 overflow-y-auto">
                          {/* 釋義 */}
                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                                釋義
                              </span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  speak(currentCard.definition);
                                }}
                                className="flex items-center gap-1 text-xs text-indigo-300 hover:text-indigo-200 bg-slate-700/70 hover:bg-slate-700 px-2 py-1 rounded-md transition-colors"
                              >
                                <Volume2 size={13} /> 朗讀釋義
                              </button>
                            </div>
                            <p className="text-slate-100 text-sm md:text-base leading-relaxed">
                              {currentCard.definition}
                            </p>
                          </div>

                          {/* 精選例句 */}
                          {currentCard.examples.length > 0 && (
                            <div>
                              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300 block mb-1.5">
                                例句
                              </span>
                              <div className="space-y-2">
                                {currentCard.examples.map((ex, idx) => (
                                  <div
                                    key={idx}
                                    className="flex items-start gap-2 p-2.5 bg-slate-700/50 rounded-xl"
                                  >
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        speak(ex);
                                      }}
                                      className="p-1 mt-0.5 text-emerald-300 hover:bg-slate-600 rounded-full flex-shrink-0 transition-colors"
                                      title="朗讀例句"
                                    >
                                      <Volume2 size={15} />
                                    </button>
                                    <p className="text-slate-100 text-sm leading-relaxed">{ex}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 近義／反義成語 */}
                          {(currentCard.synonyms.length > 0 || currentCard.antonyms.length > 0) && (
                            <div className="pt-1 space-y-2">
                              {currentCard.synonyms.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-bold text-sky-300 mr-1">近義</span>
                                  {currentCard.synonyms.map((term, i) => (
                                    <span
                                      key={i}
                                      className="text-xs bg-sky-500/15 text-sky-200 border border-sky-400/30 px-2 py-0.5 rounded-full"
                                    >
                                      {term}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {currentCard.antonyms.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-bold text-rose-300 mr-1">反義</span>
                                  {currentCard.antonyms.map((term, i) => (
                                    <span
                                      key={i}
                                      className="text-xs bg-rose-500/15 text-rose-200 border border-rose-400/30 px-2 py-0.5 rounded-full"
                                    >
                                      {term}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* 底部 SRS 評分按鈕 */}
                        <div className="p-3.5 bg-slate-900 border-t border-slate-700/60 flex-shrink-0">
                          <div className="grid grid-cols-4 gap-2">
                            <button
                              onClick={(e) => handleSRSClick(e, 'again')}
                              className="py-3 rounded-xl bg-slate-800 text-red-400 hover:bg-red-500/10 border border-slate-700 hover:border-red-500/40 font-bold text-sm transition-all active:scale-95"
                            >
                              Again
                            </button>
                            <button
                              onClick={(e) => handleSRSClick(e, 'hard')}
                              className="py-3 rounded-xl bg-slate-800 text-orange-400 hover:bg-orange-500/10 border border-slate-700 hover:border-orange-500/40 font-bold text-sm transition-all active:scale-95"
                            >
                              Hard
                            </button>
                            <button
                              onClick={(e) => handleSRSClick(e, 'good')}
                              className="py-3 rounded-xl bg-slate-800 text-green-400 hover:bg-green-500/10 border border-slate-700 hover:border-green-500/40 font-bold text-sm transition-all active:scale-95"
                            >
                              Good
                            </button>
                            <button
                              onClick={(e) => handleSRSClick(e, 'easy')}
                              className="py-3 rounded-xl bg-slate-800 text-blue-400 hover:bg-blue-500/10 border border-slate-700 hover:border-blue-500/40 font-bold text-sm transition-all active:scale-95"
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
            ) : (
              <div className="py-20 text-slate-400 flex flex-col items-center text-center px-4">
                <BookOpen size={48} className="mb-4 opacity-50" />
                <p className="text-sm">請先選擇題庫或點擊上方「匯入 CSV」載入成語</p>
              </div>
            )}
          </div>
        )}

        {/* ========================================== */}
        {/* 模式 3：成語測驗模式 (看釋義填成語)         */}
        {/* ========================================== */}
        {currentView === 'quiz' && (
          <div className="w-full max-w-xl flex flex-col items-center">
            {isLoadingDeck || deckLoadError ? (
              renderLoadingOrError()
            ) : cards.length > 0 ? (
              quizQueue.length === 0 ? (
                <div className="bg-white p-10 rounded-3xl shadow-xl w-full text-center border border-slate-100">
                  <div className="w-20 h-20 bg-indigo-100 text-indigo-500 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner">
                    <Trophy size={42} />
                  </div>
                  <h1 className="text-2xl font-bold mb-2 text-slate-800">測驗完成！</h1>
                  <p className="text-slate-500 mb-6 text-sm">您已完成本組所有成語測驗</p>

                  <div className="bg-slate-50 p-5 rounded-2xl mb-6 space-y-2.5 border border-slate-100 text-left text-sm">
                    <div className="flex justify-between">
                      <span className="text-green-600 font-medium">Easy (完全正確)</span>
                      <span className="font-bold text-slate-700">{quizStats.easy} 題</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-orange-500 font-medium">Hard (錯 1 字容錯)</span>
                      <span className="font-bold text-slate-700">{quizStats.hard} 題</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-2.5">
                      <span className="text-red-500 font-medium">Again (錯誤重試)</span>
                      <span className="font-bold text-slate-700">{quizStats.again} 次</span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      onClick={restartQuiz}
                      className="flex-1 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 py-3.5 px-4 rounded-xl font-medium transition-colors"
                    >
                      <RefreshCw size={18} className="mr-2" /> 重新測驗此組
                    </button>
                    <button
                      onClick={handleRandomDeck}
                      className="flex-1 flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 px-4 rounded-xl font-medium transition-colors shadow-md"
                    >
                      <Shuffle size={18} className="mr-2" /> 隨機換下一組
                    </button>
                  </div>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center">
                  {/* 進度列 + 提示切換 */}
                  <div className="w-full flex items-center gap-2 mb-4 px-1">
                    <span className="flex-shrink-0 text-sm font-bold text-slate-600 font-mono">
                      {quizQueue.length} / {cards.length}
                    </span>
                    <div className="flex-1 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-indigo-500 h-full transition-all duration-300"
                        style={{
                          width: `${((cards.length - quizQueue.length) / cards.length) * 100}%`,
                        }}
                      />
                    </div>
                    <div className="flex bg-slate-200/70 p-0.5 rounded-lg text-xs font-bold">
                      <button
                        onClick={() => setHintMode('mask')}
                        className={`px-2 py-1 rounded-md transition-colors ${
                          hintMode === 'mask'
                            ? 'bg-white text-indigo-600 shadow-sm'
                            : 'text-slate-500'
                        }`}
                      >
                        缺字
                      </button>
                      <button
                        onClick={() => setHintMode('zhuyin')}
                        className={`px-2 py-1 rounded-md transition-colors ${
                          hintMode === 'zhuyin'
                            ? 'bg-white text-indigo-600 shadow-sm'
                            : 'text-slate-500'
                        }`}
                      >
                        注音
                      </button>
                      <button
                        onClick={() => setHintMode('none')}
                        className={`px-2 py-1 rounded-md transition-colors ${
                          hintMode === 'none'
                            ? 'bg-white text-indigo-600 shadow-sm'
                            : 'text-slate-500'
                        }`}
                      >
                        無提示
                      </button>
                    </div>
                  </div>

                  {/* 測驗卡片 */}
                  {currentQuizCard && (
                    <div className="w-full bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden flex flex-col">
                      <div className="p-6 md:p-8 flex-1 flex flex-col items-center justify-center min-h-[340px]">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
                          請依釋義寫出成語
                        </span>

                        {/* 釋義（已遮蔽成語本身） */}
                        <p className="text-base md:text-lg font-medium text-slate-700 text-center leading-relaxed mb-6">
                          {maskIdiomInDefinition(currentQuizCard.definition, currentQuizCard.idiom)}
                        </p>

                        {/* 提示或解答區 */}
                        <div className="bg-slate-50 border border-slate-200/70 px-5 py-3 rounded-xl mb-6 w-full flex flex-col items-center justify-center min-h-[60px]">
                          {quizState === 'revealed' ? (
                            <>
                              <span
                                className={`text-2xl md:text-3xl font-bold tracking-widest ${
                                  quizResult === 'easy'
                                    ? 'text-green-600'
                                    : quizResult === 'hard'
                                    ? 'text-orange-500'
                                    : 'text-red-500'
                                }`}
                              >
                                {currentQuizCard.idiom}
                              </span>
                              <span className="text-xs text-slate-500 mt-1">
                                {currentQuizCard.zhuyin}
                              </span>
                            </>
                          ) : hintMode === 'mask' ? (
                            <span className="text-xl md:text-2xl font-bold text-indigo-500 tracking-widest">
                              {getCharMaskHint(currentQuizCard.idiom)}
                            </span>
                          ) : hintMode === 'zhuyin' ? (
                            <span className="text-base md:text-lg font-bold text-indigo-500 text-center">
                              {currentQuizCard.zhuyin}
                            </span>
                          ) : (
                            <span className="text-sm text-slate-400 flex items-center gap-1.5">
                              <EyeOff size={15} /> 已隱藏提示（共{' '}
                              {Array.from(currentQuizCard.idiom).length} 字）
                            </span>
                          )}
                        </div>

                        {/* 輸入框（處理中文輸入法 isComposing，避免選字時誤送出） */}
                        <div className="w-full max-w-xs">
                          <input
                            ref={quizInputRef}
                            type="text"
                            value={quizInput}
                            onChange={(e) => setQuizInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                                e.preventDefault();
                                handleQuizSubmit(false);
                              }
                            }}
                            readOnly={quizState === 'revealed'}
                            placeholder="輸入成語後按 Enter..."
                            className="w-full text-center text-xl md:text-2xl py-3 border-b-2 border-slate-200 focus:border-indigo-500 bg-transparent outline-none transition-colors text-slate-800 placeholder-slate-300 font-bold"
                            autoComplete="off"
                          />
                        </div>
                      </div>

                      {/* 底部操作區 */}
                      {quizState === 'revealed' ? (
                        <button
                          onClick={nextQuizCard}
                          className={`w-full p-4 md:p-5 border-t flex items-center justify-center gap-2 font-bold text-base transition-colors ${
                            quizResult === 'easy'
                              ? 'bg-green-50 hover:bg-green-100 border-green-100 text-green-700'
                              : quizResult === 'hard'
                              ? 'bg-orange-50 hover:bg-orange-100 border-orange-100 text-orange-700'
                              : 'bg-red-50 hover:bg-red-100 border-red-100 text-red-700'
                          }`}
                        >
                          {quizResult === 'easy' ? (
                            <CheckCircle size={20} />
                          ) : quizResult === 'hard' ? (
                            <Info size={20} />
                          ) : (
                            <X size={20} />
                          )}
                          <span>
                            {quizResult === 'easy'
                              ? '完全正確！點擊或按 Enter 下一題'
                              : quizResult === 'hard'
                              ? '差 1 字容錯過關！點擊或按 Enter 下一題'
                              : '已加入重試隊列，點擊或按 Enter 下一題'}
                          </span>
                        </button>
                      ) : (
                        <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-center gap-3">
                          <button
                            onClick={() => handleQuizSubmit(false)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-bold text-sm transition-colors shadow-sm"
                          >
                            送出答案
                          </button>
                          <button
                            onClick={() => handleQuizSubmit(true)}
                            className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-5 py-2.5 rounded-xl font-bold text-sm transition-colors flex items-center gap-1.5"
                          >
                            <Eye size={16} /> 看解答
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            ) : (
              <div className="py-20 text-slate-400 flex flex-col items-center text-center px-4">
                <Edit3 size={48} className="mb-4 opacity-50" />
                <p className="text-sm">請先選擇題庫或點擊上方「匯入 CSV」載入成語</p>
              </div>
            )}
          </div>
        )}
      </main>

      {showInfo && <InfoModal setShowInfo={setShowInfo} />}
      {showClearConfirm && (
        <ConfirmClearModal
          onConfirm={confirmClearAllLocalDecks}
          onCancel={() => setShowClearConfirm(false)}
        />
      )}
    </div>
  );
};

export default App;