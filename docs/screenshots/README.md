# AI Workflow 配色矩陣

七個變體以 `examples/ai-workflow/spec.json` 為基礎，指定配色，並移除簡報背景與頁尾保留區。
七組截圖都使用 1920×1080、淺色底與同一個示意流程。完整版沿用區塊顯示預設值，空間不足時仍會自動適配。在 1920×1080 下，完整版顯示檢核面板、計數器及紀錄，精簡版關閉這三個區塊。
以下七張 PNG 為 1920×1080 的配色範例，呈現閒置淡化、退回線型與狀態強調。單一色調的基準色見各變體的 `theme.hue`。

| 配色 | 完整版輸出 | 精簡版輸出 |
|---|---|---|
| 一般 | [ai-workflow-color-full.png](ai-workflow-color-full.png) | [ai-workflow-color-minimal.png](ai-workflow-color-minimal.png) |
| 黑白灰 | [ai-workflow-mono-full.png](ai-workflow-mono-full.png) | [ai-workflow-mono-minimal.png](ai-workflow-mono-minimal.png) |
| 單一色調深淺（深藍） | [ai-workflow-tonal-full.png](ai-workflow-tonal-full.png) | [ai-workflow-tonal-minimal.png](ai-workflow-tonal-minimal.png) |
| 單一色調深淺（墨綠） | [ai-workflow-tonal-green-full.png](ai-workflow-tonal-green-full.png) | — |

從儲存庫根目錄執行以下指令可重建七張圖。

```sh
mkdir -p out
for spec in examples/ai-workflow/variants/*.json; do
  name=$(basename "$spec" .json)
  html="out/ai-workflow-$name.html"
  python3 tools/build.py "$spec" -o "$html" &&
    python3 tools/check.py "$html" &&
    python3 tools/render.py "$html" --still "12:docs/screenshots/ai-workflow-$name.png" ||
    exit 1
done
```

執行幾何驗證時，請分別使用 1920×1080 與 1080×1920（直式）。
