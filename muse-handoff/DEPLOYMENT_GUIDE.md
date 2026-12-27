# 部署与上线指南（获取真实可点击的专题链接）

要让你在手机 WhatsApp 中点击每日摘要链接即可直达精美专题页，并让 **Muse** 能从云端定时调用接口，你需要将本项目部署到一个支持持久化磁盘（Persistent Volume）的公网 HTTPS 服务上。

---

## 一、环境变量说明（参考 `.env.example`）

| 变量名 | 是否必填 | 说明 |
| :--- | :--- | :--- |
| `PORT` | 可选（默认 `4321`） | 服务监听端口（云平台通常会自动注入 `PORT`） |
| `PUBLIC_BASE_URL` | **部署必填** | 你的真实公网 HTTPS 地址（如 `https://daily.yourdomain.com`，不要带末尾 `/`），用于生成专题分享链接与 WhatsApp 摘要 |
| `MUSE_API_TOKEN` | **公网强烈推荐** | 写入接口（`/api/content/import`、`/api/mcp`、`/api/whatsapp/send`）的 Bearer Token 保护密钥 |
| `WHATSAPP_CLOUD_TOKEN` | 可选 | 仅当你希望后端服务器直接通过 Meta Cloud API 发消息时配置 |
| `WHATSAPP_PHONE_NUMBER_ID` | 可选 | Meta WhatsApp Business 电话号码 ID |
| `WHATSAPP_RECIPIENT_PHONE` | 可选 | 接收每日摘要的 WhatsApp 国际格式手机号（如 `8613800138000`，不含 `+`） |

---

## 二、推荐部署方案（均自带 HTTPS 证书）

### 方案 1：Railway / Render（最省心，支持持久化卷，5 分钟上线）

1. 将本 `muse-daily-magazine` 目录推送至你的私有 GitHub 仓库。
2. 在 Railway 或 Render 新建 **Web Service**，选择该仓库：
   - **Build Command**：`npm install && npm run build`
   - **Start Command**：`npm start`
   - **持久化卷（Persistent Disk / Volume）**：将挂载目录指向 `/app/data`（确保你每天导入的文章、点赞/点踩记录和兴趣画像在重新部署后不会丢失！）。
3. 在环境变量面板配置：
   - `PUBLIC_BASE_URL=https://你的服务域名`
   - `MUSE_API_TOKEN=一段高强度随机密钥`
4. 部署完成后，访问 `https://你的服务域名/api/health` 验证返回 `"status": "ok"`，即获得真实可分享的专题 URL：`https://你的服务域名/article/<id>`。

### 方案 2：Docker / 个人云服务器（VPS）

项目根目录已内置生产级多阶段 `Dockerfile`：

```bash
# 构建镜像
docker build -t folio-muse-magazine .

# 启动容器（挂载本地 data 目录实现数据永久留存）
docker run -d \
  --name folio-muse \
  --restart unless-stopped \
  -p 4321:4321 \
  -v $(pwd)/data:/app/data \
  -e PUBLIC_BASE_URL="https://daily.yourdomain.com" \
  -e MUSE_API_TOKEN="your-secret-token" \
  folio-muse-magazine
```

随后在服务器前置 Nginx 或 Caddy 自动签发 Let's Encrypt HTTPS 证书并反向代理到 `127.0.0.1:4321`。

### 方案 3：仅本机运行 + Cloudflare Tunnel 临时公网体验（零服务器费用）

如果你先想在自己电脑上把整套链路和 Muse 跑通：

```bash
# 终端 1：构建并启动本地服务
npm run build
npm start

# 终端 2：使用 Cloudflare Quick Tunnel 暴露临时 HTTPS 公网地址
cloudflared tunnel --url http://localhost:4321
```

将 Cloudflare 返回的 `https://xxxx.trycloudflare.com` 填入页面 `/studio` 的「公网访问域名」输入框并点击「更新链接」，立刻就能用手机从 WhatsApp 点开真实专题页面！

---

## 三、数据备份与迁移

系统所有数据均以人类可读的格式化 JSON 原子保存在 `data/` 目录下：
- `articles.json`（全量文章）
- `editions.json`（历史期号）
- `feedback.json`（点赞/点踩/收藏事件）
- `readings.json`（阅读时长弱信号）
- `config.json`（主题风格与推荐配置）
- `bucket-history.json`（多日探索比例记录）

直接打包备份 `data/` 目录即可完整保留全部阅读记忆与兴趣画像。
