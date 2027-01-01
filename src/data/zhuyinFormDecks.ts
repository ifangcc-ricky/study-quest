export type QuestionKind = 'sound' | 'form';

export interface ZhuyinFormCard {
  id: string;
  kind: QuestionKind;
  word: string;
  targetIndex: number;
  targetChar: string;
  zhuyin: string;
  options: string[];
  answer: string;
  explanation: string;
  contrast?: string;
  tags?: string[];
}

export interface ZhuyinFormDeck {
  id: string;
  fileName?: string;
  name: string;
  category: 'sound' | 'form' | 'mixed';
  description: string;
  source: 'builtin' | 'local';
  sourceLabel?: string;
  cards: ZhuyinFormCard[];
}

/**
 * 統一的 RFC-4180 CSV 解析器（支援 UTF-8 BOM、引號欄位與多行內容）
 * 內建 CSV 與本機匯入 CSV 共用同一份解析邏輯，確保欄位完全一致：
 *   kind,word,targetChar,zhuyin,options,explanation,contrast,tags
 */
export const parseZhuyinFormCSV = (csvText: string, deckPrefix: string): ZhuyinFormCard[] => {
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
    firstRow.includes('word') ||
    firstRow.includes('詞語') ||
    firstRow.includes('kind') ||
    firstRow.includes('題型');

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
    .map((r, index): ZhuyinFormCard | null => {
      const kindRaw = getCol(r, ['kind', '題型', '類型'], 0).toLowerCase();
      const word = getCol(r, ['word', '詞語', '題目'], 1);
      const targetChar = getCol(r, ['targetchar', '目標字', '國字'], 2);
      const zhuyin = getCol(r, ['zhuyin', '注音'], 3);
      const optionsRaw = getCol(r, ['options', '選項'], 4);
      const explanation = getCol(r, ['explanation', '解析', '說明'], 5);
      const contrast = getCol(r, ['contrast', '對照', '延伸對照'], 6);
      const tagsRaw = getCol(r, ['tags', '標籤'], 7);

      if (!word || !targetChar) return null;

      const kind: QuestionKind =
        kindRaw === 'form' || kindRaw === '字形' ? 'form' : 'sound';
      const answer = kind === 'sound' ? zhuyin : targetChar;
      if (!answer) return null;

      const parsedOptions = optionsRaw
        .split(/[|／/、]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const uniqueOptions = Array.from(
        new Set(parsedOptions.includes(answer) ? parsedOptions : [answer, ...parsedOptions])
      );

      const chars = Array.from(word);
      const idx = chars.indexOf(targetChar);

      const tags = tagsRaw
        ? tagsRaw
            .split(/[|／/、]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

      return {
        id: `${deckPrefix}_${index + 1}`,
        kind,
        word,
        targetIndex: idx >= 0 ? idx : 0,
        targetChar,
        zhuyin,
        options: uniqueOptions.length >= 2 ? uniqueOptions.slice(0, 4) : [answer],
        answer,
        explanation: explanation || `${word}（${targetChar}：${zhuyin}）`,
        contrast: contrast || undefined,
        tags,
      };
    })
    .filter((card): card is ZhuyinFormCard => card !== null);
};

/** 依檔名自動推斷顯示名稱與來源標籤 */
const formatDeckMeta = (
  fileName: string,
  cards: ZhuyinFormCard[]
): Pick<ZhuyinFormDeck, 'name' | 'category' | 'description' | 'sourceLabel'> => {
  const baseName = fileName.replace(/\.csv$/i, '');
  const hasSound = cards.some((c) => c.kind === 'sound');
  const hasForm = cards.some((c) => c.kind === 'form');
  const category: ZhuyinFormDeck['category'] =
    hasSound && hasForm ? 'mixed' : hasForm ? 'form' : 'sound';

  // 去掉 sound_01_ / form_02_ 等排序前綴，轉換成好讀標題
  const cleanedTitle = baseName
    .replace(/^(sound|form|mixed)_\d+_/i, '')
    .replace(/_/g, '・');

  const prefixLabel =
    category === 'sound' ? '【字音】' : category === 'form' ? '【字形】' : '【綜合】';

  let sourceLabel = '內建 CSV';
  if (baseName.includes('一字多音')) sourceLabel = '教育部一字多音審訂表';
  else if (baseName.includes('語文競賽')) sourceLabel = '開源語文競賽精選';
  else if (baseName.includes('會考')) sourceLabel = '國中會考高頻';
  else if (baseName.includes('形近字')) sourceLabel = '魔鬼形近字特訓';

  const soundCount = cards.filter((c) => c.kind === 'sound').length;
  const formCount = cards.filter((c) => c.kind === 'form').length;
  const description =
    category === 'mixed'
      ? `字音 ${soundCount} 題 ＋ 字形 ${formCount} 題（來源檔案：${fileName}）`
      : category === 'sound'
      ? `專攻字音辨析，共 ${soundCount} 題（來源檔案：${fileName}）`
      : `專攻字形與部首辨析，共 ${formCount} 題（來源檔案：${fileName}）`;

  return {
    name: `${prefixLabel}${cleanedTitle}`,
    category,
    description,
    sourceLabel,
  };
};

/**
 * 自動掃描 src/data/zhuyin-form/ 資料夾下所有 .csv 檔案。
 * 未來只要把新整理好的 .csv 放進該資料夾，網站就會自動載入為新題庫，無須修改程式碼。
 */
const csvModules = import.meta.glob('./zhuyin-form/*.csv', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export const BUILTIN_ZHUYIN_FORM_DECKS: ZhuyinFormDeck[] = Object.entries(csvModules)
  .map(([path, rawCsv]) => {
    const fileName = path.split('/').pop() || path;
    const deckId = `csv_${fileName.replace(/\.csv$/i, '')}`;
    const cards = parseZhuyinFormCSV(rawCsv, deckId);
    const meta = formatDeckMeta(fileName, cards);

    return {
      id: deckId,
      fileName,
      ...meta,
      source: 'builtin' as const,
      cards,
    };
  })
  .filter((deck) => deck.cards.length > 0)
  .sort((a, b) => (a.fileName || a.id).localeCompare(b.fileName || b.id, 'zh-Hant', { numeric: true }));

/** 下載用 CSV 範本（與 src/data/zhuyin-form/*.csv 完全相同格式） */
export const SAMPLE_ZHUYIN_FORM_CSV = `kind,word,targetChar,zhuyin,options,explanation,contrast,tags
sound,校對,校,ㄐㄧㄠˋ,ㄐㄧㄠˋ|ㄒㄧㄠˋ|ㄐㄧㄠˇ|ㄒㄧㄠˇ,「校」作查核比對解時讀 ㄐㄧㄠˋ。,校對(ㄐㄧㄠˋ) vs 學校(ㄒㄧㄠˋ),破音字|會考高頻
form,按部就班,部,ㄅㄨˋ,部|步|布|簿,「部」指門類部署，不可寫成腳步的「步」。,按部就班 ≠ 腳步,同音錯別字|會考必考
`;
