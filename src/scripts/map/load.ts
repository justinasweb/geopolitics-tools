// Loading for the map scripts: what to do when the reader changes their mind, or a fetch fails.

/**
 * Loads what is wanted now: `wanted` is read again when a load ends, and only the load of the value it then gives is
 * returned, so a slow load of an earlier choice never replaces a later one. A failure of an earlier choice is dropped
 * too; a failure of the current one is thrown.
 */
export async function loadWanted<T>(wanted: () => string, load: (key: string) => Promise<T>): Promise<T> {
  for (;;) {
    const key = wanted();
    try {
      const value = await load(key);
      if (key === wanted()) return value;
    } catch (e) {
      if (key === wanted()) throw e;
    }
  }
}

/** One load shared by every caller and kept once it works. A failed one is forgotten, so the next call (Retry) loads again. */
export function retryable<T>(load: () => Promise<T>): () => Promise<T> {
  let kept: Promise<T> | null = null;
  return () => {
    if (!kept) {
      const p = load();
      kept = p;
      p.catch(() => { kept = null; });
    }
    return kept;
  };
}
