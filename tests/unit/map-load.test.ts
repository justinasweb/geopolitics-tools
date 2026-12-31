import { describe, expect, it } from 'vitest';
import { loadWanted } from '../../src/scripts/map/load.ts';

/** Loads that end only when the test says so. */
function held() {
  const open = new Map<string, { resolve: (v: string) => void; reject: (e: Error) => void }>();
  const load = (key: string) => new Promise<string>((resolve, reject) => { open.set(key, { resolve, reject }); });
  return { load, open };
}
const tick = () => new Promise((r) => setTimeout(r));

describe('loading the layer wanted now (Atlas)', () => {
  it('gives the layer picked last, not the one whose load ends last', async () => {
    const { load, open } = held();
    let wanted = 'lithium';
    const got = loadWanted(() => wanted, load);
    wanted = 'oil';
    open.get('lithium')!.resolve('lithium file');
    await tick();
    open.get('oil')!.resolve('oil file');
    expect(await got).toBe('oil file');
  });

  it('drops a failure of a layer no longer wanted, and throws one of the layer that is', async () => {
    const { load, open } = held();
    let wanted = 'lithium';
    const got = loadWanted(() => wanted, load);
    wanted = 'oil';
    open.get('lithium')!.reject(new Error('lithium 500'));
    await tick();
    open.get('oil')!.reject(new Error('oil 500'));
    await expect(got).rejects.toThrow('oil 500');
  });
});
