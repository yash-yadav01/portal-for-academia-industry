/**
 * Validates and sanitizes user-provided URLs to permit only safe http(s) schemes.
 * Blocks javascript:, data:, vbscript:, and malformed URLs.
 */

export function isValidSafeUrl(rawUrl) {
  if (rawUrl === undefined || rawUrl === null) return true;
  const trimmed = String(rawUrl).trim();
  if (!trimmed) return true;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeSafeUrl(rawUrl) {
  if (rawUrl === undefined || rawUrl === null) return '';
  const trimmed = String(rawUrl).trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}
