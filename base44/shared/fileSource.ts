// Restricts file-reading functions to files this platform stores, so a caller
// can never point them at an arbitrary address on the internet.
const ALLOWED_SUFFIXES = ['base44.com', 'wixstatic.com'];

export function isAppFileUrl(value: unknown): boolean {
  let url: URL;
  try {
    url = new URL(String(value || ''));
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  return ALLOWED_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}