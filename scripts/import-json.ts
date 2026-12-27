import fs from 'node:fs';
import path from 'node:path';
import { DailyImportPayloadSchema, formatZodErrors } from '../shared/schema.js';
import { MagazineStore } from '../server/engine/storage.js';

/**
 * CLI 文件导入脚本（兜底及自动化方案）
 * 用法：npm run import -- ./muse-handoff/SAMPLE_DAILY_IMPORT.json
 */

const fileArg = process.argv[2];
if (!fileArg) {
  console.error('用法：npm run import -- <JSON文件路径>');
  process.exit(1);
}

const resolvedPath = path.resolve(process.cwd(), fileArg);
if (!fs.existsSync(resolvedPath)) {
  console.error(`错误：找不到文件 ${resolvedPath}`);
  process.exit(1);
}

try {
  const raw = fs.readFileSync(resolvedPath, 'utf-8');
  const json = JSON.parse(raw);
  const parsed = DailyImportPayloadSchema.safeParse(json);

  if (!parsed.success) {
    console.error('❌ Schema 校验失败，请修正以下字段：');
    for (const err of formatZodErrors(parsed.error)) {
      console.error(`  - ${err.path}: ${err.message}`);
    }
    process.exit(1);
  }

  const store = new MagazineStore();
  const result = store.importContent(parsed.data);
  const baseUrl = store.getConfig().publicBaseUrl.replace(/\/$/, '');

  console.log(`✅ 导入成功！期号日期：${result.editionDate}`);
  console.log(`   新增文章：${result.importedCount} 篇，更新文章：${result.updatedCount} 篇`);
  console.log('\n已生成的专题页链接：');
  for (const a of parsed.data.articles) {
    console.log(`   [${a.topic}] ${a.title}\n   -> ${baseUrl}/article/${a.id}`);
  }
} catch (error) {
  console.error('❌ 解析或写入失败：', error instanceof Error ? error.message : error);
  process.exit(1);
}
