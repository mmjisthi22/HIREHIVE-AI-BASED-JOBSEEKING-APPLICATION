const ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'UL',
  'OL',
  'LI',
  'H1',
  'H2',
  'H3',
  'H4',
  'DIV',
  'SPAN',
  'BLOCKQUOTE',
]);

const BLOCKED_SUBTREE_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'FORM',
  'INPUT',
  'TEXTAREA',
  'BUTTON',
  'SVG',
  'MATH',
  'LINK',
  'META',
]);

/**
 * Sanitizes user-supplied HTML so only benign text formatting tags remain.
 * Strips scripts, iframes, inline event handlers, styles, and unsafe URLs.
 */
export const sanitizeHtml = (dirtyHtml) => {
  if (!dirtyHtml || typeof dirtyHtml !== 'string') return '';

  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return dirtyHtml
      .replace(/<(script|style|iframe|object|embed|svg)[\s\S]*?<\/\1>/gi, '')
      .replace(/<[^>]*>/g, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(dirtyHtml, 'text/html');

  const cleanNode = (node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.tagName.toUpperCase();
        if (BLOCKED_SUBTREE_TAGS.has(tag)) {
          child.remove();
          continue;
        }

        if (!ALLOWED_TAGS.has(tag)) {
          // Unwrap disallowed tags while keeping safe text/children
          cleanNode(child);
          while (child.firstChild) {
            node.insertBefore(child.firstChild, child);
          }
          child.remove();
          continue;
        }

        // Strip all attributes to eliminate event handlers and style/URL injection
        for (const attr of Array.from(child.attributes)) {
          child.removeAttribute(attr.name);
        }

        cleanNode(child);
      } else if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
      }
    }
  };

  cleanNode(doc.body);
  return doc.body.innerHTML;
};

/**
 * Validates and normalizes external URLs (http/https only).
 * Returns null if the URL uses an unsafe scheme (e.g., javascript:, data:).
 */
export const safeExternalUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.includes('://')
      ? trimmed
      : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
};

/**
 * Safely parses an array, JSON array string, or comma-separated string into a clean string array.
 */
export const normalizeStringArray = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === 'string' ? item.trim() : String(item || '').trim()))
      .filter(Boolean);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => String(item || '').trim()).filter(Boolean);
        }
      } catch {
        // Fall through to comma-split
      }
    }
    return trimmed
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
};

/**
 * Formats a date string consistently, returning fallback text for missing or invalid dates.
 */
export const formatDate = (dateString, options = {}, fallback = 'Not specified') => {
  if (!dateString) return fallback;
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return fallback;

  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options,
  });
};

/**
 * Formats a timestamp as a concise relative string (e.g., "Posted 10 mins ago", "Posted 2 days ago").
 */
export const formatRelativePostedTime = (dateString) => {
  if (!dateString) return 'Posted recently';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'Posted recently';

  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0) return 'Posted today';

  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Posted just now';
  if (minutes < 60) return `Posted ${minutes} min${minutes === 1 ? '' : 's'} ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Posted ${hours} hour${hours === 1 ? '' : 's'} ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `Posted ${days} day${days === 1 ? '' : 's'} ago`;

  return `Posted ${formatDate(dateString)}`;
};

/**
 * Formats an amount in Sri Lankan Rupees (LKR) consistently.
 */
export const formatCurrencyLKR = (amount) => {
  const num = Number(amount);
  if (Number.isNaN(num)) return 'LKR 0.00';
  return new Intl.NumberFormat('en-LK', {
    style: 'currency',
    currency: 'LKR',
    minimumFractionDigits: 2,
  }).format(num);
};

/**
 * Calculates total work experience in years & formatted label from Work_Experience records.
 */
export const calculateExperienceSummary = (experiences = []) => {
  if (!Array.isArray(experiences) || experiences.length === 0) {
    return { totalYears: 0, totalMonths: 0, label: 'No experience' };
  }

  let totalMonths = 0;
  for (const exp of experiences) {
    if (!exp?.from) continue;
    const from = new Date(exp.from);
    const to = exp.to ? new Date(exp.to) : new Date();
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) continue;

    const months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
    totalMonths += Math.max(0, months);
  }

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  let label = 'No experience';
  if (years >= 10) {
    label = '10+ Years';
  } else if (years > 0) {
    label = `${years} Year${years > 1 ? 's' : ''}`;
  } else if (months > 0) {
    label = `${months} Month${months > 1 ? 's' : ''}`;
  }

  return {
    totalYears: totalMonths / 12,
    totalMonths,
    label,
  };
};

