export function canCreateInitialAdministrator(input: {
  hasAdministrator: boolean;
}): boolean {
  return !input.hasAdministrator;
}

/**
 * Reverse proxies may terminate TLS before the request reaches Next.js.
 * Compare the browser Origin host with the externally forwarded host rather
 * than comparing URL origins whose schemes can legitimately differ.
 */
export function isSameOriginHost(origin: string, requestHost: string): boolean {
  if (!requestHost) return false;

  try {
    return new URL(origin).host.toLowerCase() === requestHost.trim().toLowerCase();
  } catch {
    return false;
  }
}
