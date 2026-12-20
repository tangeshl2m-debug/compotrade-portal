/**
 * Формирует корректный URL статического ресурса из папки public/
 * для обоих режимов сборки: корень `/` (nginx) и подпапка `/compotrade-portal/` (GitHub Pages).
 */
export function resolveAssetUrl(path?: string): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) {
    return path;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = path.replace(/^\/+/, '');
  return `${normalizedBase}${normalizedPath}`;
}
