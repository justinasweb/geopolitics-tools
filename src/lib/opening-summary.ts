// The one summary under a country page's H1: an approved dossier summary first, else an approved opening paragraph,
// else the automatic paragraph written from the page's figures. Never two.
import { DOSSIERS } from './country.ts';
import { INTRO_COUNTRIES } from './ai/intro-facts.ts';
import { publishedText, type Published } from './ai/texts.ts';

export type OpeningSummary = { kind: 'dossier' | 'intro'; text: Published } | { kind: 'auto' };

/** `published` is what a page may show for a text id (approved and current), or null. */
export function openingSummary(id: string, published: (textId: string) => Published | null = publishedText): OpeningSummary {
  for (const [kind, ids] of [['dossier', DOSSIERS], ['intro', INTRO_COUNTRIES]] as const) {
    const text = ids.includes(id) ? published(`${kind}:${id}`) : null;
    if (text) return { kind, text };
  }
  return { kind: 'auto' };
}
