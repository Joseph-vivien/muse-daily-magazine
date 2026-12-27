# 晨刊 · FOLIO MUSE — 私人 AI 每日深度资讯杂志系统

一套以高端数字杂志审美打造的私人 AI 每日深度资讯阅读与推荐平台。系统将**杂志级视觉排版、可解释个性化推荐引擎、九章深度专题页、兴趣管理仪表盘、WhatsApp 摘要工坊**与**内容研究数据层**彻底解耦，方便直接交接给 **Muse** 完成每日研究、内容更新与 WhatsApp 推送。

## 核心亮点

1. **六大高端杂志视觉方案（支持电脑 + 手机自适应与实时切换）**
   - `01 复古高级杂志`：米白纸底、深松墨绿、古铜金细线、古典衬线与首字下沉
   - `02 极简编辑风`：纯粹黑白灰、充足留白、1px 瑞士网格与现代几何无衬线
   - `03 深色鎏金`：低炫光电影炭黑、丝绒石墨、香槟金微细线条与暗调影像
   - `04 柔和彩纸`：奶油美术纸、浅杏粉、淡薰衣草紫，轻盈舒展的生活刊气质
   - `05 现代报刊`：经典黑白报业双线报头、竖栏秩序与克制新闻编辑红点缀
   - `06 旅行手账`：手账棉纸纹理、胶片白边相框、打字机注记与邮戳靛蓝细节
   - 专属预览页：`/themes`

2. **独立可分享 URL 的九章深度专题页 (`/article/:id`)**
   - 严格组织 9 大章节：专题封面、到底发生了什么、完整来龙去脉（时间线）、深层原因、多方观点与争议、深度盘点（含内置数据图表）、影响分析（行业/社会/普通人）、未来展望与不确定性、真实可点击信息来源。
   - 清晰标识 **`已证实事实`** / **`分析观点`** / **`预测展望`**，资料不足时提供**信息边界说明**。

3. **可解释、可持续学习的个性化推荐引擎 (`server/engine/recommender.ts`)**
   - 支持 `👍 感兴趣`、`👎 不感兴趣`、`☆ 收藏`、`探索相关主题`、`为什么推荐这篇`，所有反馈**支持精准撤销**及文章/主题两级微调。
   - 温和学习护栏：单次点踩仅对本文强降权、对主题温和下调（绝不永久屏蔽整个领域）；阅读时长仅作弱信号。
   - 跨领域关联发现（如偏好 `科技` + `设计` 自动推荐 `AI 创意工具`、`数字产品设计`）。
   - 多日累计配比平衡：默认 **60% 核心兴趣 / 25% 相邻跨界 / 15% 全新探索**（可调），在多日维度平滑逼近目标比例并确保探索内容持续出现。

4. **完整兴趣仪表盘 (`/interests`)、历史日报 (`/archive`) 与 WhatsApp & Muse 工坊 (`/studio`)**

---

## 快速启动

环境要求：Node.js >= 20（已于 Node v22.14.0 验证）。

```bash
# 1. 安装依赖
npm install

# 2. 开发模式（同时启动 API 服务 4321 端口与 Vite 前端 5173 端口）
npm run dev

# 3. 生产构建与单端口启动（推荐部署方式，默认访问 http://localhost:4321）
npm run build
npm start
```

### 常用运维与测试命令

```bash
# 运行推荐算法与全链路 API 自动化测试
npm test

# TypeScript 前后端类型检查
npm run typecheck

# 命令行校验并导入 Muse 生成的每日 JSON 文件
npm run import -- ./muse-handoff/SAMPLE_DAILY_IMPORT.json

# 命令行导出当日 WhatsApp 摘要文本
npm run export-whatsapp

# 纯静态 GitHub Pages 零服务器构建（自动生成全站静态清单与每篇 WhatsApp Open Graph 封面页）
npm run build:pages
```

> **零服务器免费托管**：项目已内置 `.github/workflows/deploy-pages.yml`，推送到 GitHub 并开启 GitHub Pages（Source 选择 `GitHub Actions`）即可永久免费上线，详细步骤见 [`muse-handoff/GITHUB_PAGES_GUIDE.md`](./muse-handoff/GITHUB_PAGES_GUIDE.md)。

---

## 项目目录结构

```text
muse-daily-magazine/
├── index.html                        # HTML 入口与杂志字体栈加载
├── package.json                      # 依赖与构建/导入/测试脚本
├── Dockerfile                        # 一键容器化部署配置
├── .env.example                      # 环境变量模板（端口、公网域名、Muse Token、WhatsApp Cloud API）
├── shared/                           # 前后端共享领域模型、Zod Schema 与主题图谱
│   ├── types.ts                      # 完整 TypeScript 接口定义
│   ├── schema.ts                     # 严格文章与日报导入校验 Schema
│   └── topics.ts                     # 主题知识图谱、跨领域桥接与六大视觉主题元数据
├── server/                           # Node.js + Express 后端服务
│   ├── index.ts                      # REST API、/api/mcp 端点与静态站点托管
│   ├── engine/
│   │   ├── recommender.ts            # 可解释推荐算法、跨领域图谱与多日配比平衡器
│   │   ├── storage.ts                # 原子写入 JSON 持久化引擎（data/ 目录）
│   │   ├── whatsapp.ts               # WhatsApp 每日摘要生成器 & Cloud API 适配层
│   │   └── mcp.ts                    # 面向 Muse 的 JSON-RPC / MCP 工具处理器
│   └── data/                         # 内置演示数据（20 篇九章深度专题 + 3 个历史期号，均标明 isDemo）
├── src/                              # React 18 + Vite 前端应用
│   ├── styles/themes.css             # 六大高端杂志视觉主题 Design Tokens 与材质规则
│   ├── styles/magazine.css           # 响应式杂志排版与组件样式
│   ├── context/ThemeContext.tsx      # 主题状态管理与持久化
│   ├── components/                   # 杂志刊头 Layout、可解释反馈条 FeedbackActions
│   └── pages/                        # 首页、深度专题页、六风格预览、历史归档、兴趣仪表盘、推送与导入工坊
├── scripts/                          # CLI 工具（文件导入、WhatsApp 摘要导出）
├── tests/                            # 自动化算法与接口集成测试
├── public/images/                    # 本地托管的高清杂志封面摄影素材
├── data/                             # 运行时持久化数据目录（articles/editions/feedback/readings/config）
└── muse-handoff/                     # 面向 Muse 的完整交接文件包
    ├── MUSE_HANDOFF_GUIDE.md         # Muse 接入能力核实与全流程操作总手册
    ├── DAILY_RESEARCH_PROMPT.md      # 给 Muse 的每日深度研究、JSON 生成与推送提示词
    ├── ARTICLE_SCHEMA.json           # 标准 JSON Schema 定义文件
    ├── SAMPLE_DAILY_IMPORT.json      # 可直接导入验证的示例日报 JSON（标注演示内容）
    ├── DEPLOYMENT_GUIDE.md           # 公网部署与获取真实专题链接说明
    └── WHATSAPP_INTEGRATION.md       # WhatsApp 推送配置方案（Muse 原生 vs Meta Cloud API vs 手动）
```

> **提示**：系统内置的初始期号均带有明确的 `演示内容 · Demo` 标识，便于你在交给 Muse 前完整体验阅读、推荐学习、撤销反馈和导入发布全流程。
