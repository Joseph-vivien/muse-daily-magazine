import type { FeedbackEvent, ReadingSignal, UserConfig } from '@shared/types';

/**
 * 免服务器 GitHub 双向云同步引擎（内置防误传明文保护 + Web Crypto AES-256-GCM 端到端加密）
 *
 * 隐私铁律：
 * 1. 上传前自动检测目标 GitHub 仓库是否为 Public（公开）；
 * 2. 若仓库为公开（Public）且未设置本地加密口令，强制拦截上传，绝不允许误传明文个人点赞/收藏/阅读轨迹；
 * 3. 若设置了本地加密口令，使用 PBKDF2 (120,000 次 SHA-256) + AES-256-GCM 在手机本地加密后再上传，
 *    GitHub 上仅存放无口令不可破解的密文，且公开仓库下不上传明文 sync/muse-briefing.json。
 */

export interface GitHubSyncConfig {
  enabled: boolean;
  repo: string; // 例如 "Joseph-vivien/muse-daily-magazine"
  branch: string; // 默认 "main"
  token: string; // Fine-grained PAT (Contents: Read & Write)，仅存当前设备本地
  encryptionPassphrase: string; // 本地端到端加密口令，绝不上传至云端
  lastSyncedAt?: string;
}

export interface CloudProfileSnapshot {
  updatedAt: string;
  config: UserConfig;
  feedbacks: FeedbackEvent[];
  readings: ReadingSignal[];
}

interface EncryptedEnvelope {
  encrypted: true;
  version: 1;
  algorithm: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256-120000';
  salt: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
  note: string;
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
        encryptionPassphrase: parsed.encryptionPassphrase || '',
        lastSyncedAt: parsed.lastSyncedAt
      };
    }
  } catch {
    // ignore
  }
  return {
    enabled: false,
    repo: 'Joseph-vivien/muse-daily-magazine',
    branch: 'main',
    token: '',
    encryptionPassphrase: ''
  };
}

export function saveGitHubSyncConfig(cfg: GitHubSyncConfig): void {
  window.localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(cfg));
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64.replace(/\n/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function encodeBase64Utf8(str: string): string {
  return bytesToBase64(new TextEncoder().encode(str));
}

function decodeBase64Utf8(b64: string): string {
  return new TextDecoder().decode(base64ToBytes(b64));
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 120000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptSnapshot(snapshot: CloudProfileSnapshot, passphrase: string): Promise<EncryptedEnvelope> {
  if (!window.crypto?.subtle) {
    throw new Error('当前浏览器环境不支持 Web Crypto 加密，请通过 HTTPS 访问后再同步');
  }
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const plainBytes = new TextEncoder().encode(JSON.stringify(snapshot));
  const cipherBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plainBytes
  );
  return {
    encrypted: true,
    version: 1,
    algorithm: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256-120000',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    updatedAt: snapshot.updatedAt,
    note: '本文件已在设备本地经 AES-256-GCM 端到端加密，无私人解密口令无法读取。'
  };
}

async function decryptSnapshot(env: EncryptedEnvelope, passphrase: string): Promise<CloudProfileSnapshot> {
  if (!passphrase.trim()) {
    throw new Error('云端备份已加密，请先填写你的「本地加密口令」后再拉取还原');
  }
  try {
    const salt = base64ToBytes(env.salt);
    const iv = base64ToBytes(env.iv);
    const cipherBytes = base64ToBytes(env.ciphertext);
    const key = await deriveAesKey(passphrase, salt);
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      cipherBytes as BufferSource
    );
    const jsonText = new TextDecoder().decode(plainBuf);
    return JSON.parse(jsonText) as CloudProfileSnapshot;
  } catch {
    throw new Error('解密失败：请检查「本地加密口令」是否与当初上传时填写的一致');
  }
}

async function checkRepoIsPrivate(cfg: GitHubSyncConfig): Promise<boolean> {
  const res = await fetch(`https://api.github.com/repos/${cfg.repo}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cfg.token}`
    }
  });
  if (!res.ok) {
    // 无法确认隐私状态时保守按公开仓库处理，确保绝不误传明文
    return false;
  }
  const info = (await res.json()) as { private?: boolean };
  return Boolean(info.private);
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
): Promise<{ syncedAt: string; encrypted: boolean; skippedPublicBriefing: boolean }> {
  if (!cfg.repo.includes('/') || !cfg.token.trim()) {
    throw new Error('请先填写正确的 GitHub 仓库名（如 Joseph-vivien/muse-daily-magazine）和访问 Token');
  }

  const isPrivate = await checkRepoIsPrivate(cfg);
  const passphrase = (cfg.encryptionPassphrase || '').trim();

  // 硬性防误传保护：公开仓库绝不允许明文写入个人赞踩收藏！
  if (!isPrivate && passphrase.length < 6) {
    throw new Error(
      '安全拦截：检测到该 GitHub 仓库当前为公开（Public）状态！为防止你的点赞、收藏与阅读轨迹暴露，请先填写至少 6 位的「本地加密口令」（将经 AES-256 加密成密文后再上传），或先将仓库改为 Private 私有。'
    );
  }

  const shouldEncrypt = passphrase.length >= 6;
  const profilePayload = shouldEncrypt
    ? JSON.stringify(await encryptSnapshot(snapshot, passphrase), null, 2)
    : JSON.stringify(snapshot, null, 2);

  await putRepoFile(
    cfg,
    'sync/profile.json',
    profilePayload,
    shouldEncrypt
      ? `chore(sync): 同步端到端加密阅读偏好快照 (${snapshot.updatedAt.slice(0, 10)})`
      : `chore(sync): 更新私人阅读偏好与点赞画像 (${snapshot.updatedAt.slice(0, 10)})`
  );

  // 仅当仓库是 Private 私有仓库时，才自动上传供 Muse 读取的明文 muse-briefing.json；
  // 公开仓库绝不上传明文兴趣简报，请使用「一键复制最新口味发给 Muse」私聊发送！
  let skippedPublicBriefing = false;
  if (isPrivate) {
    await putRepoFile(
      cfg,
      'sync/muse-briefing.json',
      JSON.stringify(museBriefing, null, 2),
      `chore(sync): 同步最新 Muse 每日选题兴趣画像 (${snapshot.updatedAt.slice(0, 10)})`
    );
  } else {
    skippedPublicBriefing = true;
  }

  const syncedAt = new Date().toISOString();
  saveGitHubSyncConfig({ ...cfg, enabled: true, lastSyncedAt: syncedAt });
  return { syncedAt, encrypted: shouldEncrypt, skippedPublicBriefing };
}

export async function pullProfileFromGitHub(
  cfg: GitHubSyncConfig
): Promise<CloudProfileSnapshot | null> {
  if (!cfg.repo.includes('/') || !cfg.token.trim()) {
    throw new Error('请先填写 GitHub 仓库名与访问 Token');
  }
  const file = await getRepoFile(cfg, 'sync/profile.json');
  if (!file) return null;
  const parsed = JSON.parse(file.content) as CloudProfileSnapshot | EncryptedEnvelope;

  let snapshot: CloudProfileSnapshot;
  if ('encrypted' in parsed && parsed.encrypted === true) {
    snapshot = await decryptSnapshot(parsed, cfg.encryptionPassphrase || '');
  } else {
    snapshot = parsed as CloudProfileSnapshot;
  }

  saveGitHubSyncConfig({ ...cfg, enabled: true, lastSyncedAt: new Date().toISOString() });
  return snapshot;
}
