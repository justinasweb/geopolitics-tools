// A country page shows one opening summary: the dossier's, else the opening paragraph, else the automatic one.
import { describe, expect, it } from 'vitest';
import { openingSummary } from '../../src/lib/opening-summary.ts';

const approved = (...ids: string[]) => (id: string) => (ids.includes(id) ? { text: id, ai: true } : null);

describe('opening summary', () => {
  it('shows an approved dossier summary first, even beside an opening paragraph', () => {
    expect(openingSummary('USA', approved('dossier:USA', 'intro:USA'))).toMatchObject({ kind: 'dossier', text: { text: 'dossier:USA' } });
  });

  it('else shows an approved opening paragraph', () => {
    expect(openingSummary('DEU', approved('intro:DEU'))).toMatchObject({ kind: 'intro', text: { text: 'intro:DEU' } });
  });

  it('else the automatic paragraph', () => {
    expect(openingSummary('DEU', approved())).toEqual({ kind: 'auto' });
    expect(openingSummary('USA', approved())).toEqual({ kind: 'auto' });
  });
});
