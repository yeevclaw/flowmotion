# FlowMotion — 動態流程圖工具包

把一份流程（簡報上的一頁、一段說明、一張截圖）變成**會動、會循環、能放進簡報**的流程圖。
整個流程只用**一個 `spec.json`** 描述，引擎負責排版與動畫：任何尺寸都行（16:9 簡報、9:16 手機、1:1、4K），
輸出成網頁、MP4、GIF，或直接塞進 PowerPoint 成為自動循環播放的投影片。

任何 LLM 都能用：
- **會執行指令的程式代理工具**：直接在這個資料夾開工，它會讀 `AGENTS.md` 照流程做。
- **只能聊天的模型（Grok 網頁版、ChatGPT、Gemini）**：把 `PROMPT.md` 裡那段貼進去 + 附上你的流程，它會回一份 `spec.json`，你再跑下面的指令。

## 配色與版面

1.1.0 支援一般、黑白灰與單一色調深淺，三種配色皆可搭配淺色或深色底。單一色調預設使用深藍，也可選擇[預設色](docs/spec.md#theme-and-palette)或自訂色碼。
檢核面板、計數器與紀錄可各自開關。[截圖規格與重建指令](docs/screenshots/README.md)

| 配色 | 完整版 | 精簡版 |
|---|---|---|
| 一般 | [完整版](docs/screenshots/ai-workflow-color-full.png) | [精簡版](docs/screenshots/ai-workflow-color-minimal.png) |
| 黑白灰 | [完整版](docs/screenshots/ai-workflow-mono-full.png) | [精簡版](docs/screenshots/ai-workflow-mono-minimal.png) |
| 單一色調深淺 | [完整版（深藍）](docs/screenshots/ai-workflow-tonal-full.png)、[完整版（墨綠）](docs/screenshots/ai-workflow-tonal-green-full.png) | [精簡版](docs/screenshots/ai-workflow-tonal-minimal.png) |

## 一次性安裝

```bash
pip install -r requirements.txt
python -m playwright install chromium
# 另需 ffmpeg（轉影片）；LibreOffice 只有在要抓簡報背景時才需要
```

## 最常用的四個指令

```bash
# 1) spec → 網頁（可直接用瀏覽器全螢幕播放；空白鍵暫停、←/→ 拖時間）
python tools/build.py examples/ai-workflow/spec.json -o out/page.html
#    換尺寸 / 主題：--size 1080x1920   --size 1080x1080   --size 3840x2160   --theme dark

# 2) 品質檢查：文字被切、元件重疊、超出畫面、碰到 logo 區 → 全部列出（沒問題會印 OK）
python tools/check.py out/page.html --sheet out/sheet.png

# 3) 輸出影片 / GIF / 封面
python tools/render.py out/page.html --mp4 out/flow.mp4 --gif out/flow.gif --poster out/poster.png

# 4) 放進簡報：新增一頁自動播放、循環到停止的影片頁（原本那頁保留當備份）
python tools/deck_bg.py 你的簡報.pptx -o out/bg.png          # 先抓簡報自己的背景（含 logo）
python tools/build.py spec.json --bg out/bg.png -o out/page.html # 用簡報背景重建
python tools/render.py out/page.html --mp4 out/flow.mp4 --poster out/poster.png
python tools/embed_pptx.py 你的簡報.pptx out/flow.mp4 --poster out/poster.png --like 1 -o out/新簡報.pptx
```

PowerPoint 循環播放：點影片 →「播放」索引標籤 → 勾「循環播放，直到停止」、開始選「自動」（工具已預設好，可在這裡確認）。

## 資料夾

| 路徑 | 用途 |
|---|---|
| `AGENTS.md` | 給 AI agent 的標準作業流程（相容的程式代理工具會自動讀取；`CLAUDE.md` 指向它） |
| `PROMPT.md` | 給只能聊天的模型的貼上用提示詞 |
| `docs/spec.md` | spec 每個欄位的說明 |
| `docs/design-rules.md` | 視覺文法：學了參考影片什麼、修正了哪些缺點、對主管簡報的說服原則 |
| `LESSONS.md` | 每次專案收到的回饋 → 變成規則（持續精進就靠這份） |
| `CHANGELOG.md` | 引擎 / 工具的版本紀錄 |
| `engine/` | 動畫引擎（純 JS/CSS，無相依套件） |
| `tools/` | build / check / render / embed_pptx / deck_bg |
| `examples/ai-workflow/` | 團隊 AI workflow 公版流程（淺色、簡報背景、16:9）＋講稿 |
| `examples/incident-response/` | 事故處理（深色終端機風、9:16、系統角色） |
| `examples/_template/` | 最小可用範本，複製它開始新的流程 |

## 怎麼持續精進

1. 每做完一份，把對方的回饋照格式記到 `LESSONS.md`（日期 · 原話 · 規則 · 落實在哪）。
2. 如果是**每份都該有**的改進（例如「標題要一直在畫面上」），就改進引擎或 `check.py`，並記到 `CHANGELOG.md`；
   只屬於某一份的調整，改那份的 spec 就好。
3. 建議放進 git repo，讓不同 LLM 的修改都有版本紀錄、可回溯。

## 原則（摘要）

- 標題是一句「主張」，整段循環都在畫面上。
- 一次只亮一個站點；連線上有標籤在跑，看得出產出物怎麼往下傳。
- 劇情裡一定要有「出錯被攔下、退回、修好」——這才證明流程跑得通。
- 編出來的情境與數字一律標「示意」；有真實數據就換上真實數據。
- 放進簡報時沿用簡報本身的背景、留出 logo 與頁碼區。
