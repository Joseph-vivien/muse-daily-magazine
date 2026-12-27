import { spawnSync } from 'node:child_process';

/**
 * Cloudflare Pages 私有托管专用一键构建脚本（跨 Windows / Linux 零配置）
 * Cloudflare Pages 自动注入 CF_PAGES_URL，本脚本自动开启静态零服务器模式与根目录路径 `/`
 */
const env: NodeJS.ProcessEnv = {
  ...process.env,
  VITE_STATIC_MODE: 'true',
  VITE_BASE_PATH: '/'
};

const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';

const viteRes = spawnSync(npxCmd, ['vite', 'build'], { stdio: 'inherit', env, shell: process.platform === 'win32' });
if (viteRes.status !== 0) process.exit(viteRes.status ?? 1);

const pagesRes = spawnSync(npxCmd, ['tsx', 'scripts/build-pages.ts'], { stdio: 'inherit', env, shell: process.platform === 'win32' });
process.exit(pagesRes.status ?? 0);
