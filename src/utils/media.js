const UNSAFE_PROTOCOL_RE = /^(?:javascript|data|vbscript|file):/i;
const SAFE_HTTP_RE = /^https?:\/\//i;
const SAFE_RELATIVE_RE = /^\/(?!\/)/;
const BLOCKED_ASSET_EXT_RE =
  /\.(?:html?|xhtml|js|mjs|cjs|jsx|ts|tsx|php|py|rb|sh|bash|zsh|ps1|bat|cmd|exe|dll|so|msi)$/i;
const ALLOWED_IMAGE_EXT_RE = /\.(?:png|jpe?g|webp)$/i;

/**
 * Normalize collection JSON that may be either a plain array or `{ items: [...] }`.
 */
export function normalizeCollectionItems(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  return [];
}

/**
 * Validate external/internal hrefs (allows #anchors, root-relative paths, https/http, mailto, tel).
 * Rejects javascript:, data:, vbscript:, backslashes, and path traversal.
 */
export function sanitizeSafeHref(rawHref) {
  if (typeof rawHref !== 'string') return null;
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (UNSAFE_PROTOCOL_RE.test(trimmed)) return null;
  if (trimmed.includes('\\') || trimmed.includes('..')) return null;

  if (trimmed.startsWith('#')) {
    return trimmed.length > 1 ? trimmed : null;
  }
  if (SAFE_RELATIVE_RE.test(trimmed)) {
    return encodeURI(decodeSafe(trimmed));
  }
  if (SAFE_HTTP_RE.test(trimmed) || /^mailto:/i.test(trimmed) || /^tel:/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function decodeSafe(value) {
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}

/**
 * Resolve CMS-managed image field value safely.
 * Returns { kind: 'public', src } for `/uploads/...` or `https://...`,
 * or { kind: 'bundled', fileName } for assets under `src/assets/*`.
 */
export function resolveManagedImageRef(rawValue, { allowDefaultSvg = false } = {}) {
  if (typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  if (!trimmed) return null;
  if (UNSAFE_PROTOCOL_RE.test(trimmed) || trimmed.includes('\\') || trimmed.includes('..')) {
    return null;
  }
  if (BLOCKED_ASSET_EXT_RE.test(trimmed)) return null;

  const isSvg = /\.svg(?:\?.*)?$/i.test(trimmed);
  if (isSvg && !(allowDefaultSvg && /^\/?avatar\.svg$/i.test(trimmed))) {
    return null;
  }

  if (SAFE_HTTP_RE.test(trimmed)) {
    return ALLOWED_IMAGE_EXT_RE.test(trimmed.split('?')[0])
      ? { kind: 'public', src: trimmed }
      : null;
  }

  if (trimmed.startsWith('/uploads/')) {
    return ALLOWED_IMAGE_EXT_RE.test(trimmed)
      ? { kind: 'public', src: encodeURI(decodeSafe(trimmed)) }
      : null;
  }

  const fileName = decodeSafe(trimmed.replace(/^\/+/, '').split('/').pop() || '');
  if (!fileName) return null;
  if (isSvg && allowDefaultSvg && /^avatar\.svg$/i.test(fileName)) {
    return { kind: 'bundled', fileName: 'avatar.svg', isDefaultAvatar: true };
  }
  if (!ALLOWED_IMAGE_EXT_RE.test(fileName)) return null;
  return { kind: 'bundled', fileName, isDefaultAvatar: false };
}

/**
 * Resolve portfolio résumé URL, prioritizing validated CMS-uploaded PDF when present,
 * falling back to external resumeLink.
 */
export function resolveResumeHref(heroData) {
  const pdfPath = typeof heroData?.resumePdf === 'string' ? heroData.resumePdf.trim() : '';
  if (pdfPath) {
    const cleanPdf = sanitizeSafeHref(pdfPath);
    if (cleanPdf && /\.pdf(?:\?.*)?$/i.test(cleanPdf) && !BLOCKED_ASSET_EXT_RE.test(cleanPdf)) {
      return cleanPdf;
    }
  }
  return sanitizeSafeHref(heroData?.resumeLink) || null;
}
