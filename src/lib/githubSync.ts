import type { FeedbackEvent, ReadingSignal, UserConfig } from '@shared/types';

/**
 * 免服务器 GitHub 双向云同步引擎
 * 原理：在纯 GitHub Pages 静态模式下，用户只需填入自己的 GitHub 仓库（owner/repo）与细粒度 PAT Token（仅存本机 localStorage），
 * 即可一键把手机/电脑上的点赞、收藏、视觉风格与兴趣画像同步到仓库的 `sync/profile.json` 和 `sync/muse-briefing.json`：
 * 1. 手机点赞 -> 电脑一键拉取即可无缝同步；
 * 2. Muse 每天研究前直接读取仓库的 `sync/muse-briefing.json`，零服务器实现 100% 自动推荐闭环！
 */

export interface GitHubSyncConfig {
  enabled: boolean;
  repo: string; // 例如 "Joseph-vivien/muse-daily-magazine"
  branch: string; // 默认 "main"
  token: string; // Fine-grained PAT (Contents: Read & Write)
  lastSyncedAt?: string;
}

export interface CloudProfileSnapshot {
  updatedAt: string;
  config: UserConfig;
  feedbacks: FeedbackEvent[];
  readings: ReadingSignal[];
}

const SYNC_CFG_KEY = 'folio_muse_github_sync_cfg_v1';

export function getGitHubSyncConfig(): GitHubSyncConfig {
  try {
    const raw = window.localStorage.getItem(SYNC_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GitHubSyncConfig>;
      return {
        enabled: Boolean(parsed.enabled),
        repo: parsed.repo || 'Joseph-vivien/muse-daily-magazine',
        branch: parsed.branch || 'main',
        token: parsed.token || '',
        lastSyncedAt: parsed.lastSyncedAt
      };
    }
  } catch {
    // ignore
  }
  return { enabled: false, repo: 'Joseph-vivien/muse-daily-magazine', branch: 'main', token: '' };
}

export function saveGitHubSyncConfig(cfg: GitHubSyncConfig): void {
  window.localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(cfg));
}

function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function decodeBase64Utf8(b64: string): string {
  const binary = atob(b64.replace(/\n/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function getRepoFile(
  cfg: GitHubSyncConfig,
  filePath: string
): Promise<{ sha: string; content: string } | null> {
  const url = `https://api.github.com/repos/${cfg.repo}/contents/${filePath}?ref=${encodeURIComponent(cfg.branch)}`;
  const res = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cfg.token}`
    }
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(`读取 GitHub 文件失败（HTTP ${res.status}）：${errBody.message || '请检查仓库名与 Token 权限'}`);
  }
  const data = (await res.json()) as { sha: string; content: string };
  return { sha: data.sha, content: decodeBase64Utf8(data.content) };
}

async function putRepoFile(
  cfg: GitHubSyncConfig,
  filePath: string,
  content: string,
  message: string
): Promise<void> {
  const existing = await getRepoFile(cfg, filePath);
  const url = `https://api.github.com/repos/${cfg.repo}/contents/${filePath}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      message,
      branch: cfg.branch,
      content: encodeBase64Utf8(content),
      ...(existing?.sha ? { sha: existing.sha } : {})
    })
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(`同步写入 GitHub 失败（HTTP ${res.status}）：${errBody.message || '请确认 Token 具备 Contents 读写权限'}`);
  }
}

export async function pushProfileToGitHub(
  cfg: GitHubSyncConfig,
  snapshot: CloudProfileSnapshot,
  museBriefing: Record<string, unknown>
): Promise<string> {
  if (!cfg.repo.includes('/') || !cfg.token.trim()) {
    throw new Error('请先填写正确的 GitHub 仓库名（如 username/muse-daily-magazine）和访问 Token');
  }
  await putRepoFile(
    cfg,
    'sync/profile.json',
    JSON.stringify(snapshot, null, 2),
    `chore(sync): 更新私人阅读偏好与点赞画像 (${snapshot.updatedAt.slice(0, 10)})`
  );
  await putRepoFile(
    cfg,
    'sync/muse-briefing.json',
    JSON.stringify(museBriefing, null, 2),
    `chore(sync): 同步最新 Muse 每日选题兴趣画像 (${snapshot.updatedAt.slice(0, 10)})`
  );
  const syncedAt = new Date().toISOString();
  saveGitHubSyncConfig({ ...cfg, enabled: true, lastSyncedAt: syncedAt });
  return syncedAt;
}

export async function pullProfileFromGitHub(
  cfg: GitHubSyncConfig
): Promise<CloudProfileSnapshot | null> {
  if (!cfg.repo.includes('/') || !cfg.token.trim()) {
    throw new Error('请先填写 GitHub 仓库名与访问 Token');
  }
  const file = await getRepoFile(cfg, 'sync/profile.json');
  if (!file) return null;
  const parsed = JSON.parse(file.content) as CloudProfileSnapshot;
  saveGitHubSyncConfig({ ...cfg, enabled: true, lastSyncedAt: new Date().toISOString() });
  return parsed;
}
