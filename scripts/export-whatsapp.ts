import { generateDailyRecommendations } from '../server/engine/recommender.js';
import { MagazineStore } from '../server/engine/storage.js';
import { buildWhatsAppDigest } from '../server/engine/whatsapp.js';

/**
 * CLI 命令行一键导出当日 WhatsApp 推送文本
 * 用法：npm run export-whatsapp -- [YYYY-MM-DD] [editorial|minimal|detailed]
 */

const dateArg = process.argv[2] || '';
const styleArg = process.argv[3];
const style = styleArg === 'minimal' || styleArg === 'detailed' ? styleArg : 'editorial';

const store = new MagazineStore();
const state = store.getState();
const rec = generateDailyRecommendations({
  targetDate: dateArg,
  articles: state.articles,
  editions: state.editions,
  feedbacks: state.feedbacks,
  readings: state.readings,
  config: state.config,
  bucketHistory: state.bucketHistory
});

const digest = buildWhatsAppDigest(rec, state.config.publicBaseUrl, style);

console.log('================ WhatsApp 每日摘要 ================\n');
console.log(digest.text);
console.log('\n===================================================');
console.log(`一键分享链接：${digest.shareUrl}`);
