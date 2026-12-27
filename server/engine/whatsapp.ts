import type { RecommendationResponse, WhatsAppDigestResponse } from '../../shared/types.js';
import {
  buildWhatsAppDigest as buildDigestShared,
  normalizeBaseUrl
} from '../../shared/whatsapp.js';

export { normalizeBaseUrl };

export function buildWhatsAppDigest(
  rec: RecommendationResponse,
  publicBaseUrl: string,
  style: 'editorial' | 'minimal' | 'detailed' = 'editorial'
): WhatsAppDigestResponse {
  const cloudApiConfigured = Boolean(
    process.env.WHATSAPP_CLOUD_TOKEN &&
      process.env.WHATSAPP_PHONE_NUMBER_ID &&
      process.env.WHATSAPP_RECIPIENT_PHONE
  );
  return buildDigestShared(rec, publicBaseUrl, style, cloudApiConfigured);
}

/**
 * Meta 官方 WhatsApp Business Cloud API 发送适配函数
 */
export async function sendViaWhatsAppCloudApi(digestText: string): Promise<{
  ok: boolean;
  message: string;
  remoteResponse?: unknown;
}> {
  const token = process.env.WHATSAPP_CLOUD_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const recipient = process.env.WHATSAPP_RECIPIENT_PHONE;
  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v21.0';

  if (!token || !phoneNumberId || !recipient) {
    return {
      ok: false,
      message:
        '尚未配置 Meta WhatsApp Cloud API 环境变量（WHATSAPP_CLOUD_TOKEN、WHATSAPP_PHONE_NUMBER_ID、WHATSAPP_RECIPIENT_PHONE）。请使用「一键复制文本 / WhatsApp 网页分享」，或由 Muse 在 WhatsApp 定时任务中直接发送。'
    };
  }

  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: recipient,
      type: 'text',
      text: {
        preview_url: true,
        body: digestText
      }
    })
  });

  const payload = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return {
      ok: false,
      message: `WhatsApp Cloud API 返回错误（HTTP ${resp.status}）。注意：24 小时客服窗口之外需先在 Meta 后台审核并通过 Template 消息模板。`,
      remoteResponse: payload
    };
  }

  return {
    ok: true,
    message: '已通过 Meta WhatsApp Cloud API 成功发送每日摘要。',
    remoteResponse: payload
  };
}
