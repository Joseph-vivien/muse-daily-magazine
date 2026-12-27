# WhatsApp 每日推送接入说明

本系统提供 **三种由简到繁的 WhatsApp 推送方式**，无论你是否申请了 Meta 商业开发账号，都能立刻用起来。

---

## 方式一：由 Muse 原生 WhatsApp 定时任务推送（最推荐 · 零额外费用）

**原理**：Meta Muse 原生运行在你的个人 WhatsApp 对话中，具备 `Scheduled tasks` 定时发消息能力，无需注册企业号、无需申请模板审批。

**操作步骤**：
1. 将本杂志系统部署到公网 HTTPS（参考 `DEPLOYMENT_GUIDE.md`）。
2. 将你的 `/api/mcp` 端点配置为 Muse 的远程连接器（或允许 Muse 请求你的公网接口）。
3. 在 WhatsApp 中打开与 Muse 的对话，发送 `DAILY_RESEARCH_PROMPT.md` 里的提示词，并指令它创建每日早晨的 `Daily` 定时任务。
4. 每天早晨 Muse 会自动完成研究 → 发布深度专题页 → 调用 `get_whatsapp_digest` 拿取排版精美的 5 条摘要和真实链接 → 直接发进你的 WhatsApp 对话框。

---

## 方式二：手动一键复制 / 唤起 WhatsApp 分享（已开箱即用 · 无需配置）

在尚未完成公网部署或未配置官方 API 时：
1. 打开网页 `/studio`（WhatsApp & Muse 工坊），或运行命令行 `npm run export-whatsapp`。
2. 选择日期与三种排版模板之一（经典杂志编辑风 / 极简清单风 / 完整导读风）。
3. 点击 **「一键复制 WhatsApp 文本」** 直接粘贴发送，或点击 **「打开 WhatsApp 手动发送」**（通过官方 `https://wa.me/?text=...` 协议唤起客户端）。

---

## 方式三：Meta 官方 WhatsApp Business Platform (Cloud API) 服务端自动发送

如果你希望由**本系统后端（例如搭配 Cron / GitHub Actions）独立定时向你的 WhatsApp 主动推送消息**，需按 Meta 官方合规流程接入：

### 所需前提与配置步骤

1. 前往 [Meta for Developers](https://developers.facebook.com/) 创建开发者应用（类型选择 **Business**），并添加 **WhatsApp** 产品。
2. 在 WhatsApp > API Setup 中：
   - 获取测试号码或绑定正式商业号码，记录 **`Phone Number ID`**（填入 `WHATSAPP_PHONE_NUMBER_ID`）。
   - 生成永久系统用户访问令牌（System User Permanent Access Token，具备 `whatsapp_business_messaging` 权限，填入 `WHATSAPP_CLOUD_TOKEN`）。
   - 在测试阶段将你的个人手机号加入测试白名单，并将国际格式手机号（如 `8613800138000`）填入 `WHATSAPP_RECIPIENT_PHONE`。
3. **重要官方规则提示（24 小时会话窗口限制）**：
   - Meta 规定：若接收者在过去 24 小时内未主动向该企业号发过消息，企业号**不能直接发送自由文本（`type: "text"`）**，必须先在 WhatsApp Manager 中创建一个 **Utility 类别的 Message Template**（例如包含日期与 5 条摘要变量的模板），审核通过后以模板消息发起每日首条推送。
   - 本系统 `server/engine/whatsapp.ts` 中的 `sendViaWhatsAppCloudApi()` 已完整封装了标准 Graph API 调用结构；如果你在 24 小时会话窗内测试可直接发送自由文本，长期无人值守每日推送建议在 Meta 后台审核模板后将 payload 中的 `type` 调整为 `template`。
4. **平台政策提醒**：Meta 对第三方通用 AI 聊天机器人接入 WhatsApp Business API 有严格合规政策限制；将 Cloud API 仅用于你本人的定向内容通知/订阅简报并遵守模板规范更为稳妥，个人日常交互则强烈建议直接使用 **方式一（Muse 原生 WhatsApp 通道）**。
