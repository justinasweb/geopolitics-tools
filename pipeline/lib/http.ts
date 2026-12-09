// HTTP for fetchers: a polite user agent, timeouts, a few retries on network errors and 5xx, and
// error messages without query strings, bot tokens in paths or the values of secret env vars, so a key
// never reaches a log or status.json.
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';

const UA = 'geopolitics.tools data fetcher (+https://geopolitics.tools)';

export interface GetOptions {
  /** Milliseconds before one attempt is abandoned. Default 60 s. */
  timeout?: number;
  tries?: number;
  headers?: Record<string, string>;
  method?: 'GET' | 'POST';
  body?: string;
}

export interface Http {
  get(url: string, opts?: GetOptions): Promise<Response>;
}

/** Env vars whose values never appear in a message: Telegram, Cloudflare, GitHub, and any key, token or secret. */
const SECRET_NAME = /^(TELEGRAM_|CLOUDFLARE_|CF_|GH_|GITHUB_TOKEN$)|(_KEY|_TOKEN|_SECRET)$/;

/** The text with every secret env var's value (8 characters or more, longest first) replaced by "…". */
export function scrub(text: string, env: NodeJS.ProcessEnv = process.env): string {
  const values = Object.entries(env)
    .filter(([k, v]) => SECRET_NAME.test(k) && v && v.length >= 8)
    .map(([, v]) => v as string)
    .sort((a, b) => b.length - a.length);
  return values.reduce((t, v) => t.split(v).join('…'), text);
}

/** The URL as it may appear in logs: host and path only, with a Telegram bot token (/bot<token>/) taken out. */
export const redact = (url: string) => {
  try {
    const u = new URL(url);
    return scrub(`${u.host}${u.pathname.replace(/\/bot[^/]+/g, '/bot…')}${u.search ? '?…' : ''}`);
  } catch {
    return '(bad URL)';
  }
};

export class HttpError extends Error {
  status: number;
  /** Milliseconds the server asked us to wait (Retry-After), if it did. */
  retryAfter?: number;
  constructor(status: number, url: string, detail = '', retryAfter?: number) {
    super(scrub(`HTTP ${status} from ${redact(url)}${detail ? `: ${detail}` : ''}`));
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

/** A Retry-After header (seconds or an HTTP date) in milliseconds; undefined when absent or unreadable. */
export function retryAfterMs(value: string | null, now = Date.now()): number | undefined {
  if (!value) return undefined;
  const ms = /^\d+$/.test(value.trim()) ? Number(value) * 1000 : Date.parse(value) - now;
  return Number.isFinite(ms) ? Math.max(0, ms) : undefined;
}

/** A failure that says nothing about our code or the data: the network, a timeout, a server error. */
export class NetworkError extends Error {
  constructor(message: string) {
    super(scrub(message));
  }
}

/** True for errors that may pass on their own (network, timeouts, 5xx, 429), as opposed to a wrong address or changed data. */
export const isTransient = (e: unknown) => e instanceof NetworkError || (e instanceof HttpError && (e.status >= 500 || e.status === 429));

const wait = (ms: number) => new Promise((s) => setTimeout(s, ms));

export function createHttp(fetchImpl: typeof fetch = fetch, retryDelay = 2000): Http {
  return {
    async get(url, { timeout = 60_000, tries = 3, headers = {}, method = 'GET', body } = {}) {
      let last: Error = new Error('no attempt');
      for (let i = 1; i <= tries; i++) {
        try {
          const res = await fetchImpl(url, {
            method,
            body,
            headers: { 'User-Agent': UA, ...headers },
            signal: AbortSignal.timeout(timeout),
            redirect: 'follow',
          });
          if (res.ok) return res;
          const text = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160);
          last = new HttpError(res.status, url, text, retryAfterMs(res.headers.get('retry-after')));
          // Client errors will not fix themselves; 429 might, after a pause.
          if (res.status >= 400 && res.status < 500 && res.status !== 429) break;
        } catch (e) {
          const err = e as Error & { cause?: { code?: string; message?: string } };
          // Node reports only "fetch failed"; the reason (ECONNRESET, ENOTFOUND…) is in the cause.
          const why = err.name === 'TimeoutError' ? `timed out after ${timeout / 1000} s` : `${err.message}${err.cause ? `: ${err.cause.code ?? err.cause.message}` : ''}`;
          last = new NetworkError(`${why} (${redact(url)})`);
        }
        if (i < tries) await wait(i * retryDelay);
      }
      throw last;
    },
  };
}

export async function getJson<T = unknown>(http: Http, url: string, opts?: GetOptions): Promise<T> {
  const res = await http.get(url, { ...opts, headers: { Accept: 'application/json', ...opts?.headers } });
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    const message = `not JSON from ${redact(url)}: ${text.replace(/\s+/g, ' ').slice(0, 120)}`;
    // An HTML or XML page where JSON was asked for is a gateway's or server's error page, like a 5xx; any other
    // text is a change in the answer's format and stays a real failure.
    throw text.trimStart().startsWith('<') ? new NetworkError(message) : new Error(scrub(message));
  }
}

export async function getText(http: Http, url: string, opts?: GetOptions): Promise<string> {
  return (await http.get(url, opts)).text();
}

export async function getBytes(http: Http, url: string, opts?: GetOptions): Promise<Uint8Array> {
  return new Uint8Array(await (await http.get(url, opts)).arrayBuffer());
}

/** Streams a large download to a file instead of memory; returns its size in bytes. */
export async function saveTo(http: Http, url: string, path: string, opts?: GetOptions): Promise<number> {
  const res = await http.get(url, opts);
  if (!res.body) throw new NetworkError(`empty answer (${redact(url)})`);
  let bytes = 0;
  const body = Readable.fromWeb(res.body as WebReadableStream<Uint8Array>);
  body.on('data', (c: Uint8Array) => { bytes += c.length; });
  try {
    await pipeline(body, createWriteStream(path));
  } catch (e) {
    throw new NetworkError(`download cut off after ${bytes} bytes: ${(e as Error).message} (${redact(url)})`);
  }
  return bytes;
}
