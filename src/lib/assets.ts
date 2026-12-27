/**
 * 静态资源路径解析器：兼容根路径部署（localhost / 自定义域名）与 GitHub Pages 子路径（/<repo>/）
 */
export function resolveAssetUrl(src: string): string {
  if (!src) return src;
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
    return src;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanSrc = src.startsWith('/') ? src.slice(1) : src;
  return `${normalizedBase}${cleanSrc}`;
}

/** 获取当前站点的公网根路径（包含 GitHub Pages 的子路径） */
export function detectCurrentSiteBaseUrl(): string {
  if (typeof window === 'undefined') return 'http://localhost:4321';
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
  return `${window.location.origin}${cleanBase}`;
}
