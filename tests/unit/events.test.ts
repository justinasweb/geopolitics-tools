import { beforeAll, describe, expect, it, vi } from 'vitest';
import { HOME_EVENTS } from '../../src/lib/events.ts';

// The homepage's click counts: one Fathom event for each group of links (src/scripts/events.ts).
process.env.GT_DATA = 'sample';
const GROUPS = ['tool', 'questionCard', 'questionList', 'tryLink', 'topic', 'country', 'ranking'];

describe('home events', () => {
  it('has one distinct event name for each of the seven groups', () => {
    expect(Object.keys(HOME_EVENTS)).toEqual(GROUPS);
    expect(new Set(Object.values(HOME_EVENTS)).size).toBe(7);
  });

  describe('the homepage', () => {
    let html: string;
    beforeAll(async () => {
      const { experimental_AstroContainer: AstroContainer } = await import('astro/container');
      const HomePage = (await import('../../src/templates/HomePage.astro')).default;
      html = await (await AstroContainer.create({ astroConfig: { site: 'https://geopolitics.tools' } as never })).renderToString(HomePage);
    }, 120_000);

    it('marks each group with its name, and puts no handler or tracking on a link', () => {
      for (const name of Object.values(HOME_EVENTS)) expect(html, name).toContain(`data-gt-event="${name}"`);
      expect([...new Set([...html.matchAll(/data-gt-event="([^"]+)"/g)].map((m) => m[1]))].sort()).toEqual(Object.values(HOME_EVENTS).sort());
      expect(html).not.toMatch(/<a [^>]*(onclick|data-fathom|ping=)/i);
    });
  });

  describe('the script', () => {
    const setup = async (fathom?: unknown) => {
      const listeners: Record<string, ((e: unknown) => void)[]> = {};
      const link = (group: string | null): unknown => ({ closest: (sel: string) => (sel === 'a' ? link(group) : sel === '[data-gt-event]' ? (group ? { dataset: { gtEvent: group } } : null) : null) });
      vi.stubGlobal('document', { addEventListener: (n: string, f: (e: unknown) => void) => (listeners[n] ??= []).push(f) });
      vi.stubGlobal('window', { fathom });
      const { initEvents } = await import('../../src/scripts/events.ts');
      initEvents();
      return { fire: (name: string, e: unknown) => listeners[name].forEach((f) => f(e)), link };
    };

    it('sends the group name for a click, a middle click and a picked country', async () => {
      const trackEvent = vi.fn();
      const { fire, link } = await setup({ trackEvent });
      fire('click', { target: link('home: tool') });
      fire('auxclick', { button: 1, target: link('home: topic') });
      fire('auxclick', { button: 2, target: link('home: ranking') });
      fire('gt-pick', { target: link('home: country') });
      fire('click', { target: link(null) });
      expect(trackEvent.mock.calls).toEqual([['home: tool'], ['home: topic'], ['home: country']]);
    });

    it('does nothing, and does not throw, where Fathom is blocked or fails', async () => {
      const blocked = await setup(undefined);
      expect(() => blocked.fire('click', { target: blocked.link('home: tool') })).not.toThrow();
      const failing = await setup({ trackEvent: () => { throw new Error('blocked'); } });
      expect(() => failing.fire('click', { target: failing.link('home: tool') })).not.toThrow();
    });
  });
});
