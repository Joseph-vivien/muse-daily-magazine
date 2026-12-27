# 每日内容自动发布目录 (`content/daily/`)

将 Muse 每日生成的结构化 JSON 文件（命名为 `YYYY-MM-DD.json`，例如 `2026-12-28.json`）提交到此目录并推送到 GitHub `main` 分支后：

1. GitHub Actions 会自动使用严格 Zod Schema 校验文件内容；
2. 校验通过后自动与历史内容合并，并为每篇新专题生成带 **WhatsApp 封面大图预览卡片（Open Graph）** 的独立链接页面；
3. 约 1 分钟内自动上线至你的免费 GitHub Pages 网址。

示例格式见：`../../muse-handoff/SAMPLE_DAILY_IMPORT.json`。
