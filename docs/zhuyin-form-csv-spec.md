# 字音字形 CSV 題庫規格書（供人工編輯與 AI 產題使用）

本文件定義 **Study Quest｜字音字形特訓** 所需的標準 `.csv` 題庫格式。  
無論是**專案內建題庫**或**網頁本機匯入**，皆共用同一套格式與解析規則。

---

## 1. 檔案存放位置與命名規則

### 存放路徑
將 `.csv` 檔案放入專案中的：

```text
src/data/zhuyin-form/
```

程式（[src/data/zhuyinFormDecks.ts](../src/data/zhuyinFormDecks.ts)）會透過 Vite `import.meta.glob` **自動掃描該資料夾內的所有 `.csv` 檔**。  
只要將符合本規格的新 `.csv` 放入該資料夾，無須修改任何程式碼，網站就會自動出現該組題庫。

### 命名慣例
建議使用「`類型前綴_編號_中文主題.csv`」格式，方便排序與自動分類：

| 檔名格式 | 適用題庫 | 網站自動顯示標題範例 |
| :--- | :--- | :--- |
| `sound_XX_主題名稱.csv` | 純字音題庫 | `【字音】主題名稱` |
| `form_XX_主題名稱.csv` | 純字形題庫 | `【字形】主題名稱` |
| `mixed_XX_主題名稱.csv` | 字音＋字形混合題庫 | `【綜合】主題名稱` |

> `XX` 建議為兩位數字（如 `01`、`02`、`04`），網站會依檔名自然排序；檔名中的底線 `_` 會自動轉換為分隔點 `・`。

---

## 2. CSV 欄位規格表

- **編碼**：`UTF-8`（可含或不含 BOM，建議純 UTF-8）
- **換行**：`LF`（`\n`）或 `CRLF`（`\r\n`）皆可，建議 `LF`
- **分隔符**：半形逗號 `,`（若欄位內容本身包含半形逗號 `,`，須以雙引號 `""` 包住該欄位，建議優先改用全形逗號 `，` 或頓號 `、`）
- **標題列（Header）**：第一行必須為以下 8 個欄位名稱：

```csv
kind,word,targetChar,zhuyin,options,explanation,contrast,tags
```

| 欄位名稱 | 是否必填 | 類型／格式 | 說明 |
| :--- | :---: | :--- | :--- |
| `kind` | **必填** | `sound` 或 `form` | 題型：`sound`＝考字音、`form`＝考字形（亦相容中文 `字音`／`字形`，但建議統一英文）。 |
| `word` | **必填** | 完整正確詞語 | **必須是正確寫法**（不可含錯字）。建議 2～4 字詞語或成語，例如 `校對`、`按部就班`。 |
| `targetChar` | **必填** | 單一繁體中文字 | 本題考驗的目標國字，**必須實際出現在 `word` 中**。字音題會框亮此字；字形題會挖空此字。 |
| `zhuyin` | **必填** | 台灣標準注音 | `targetChar` 在此詞語中的正確讀音（使用標準注音符號與聲調 `ˊ`、`ˇ`、`ˋ`、`˙`；一聲不標調）。字形題亦須填寫，作為挖空提示。 |
| `options` | **必填** | 4 個選項，以 `\|` 分隔 | 測驗模式 4 選 1 選項（出題時程式會自動洗牌）：<br>• `kind=sound`：填 **4 個不重複的注音**，且必須包含 `zhuyin`。<br>• `kind=form`：填 **4 個不重複的單一國字**，且必須包含 `targetChar`。 |
| `explanation` | **必填** | 1～2 句簡明解析 | 說明字義、部首或讀音依據，點出學生常見誤區（約 20～55 字為佳）。 |
| `contrast` | 選填 | 短句對照 | 幫助聯想記憶的對照組，例如破音字對照 `校對(ㄐㄧㄠˋ) vs 學校(ㄒㄧㄠˋ)`，或形近字對照 `按部就班（部：門類）≠ 腳步`。 |
| `tags` | 選填 | 1～3 個標籤，以 `\|` 分隔 | 顯示於題目上方的分類標籤，例如 `破音字\|會考高頻`、`部首辨析`。 |

---

## 3. 標準範例

### 字音題（`kind=sound`）
```csv
kind,word,targetChar,zhuyin,options,explanation,contrast,tags
sound,校對,校,ㄐㄧㄠˋ,ㄐㄧㄠˋ|ㄒㄧㄠˋ|ㄐㄧㄠˇ|ㄒㄧㄠˇ,「校」作「查核、比對」解時讀 ㄐㄧㄠˋ，如校對、校正、校閱。,校對(ㄐㄧㄠˋ) vs 學校(ㄒㄧㄠˋ),破音字|會考高頻
sound,追溯,溯,ㄙㄨˋ,ㄙㄨˋ|ㄕㄨㄛˋ|ㄙㄨㄛˋ|ㄕㄨˋ,「溯」指逆流而上或回想從前，讀 ㄙㄨˋ，常誤受右邊「朔」影響讀成 ㄕㄨㄛˋ。,追溯(ㄙㄨˋ) vs 朔望(ㄕㄨㄛˋ),有邊讀邊陷阱|會考高頻
```

### 字形題（`kind=form`）
```csv
kind,word,targetChar,zhuyin,options,explanation,contrast,tags
form,按部就班,部,ㄅㄨˋ,部|步|布|簿,「部」指門類、部署；原意是寫文章時按照門類次序安排，不可寫成腳步的「步」。,按部就班（部：門類）≠ 腳步,同音錯別字|會考必考
form,戍守邊疆,戍,ㄕㄨˋ,戍|戌|戊|戎,「戍」（裡面是一點）指守衛邊防；「戌」（裡面是一橫）是地支第十一位；「戊」中間空心。,點戍(ㄕㄨˋ) 橫戌(ㄒㄩ) 戊(ㄨˋ)中空,差一筆魔鬼字
```

---

## 4. AI 出題必守品質與防呆規則

請 AI 協助生成新題庫時，必須嚴格遵守以下 7 條規則：

1. **台灣教育部標準**：所有注音與字形一律以台灣教育部《國語辭典簡編本》與《國語一字多音審訂表》為準，**不可混用中國大陸普通話讀音或簡體字**（例：`發酵` 為 `ㄒㄧㄠˋ` 非 `ㄐㄧㄠˋ`、`嫉妒` 為 `ㄐㄧˊ` 非 `ㄐㄧˋ`、`氛圍` 為 `ㄈㄣ` 非 `ㄈㄣˋ`）。
2. **`word` 絕不可放錯字**：字形題的 `word` 欄位必須寫**正確詞語**（例如寫 `直截了當`，絕不可寫 `直接了當`），程式會自動將 `targetChar` 挖空出題。
3. **`targetChar` 必須存在於 `word` 中**：且若同一字在詞語中重複出現（如疊字詞 `莘莘學子`），系統預設高亮／挖空第一個出現的位置。
4. **選項必須剛好 4 個、不重複、且包含正確答案**：
   - `kind=sound`：4 個選項皆須為合法注音，且優先挑選學生最容易誤唸的音作為誘答選項（有邊讀邊、聲調易混、常見破音）。
   - `kind=form`：4 個選項皆須為單一繁體中文字，且優先挑選同音字或形近字作為誘答選項，**絕不可把注音填進字形題的 `options`**。
5. **避免出現「兩個選項都算對」的異體字爭議**：若詞語在教育部辭典有兩種常見異體寫法（如 `叱吒`／`叱咤`），應避免把兩個皆可的字同時放入選項。
6. **避免與現有題庫重複**：新增前請先檢查 `src/data/zhuyin-form/` 既有的 `.csv` 檔案，避免重複收錄相同的 `(kind, word, targetChar)`。
7. **CSV 格式潔淨**：每筆資料剛好 8 欄，不輸出多餘的 Markdown 編號或解說文字在 CSV 區塊內。

---

## 5. 給 AI 使用的現成 Prompt 範本

日後要讓 AI 產生新題庫時，可以直接複製以下指令（替換 `【】` 內的內容）：

```markdown
請嚴格依照 `docs/zhuyin-form-csv-spec.md` 的規格與所有防呆規則，為台灣國中生製作一份新的字音字形 CSV 題庫：

- 目標檔案：`src/data/zhuyin-form/【sound_04_範例主題.csv 或 form_04_範例主題.csv】`
- 題型：`【sound（純字音） / form（純字形） / mixed（綜合）】`
- 主題範圍：【例如：國七上學期課內常見字音 / 國中會考常見古文破音字 / 常見部首易混形近字】
- 題數：【例如：30 題】
- 品質要求：
  1. 讀音與字形一律依台灣教育部《國語辭典簡編本》與《國語一字多音審訂表》校對。
  2. 先檢查 `src/data/zhuyin-form/` 既有檔案，不要與既有題目重複。
  3. 誘答選項（其餘 3 個選項）必須是學生真實容易搞混的讀音或形近／同音字。
  4. 產出完成後，請執行 `docs/zhuyin-form-csv-spec.md` 內的 Python 驗證指令，確認 0 錯誤。
```

---

## 6. 本機一鍵驗證指令

新增或修改任何 `.csv` 後，可在專案根目錄執行以下指令，自動檢查所有 `src/data/zhuyin-form/*.csv` 是否有格式錯誤、漏字、選項不足 4 個、答案不在選項中、或重複題目：

```bash
python3 -c "
import csv, glob, os
total = 0
seen = set()
errors = []
for p in sorted(glob.glob('src/data/zhuyin-form/*.csv')):
    name = os.path.basename(p)
    with open(p, encoding='utf-8-sig') as f:
        rows = list(csv.DictReader(f))
    for i, r in enumerate(rows, start=2):
        kind = (r.get('kind') or '').strip()
        word = (r.get('word') or '').strip()
        ch = (r.get('targetChar') or '').strip()
        zy = (r.get('zhuyin') or '').strip()
        opts = [o.strip() for o in (r.get('options') or '').split('|') if o.strip()]
        ans = zy if kind == 'sound' else ch
        if kind not in ('sound', 'form'):
            errors.append(f'{name}:{i} kind 無效: {kind}')
        if not word or ch not in word:
            errors.append(f'{name}:{i} targetChar({ch}) 不在 word({word}) 中')
        if not zy:
            errors.append(f'{name}:{i} 缺少 zhuyin')
        if len(opts) != 4 or len(set(opts)) != 4 or ans not in opts:
            errors.append(f'{name}:{i} options 異常({word}): {opts} (ans={ans})')
        key = (kind, word, ch)
        if key in seen:
            errors.append(f'{name}:{i} 重複題目: {key}')
        seen.add(key)
    print(f'{name}: {len(rows)} 題')
    total += len(rows)
print(f'總計: {total} 題 | 錯誤數: {len(errors)}')
for e in errors:
    print('  ❌', e)
"
```
