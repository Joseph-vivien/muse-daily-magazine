import { DailyImportPayloadSchema, FeedbackInputSchema, formatZodErrors } from '../../shared/schema.js';
import { deriveUserProfile, generateDailyRecommendations } from './recommender.js';
import type { MagazineStore } from './storage.js';
import { buildWhatsAppDigest } from './whatsapp.js';

/**
 * 面向 Muse 的轻量 MCP (Model Context Protocol / JSON-RPC 2.0) 工具处理器
 * 当本系统部署至公网 HTTPS 后，Muse 可通过远程 MCP 连接器或直接 REST API
 * 读取用户兴趣画像、导入每日文章 JSON、获取排序结果与 WhatsApp 摘要、写入反馈。
 */

export const MCP_TOOLS_CATALOG = [
  {
    name: 'get_user_interest_profile',
    description: '获取用户当前的主题兴趣画像、跨领域关联、隐藏主题及 60/25/15 探索比例，指导每日研究选题。',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    }
  },
  {
    name: 'import_daily_articles',
    description: '校验并导入 Muse 研究生成的每日结构化文章与期号 JSON，立即发布独立可分享专题页。',
    inputSchema: {
      type: 'object',
      properties: {
        edition: { type: 'object' },
        articles: { type: 'array' }
      },
      required: ['articles']
    }
  },
  {
    name: 'get_daily_recommendations',
    description: '读取指定日期经个性化算法排序与 60/25/15 配比平衡后的每日精选结果。',
    inputSchema: {
      type: 'object',
      properties: {
        date: { type: 'string', description: 'YYYY-MM-DD，省略则取最新一期' }
      }
    }
  },
  {
    name: 'get_whatsapp_digest',
    description: '生成可直接发送到 WhatsApp 的每日精选摘要文本与真实专题链接列表。',
    inputSchema: {
      type: 'object',
      properties: {
        date: { type: 'string', description: 'YYYY-MM-DD' },
        style: { type: 'string', enum: ['editorial', 'minimal', 'detailed'] }
      }
    }
  },
  {
    name: 'record_user_feedback',
    description: '写入或撤销用户的点赞、点踩或收藏反馈，实时更新兴趣画像。',
    inputSchema: {
      type: 'object',
      properties: {
        articleId: { type: 'string' },
        action: { type: 'string', enum: ['like', 'dislike', 'bookmark'] },
        scope: { type: 'string', enum: ['article', 'topic'] },
        reason: { type: 'string' },
        revoke: { type: 'boolean' }
      },
      required: ['articleId', 'action']
    }
  }
];

export function handleMcpJsonRpc(
  body: { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> },
  store: MagazineStore
): Record<string, unknown> {
  const id = body.id ?? null;
  const method = body.method;

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2025-03-26',
        serverInfo: {
          name: 'folio-muse-magazine',
          version: '1.0.0'
        },
        capabilities: {
          tools: {}
        }
      }
    };
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: MCP_TOOLS_CATALOG
      }
    };
  }

  if (method === 'tools/call') {
    const toolName = String(body.params?.name || '');
    const args = (body.params?.arguments || {}) as Record<string, unknown>;

    try {
      let data: unknown;
      const state = store.getState();

      if (toolName === 'get_user_interest_profile') {
        const profile = deriveUserProfile(
          state.articles,
          state.feedbacks,
          state.readings,
          state.config,
          state.bucketHistory
        );
        data = {
          subscribedTopics: state.config.subscribedTopics,
          strategyRatio: state.config.strategyRatio,
          hiddenTopics: state.config.hiddenTopics,
          topTopics: profile.topics.slice(0, 8),
          crossDomainLinks: profile.crossDomainLinks.slice(0, 5),
          recentChanges: profile.recentChanges.slice(0, 8)
        };
      } else if (toolName === 'import_daily_articles') {
        const parsed = DailyImportPayloadSchema.safeParse(args);
        if (!parsed.success) {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(
                    { error: 'Schema 校验未通过', details: formatZodErrors(parsed.error) },
                    null,
                    2
                  )
                }
              ]
            }
          };
        }
        const summary = store.importContent(parsed.data);
        const baseUrl = state.config.publicBaseUrl.replace(/\/$/, '');
        data = {
          ...summary,
          publishedUrls: parsed.data.articles.map((a) => ({
            id: a.id,
            title: a.title,
            url: `${baseUrl}/article/${a.id}`
          }))
        };
      } else if (toolName === 'get_daily_recommendations') {
        const date = typeof args.date === 'string' ? args.date : '';
        data = generateDailyRecommendations({
          targetDate: date,
          articles: state.articles,
          editions: state.editions,
          feedbacks: state.feedbacks,
          readings: state.readings,
          config: state.config,
          bucketHistory: state.bucketHistory
        });
      } else if (toolName === 'get_whatsapp_digest') {
        const date = typeof args.date === 'string' ? args.date : '';
        const style =
          args.style === 'minimal' || args.style === 'detailed' ? args.style : state.config.whatsappStyle;
        const rec = generateDailyRecommendations({
          targetDate: date,
          articles: state.articles,
          editions: state.editions,
          feedbacks: state.feedbacks,
          readings: state.readings,
          config: state.config,
          bucketHistory: state.bucketHistory
        });
        data = buildWhatsAppDigest(rec, state.config.publicBaseUrl, style);
      } else if (toolName === 'record_user_feedback') {
        const parsed = FeedbackInputSchema.safeParse(args);
        if (!parsed.success) {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: JSON.stringify(formatZodErrors(parsed.error)) }]
            }
          };
        }
        data = store.recordFeedback(parsed.data);
      } else {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `未知工具：${toolName}` }
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }]
        }
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32000, message: err instanceof Error ? err.message : '工具执行异常' }
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `不支持的 MCP 方法：${String(method)}` }
  };
}
