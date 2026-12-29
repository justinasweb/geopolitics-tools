// Counts clicks on a group of links with a Fathom event (src/lib/events.ts): a click on a link inside an element
// marked data-gt-event, a middle click, or a country picked in the finder. It sends the group's name and nothing
// else, sets no cookie and stores nothing. It never stops or delays the link, and does nothing where Fathom is
// blocked or fails to load (`window.fathom` is then missing): the links work as plain links either way.
type Fathom = { trackEvent?: (name: string) => void };

function count(from: EventTarget | null) {
  const name = (from as Element | null)?.closest?.<HTMLElement>('[data-gt-event]')?.dataset.gtEvent;
  if (!name) return;
  try {
    (window as unknown as { fathom?: Fathom }).fathom?.trackEvent?.(name);
  } catch {
    /* Fathom failed: the click goes on as it would have */
  }
}

export function initEvents() {
  document.addEventListener('click', (e) => {
    const link = (e.target as Element).closest('a');
    if (link) count(link);
  });
  document.addEventListener('auxclick', (e) => {
    const link = e.button === 1 ? (e.target as Element).closest('a') : null;
    if (link) count(link);
  });
  // The country finder opens a page itself (controls.ts) after announcing the pick.
  document.addEventListener('gt-pick', (e) => count(e.target));
}
