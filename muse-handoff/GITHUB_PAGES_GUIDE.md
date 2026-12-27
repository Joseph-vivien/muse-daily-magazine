# 纯 GitHub 零服务器免费上线指南（GitHub Pages + Muse）

不想买服务器、不想折腾运维？本系统已内置 **GitHub Pages 零服务器纯静态全功能模式**：

- **完全免费、永久在线、自带 HTTPS**（你的专属网址：`https://joseph-vivien.github.io/muse-daily-magazine`）
- **六大杂志风格、九章深度专题页、推荐算法（60/25/15）、点赞/点踩/收藏与撤销、兴趣管理仪表盘** 全部在你手机和电脑浏览器本地运行，零延迟且数据完全私密
- **每一篇专题自动生成 WhatsApp 封面大图预览卡片（Open Graph）**，发到 WhatsApp 聊天里直接弹出杂志大片缩略图与标题

---

## 第一步：把项目推到 GitHub（仅需 3 分钟）

1. 登录 [GitHub](https://github.com/new) 新建一个仓库（仓库名建议填 `muse-daily-magazine`；注意免费账号开启 GitHub Pages 需选 **Public** 公开仓库，若你是 GitHub Pro 可选 Private）。
2. 在本机 PowerShell 中进入项目目录并推送代码（把 `<你的用户名>` 换成你的真实 GitHub 用户名）：

```powershell
cd C:\Users\Mayn\.gemini\antigravity\scratch\muse-daily-magazine
git init
git branch -M main
git add .
git commit -m "feat: 初始化晨刊 FOLIO MUSE 私人 AI 每日杂志系统"
git remote add origin https://github.com/Joseph-vivien/muse-daily-magazine.git
git push -u origin main
```

---

## 第二步：开启 GitHub Pages（点 2 下鼠标）

1. 打开你的 GitHub 仓库页面 → 点击顶部 **Settings（设置）** → 左侧栏点击 **Pages**。
2. 在 **Build and deployment > Source** 下拉菜单中，选择 **`GitHub Actions`**。
3. 点击顶部 **Actions** 标签页，等待 1 分钟左右看到绿色对勾，你的私人杂志正式公网网址就上线了：
   `https://joseph-vivien.github.io/muse-daily-magazine/`

---

## 第三步：在免服务器模式下如何交给 Muse 每天更新？

### 方式 A：如果 Muse 可以连接 GitHub（全自动闭环）
- 授权 Muse 读写你的这个 GitHub 仓库（仅限该仓库的 Contents 权限）。
- 把专属提示词 [`MUSE_GITHUB_PROMPT.md`](./MUSE_GITHUB_PROMPT.md) 设为 Muse 每日定时任务：
  1. Muse 每天先读取你同步在仓库里的 `sync/muse-briefing.json`（你在手机网页 `/interests` 点一次上传同步即可更新，零服务器实现手机 ↔ 电脑 ↔ Muse 闭环）；
  2. Muse 研究并提交 `content/daily/YYYY-MM-DD.json`；
  3. GitHub Actions 1 分钟内自动校验、构建、为每篇生成 WhatsApp 封面卡片页，并自动更新 `https://joseph-vivien.github.io/muse-daily-magazine/content/latest-whatsapp.txt`；
  4. Muse 直接把这份现成排好版的推送文本发到你的 WhatsApp！

### 方式 B：如果 Muse 暂未直连 GitHub（零配置最稳妥）
1. 在 WhatsApp 里给 Muse 设好每天早上的定时任务（使用 [`MUSE_GITHUB_PROMPT.md`](./MUSE_GITHUB_PROMPT.md)）：每天为你研究并输出当日 5 条精选的 **WhatsApp 摘要 + JSON 文件**。
2. 你每天打开你的 GitHub 仓库 → 进入 `content/daily/` → 点右上角 **`Add file > Create new file`** → 文件名填 `2026-12-28.json` → 粘贴 Muse 给你的 JSON → 点绿色 **`Commit changes`**。
3. 1 分钟后 GitHub 自动发布完毕，所有专题链接在手机 WhatsApp 里都能秒开并弹出高清杂志封面卡片！
4. 当你在手机网页上点赞/点踩了一阵子想同步新口味给电脑和 Muse 时：
   - **懒人同步**：在 `/interests` 填一次 GitHub 细粒度 Token，点一下「上传同步到 GitHub」，手机、电脑和 Muse 同步共享；
   - **手动同步**：打开 `/studio` 点一下「一键复制最新兴趣画像发给 Muse」发回聊天框即可。

---

## 进阶备选：不依赖 Muse，让 GitHub 仓库每天早 7 点自己全自动出新刊！

项目已内置可选的自动研究工作流 `.github/workflows/daily-auto-issue.yml` 与脚本 `scripts/auto-research-daily.ts`（基于官方 `@google/genai` SDK + `gemini-helium` 模型 + 全球公开权威 RSS 源 + 近 14 天防重清单）。

平时它默认保持关闭不会打扰你；如果将来你想让 GitHub 仓库**完全独立自给自足每天早 7 点自动出刊**：
1. 在你的 GitHub 仓库打开 **Settings > Secrets and variables > Actions**：
   - 在 **Secrets** 中新增 `GEMINI_API_KEY`（填入你的 Gemini API Key）。
   - 在 **Variables** 中新增 `ENABLE_AUTO_DAILY`，值填 `true`。
2. 此后每天北京时间 07:00，GitHub 会自动抓取最新权威资讯 → 结合你的兴趣画像与防重清单撰写 5 篇深度九章专题 → 校验提交并发布上线，同时刷新 `content/latest-whatsapp.txt` 与 `content/rss.xml`！你也可以随时在 Actions 页面手动点 **Run workflow** 立即试跑一次。
