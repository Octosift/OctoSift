/**
 * Copies text from a click handler. Browsers offer `navigator.clipboard` only on https and on
 * localhost, so a dashboard opened over plain http on another address (a home server, a VPS)
 * has none; there the older copy command still works while the click is in progress. Call this
 * before anything that moves focus, such as opening a new tab.
 */
export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator.clipboard === 'undefined') return copyWithSelection(text);
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Refused (permissions, focus lost): the older command may still be allowed.
    return copyWithSelection(text);
  }
}

function copyWithSelection(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  try {
    // Deprecated, but the only copy that works outside a secure context.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    return document.execCommand('copy');
  } catch {
    // Some browsers throw instead of returning false; the caller tells the user to copy by hand.
    return false;
  } finally {
    area.remove();
  }
}
