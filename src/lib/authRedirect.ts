const AUTH_LOOP_PATHS = new Set(['/login', '/signup']);

function pathnameOf(path: string): string {
  const withoutHash = path.split('#', 1)[0] ?? path;
  const withoutQuery = withoutHash.split('?', 1)[0] ?? withoutHash;
  if (withoutQuery.length > 1 && withoutQuery.endsWith('/')) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery;
}

export function safeRedirectPath(raw: string | null | undefined, fallback = '/'): string {
  if (!raw) return fallback;
  try {
    const decoded = decodeURIComponent(raw).trim();
    if (!decoded.startsWith('/') || decoded.startsWith('//') || decoded.startsWith('/\\')) {
      return fallback;
    }
    if (AUTH_LOOP_PATHS.has(pathnameOf(decoded))) {
      return fallback;
    }
    return decoded;
  } catch {
    return fallback;
  }
}

export function buildAuthHref(target: '/login' | '/signup', currentPath?: string | null): string {
  const sanitized = safeRedirectPath(currentPath, '');
  if (!sanitized || sanitized === '/') {
    return target;
  }
  return `${target}?redirectTo=${encodeURIComponent(sanitized)}`;
}
