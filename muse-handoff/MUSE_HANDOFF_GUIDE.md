# Muse 接入总手册（能力核实与交接指南）

本文档用于将《晨刊 · FOLIO MUSE》正式移交给 **Muse** 负责每日资讯研究、结构化内容更新与 WhatsApp 推送。

---

## 一、Muse 实际接入能力核实结论

在设计交接流程前，已针对 **Meta Muse**（Meta 个人 AI Agent，运行于云端独立 `Muse Secure VM`，原生集成于 WhatsApp 与独立 App/Web）的实际架构边界完成核实：

| 能力项 | Muse 实际支持情况 | 在本系统中的落地方式 |
| :--- | :--- | :--- |
| 每日定时网页研究与摘要 | **原生支持**（WhatsApp 内置 `Scheduled tasks` 支持 Daily 定时执行） | 在 Muse 对话中配置每日定时研究任务，使用 `DAILY_RESEARCH_PROMPT.md` |
| 在 WhatsApp 直接推送每日摘要 | **原生支持**（Muse 直接向你的个人 WhatsApp 对话框发送消息，无需企业号） | Muse 调用本系统获取带真实链接的摘要文本后，直接发入聊天窗 |
| 读取/写入外部公网系统 | **支持**（支持远程 Streamable HTTP MCP 连接器与外部 HTTP 接口，受 Meta Sentinel 权限隔离管控） | 本系统原生提供 `/api/mcp`（JSON-RPC 2.0 MCP 端点）与标准 REST API |
| 访问本机 `localhost` 或本地硬盘 | **不支持**（Muse 运行在云端隔离 VM，无法直连你电脑上的本地服务或文件） | 需将本系统部署至公网 HTTPS（推荐 Railway / Render / Fly.io），**或采用文件导入兜底方案** |
| 外部写入权限与凭据管理 | **需首次人工审批**（Sentinel 模型要求在 WhatsApp `Scheduled tasks > Permissions` 确认权限，并在凭据库保存 Token） | 部署时配置 `MUSE_API_TOKEN` 并在 Muse 连接器设置中填入 Bearer Token |

### 明确需要人工完成的步骤

1. **公网部署（获得真实可点击 URL 的前提）**：在 Railway / Render / Fly.io 或自有云服务器部署本项目，拿到公网 HTTPS 域名（如 `https://daily.yourdomain.com`），并在后台 `/studio` 或环境变量 `PUBLIC_BASE_URL` 中填好该域名。
2. **首次连接器授权**：如果你希望 Muse **全自动**写入每日内容，需在 Muse 的连接器/MCP 设置中填入你的公网地址 `https://daily.yourdomain.com/api/mcp` 与 `MUSE_API_TOKEN`，并在 WhatsApp 的 `Scheduled tasks > Permissions` 中完成一次人工授权。
3. **如暂不部署公网（本地兜底方案）**：请使用下文的「方案 B：文件导入兜底流程」，人工将 Muse 生成的 JSON 文件拖入页面 `/studio` 或执行 `npm run import -- <文件>` 即可完成更新。

---

## 二、项目核心目录与数据分离说明

页面设计（`src/`、`src/styles/themes.css`）与内容数据（`data/`）完全分离：

- `data/articles.json`：所有已发布深度专题内容库
- `data/editions.json`：按日期归档的每日精选期号索引
- `data/feedback.json`：用户点赞、点踩、收藏事件流（含撤销标记）
- `data/readings.json`：文章有效阅读时长弱信号记录
- `data/config.json`：当前视觉主题、订阅栏目、60/25/15 配比、主题权重、隐藏主题与公网域名
- `data/bucket-history.json`：历史分桶记录，用于多日 60/25/15 累计平衡

---

## 三、标准数据格式（JSON Schema）

完整机器可读规范见同目录 [`ARTICLE_SCHEMA.json`](./ARTICLE_SCHEMA.json)，可直接测试导入的样例见 [`SAMPLE_DAILY_IMPORT.json`](./SAMPLE_DAILY_IMPORT.json)。

核心结构如下：

```json
{
  "edition": {
    "date": "2026-12-28",
    "title": "第 128 期 · 今日编辑主题标题",
    "editorialNote": "简短编者按（说明今日脉络与探索主题）",
    "isDemo": false
  },
  "articles": [
    {
      "id": "2026-12-28-slug-in-lowercase",
      "date": "2026-12-28",
      "topic": "科技",
      "subtopics": ["AI创意工具", "数字产品设计"],
      "tags": ["AI", "设计", "跨界"],
      "eventClusterId": "cluster-unique-event-key",
      "title": "杂志级深度标题",
      "subtitle": "补充副标题",
      "summary": "100 字以内核心导读摘要",
      "whatsappHook": "适合 WhatsApp 的一句话精炼导读（<= 120 字）",
      "coverImage": "https://... 或 /images/cover-ai-studio.jpg",
      "readingTimeMinutes": 6,
      "complexity": "deep",
      "qualityScore": 92,
      "isDemo": false,
      "defaultRecommendationReason": "简短自然的中文推荐语",
      "sections": {
        "whatHappened": { "lead": "...", "keyFacts": ["...", "..."] },
        "timeline": [{ "date": "...", "title": "...", "description": "...", "significance": "turning_point", "epistemic": "fact" }],
        "deepCauses": [{ "factor": "...", "stakeholder": "...", "explanation": "...", "epistemic": "analysis" }],
        "perspectives": { "controversySummary": "...", "viewpoints": [{ "stance": "...", "holder": "...", "argument": "...", "evidence": "...", "quote": "..." }] },
        "deepHighlights": { "items": [{ "title": "...", "detail": "...", "epistemic": "analysis" }], "chart": { "title": "...", "kind": "bar", "data": [] } },
        "impacts": { "industry": "...", "society": "...", "individuals": "..." },
        "futureOutlook": { "scenarios": [{ "scenario": "...", "likelihood": "较高", "timeframe": "未来 1—2 年", "description": "...", "uncertainties": "..." }], "keyUncertainties": ["..."] },
        "evidenceBoundaryNote": "如资料不足或存在尚未核实之处，在此如实说明"
      },
      "sources": [
        { "title": "原始文章标题", "publisher": "媒体或官方机构", "url": "https://...", "type": "official", "reliabilityScore": 95 }
      ]
    }
  ]
}
```

> **重要**：文章 `id` 仅允许小写字母、数字和连字符（如 `2026-12-28-ai-design-tools`），导入后自动生成独立可分享专题 URL：`{PUBLIC_BASE_URL}/article/{id}`。

---

## 四、Muse 每日全自动工作流（方案 A：公网 API / MCP 模式）

当你将项目部署到公网（假设域名为 `https://daily.example.com`）后，Muse 每天早晨按以下 5 步执行：

### 步骤 1：读取最新兴趣画像与今日研究策略
- **MCP 工具**：`get_user_interest_profile`
- **REST API**：
  ```bash
  curl https://daily.example.com/api/muse/briefing
  ```
  返回：当前订阅的 5+ 核心主题、各主题实时得分、活跃跨领域桥梁（如 `科技 × 设计`）、隐藏主题（务必避开）、最近赞踩文章、以及目标探索比例（默认 60/25/15）。

### 步骤 2：全网深度研究并生成结构化 JSON
Muse 结合第 1 步返回的兴趣上下文与 [`DAILY_RESEARCH_PROMPT.md`](./DAILY_RESEARCH_PROMPT.md)，搜集并核实 5–7 篇高质量资讯（留出 1–2 篇冗余候选让推荐算法精选排序），生成严格符合 `ARTICLE_SCHEMA.json` 的 JSON，务必区分事实/分析/预测并附上真实可点击原始链接。

### 步骤 3：校验并导入发布，获取真实专题 URL
- **MCP 工具**：`import_daily_articles`
- **REST API**（若配置了 `MUSE_API_TOKEN` 需携带 `Authorization: Bearer <TOKEN>`）：
  ```bash
  curl -X POST https://daily.example.com/api/content/import \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer YOUR_MUSE_API_TOKEN" \
    -d @daily-2026-12-28.json
  ```
  接口自动运行 Zod 校验、写入 `data/articles.json` 与 `data/editions.json`，并返回每篇文章真实可访问的 `publishedUrls`。若某字段不合规，会返回精确的 `details` 字段路径错误，供 Muse 自我修正后重试。

### 步骤 4：读取个性化排序结果与 WhatsApp 每日摘要
- **读取排序结果**：`GET /api/recommendations?date=2026-12-28`（或 MCP 工具 `get_daily_recommendations`）
- **生成 WhatsApp 推送文本**：
  - **MCP 工具**：`get_whatsapp_digest`
  - **REST API**：
    ```bash
    curl "https://daily.example.com/api/whatsapp/digest?date=2026-12-28&style=editorial"
    ```
  Muse 直接把返回的 `text` 字段发送到你和 Muse 的 WhatsApp 聊天窗口，即完成每日推送！

### 步骤 5：从 WhatsApp 对话直接写入点赞 / 点踩反馈（双向闭环！）
如果你在 WhatsApp 里直接回复 Muse（例如：“今天第 2 篇很棒，帮我点个赞” 或 “第 4 篇不太感兴趣”），Muse 可以调用：
- **MCP 工具**：`record_user_feedback`
- **REST API**：
  ```bash
  curl -X POST https://daily.example.com/api/feedback \
    -H "Content-Type: application/json" \
    -d '{"articleId":"2026-12-28-slug","action":"like","scope":"article"}'
  ```
  同样支持撤销：`{"articleId":"...","action":"like","revoke":true}`。

---

## 五、文件导入兜底方案（方案 B：尚未公网部署或未连 MCP 时）

如果 Muse 暂时无法直连你的服务器（例如仅在本地电脑运行，或所在地区尚未开放自定义 MCP 连接器）：

1. 在 WhatsApp / Muse 对话中，把 [`DAILY_RESEARCH_PROMPT.md`](./DAILY_RESEARCH_PROMPT.md) 设为定时任务，让 Muse 每天生成并输出完整 JSON 代码块（或下载为 `.json` 文件）。
2. **网页可视化导入（最省心）**：打开本系统的 `/studio` 页面，将 JSON 粘贴到导入框或上传 `.json` 文件 → 点击「仅运行 Schema 校验」确认无误 → 点击「校验并立即发布专题」。
3. **命令行脚本导入（可配合本地文件夹同步或 GitHub Actions）**：
   ```bash
   npm run import -- ./path/to/daily-2026-12-28.json
   ```
4. 导入成功后，直接在 `/studio` 页面点击「一键复制 WhatsApp 文本」或运行 `npm run export-whatsapp` 即可获取完整摘要与链接。

---

## 六、内置 MCP 端点快速验证命令

```bash
# 查看 Muse 可调用工具清单
curl -X POST http://localhost:4321/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```
