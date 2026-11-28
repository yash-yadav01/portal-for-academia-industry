/**
 * Validates and sanitizes user-provided URLs to permit only safe http(s) schemes
 * and (for media previews/local uploads) strictly allowlisted safe base64 media URLs.
 * Blocks javascript:, vbscript:, data:text/html, data:image/svg+xml, and malformed URLs.
 */

const SAFE_MEDIA_DATA_URL_REGEX =
  /^data:(application\/pdf|image\/(png|jpe?g|webp));base64,[A-Za-z0-9+/=\s]+$/i;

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

export function sanitizeSafeMediaUrl(rawUrl, allowLocalData = true) {
  const safeHttp = sanitizeSafeUrl(rawUrl);
  if (safeHttp) return safeHttp;

  if (allowLocalData && typeof rawUrl === 'string') {
    const trimmed = rawUrl.trim();
    if (SAFE_MEDIA_DATA_URL_REGEX.test(trimmed)) {
      return trimmed;
    }
  }

  return '';
}
