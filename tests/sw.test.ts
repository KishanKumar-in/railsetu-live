import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const ORIGIN = "http://localhost:3000";
const PUBLIC_DIR = join(import.meta.dirname, "..", "public");
const SW_SOURCE = readFileSync(join(PUBLIC_DIR, "sw.js"), "utf8");

type CacheStore = Map<string, Response>;

function keyFor(input: RequestInfo | URL): string {
  const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  return new URL(raw, ORIGIN).href;
}

function makeResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/html" } });
}

// Node's Request rejects relative URLs and mode "navigate"; the worker only uses url/method/mode.
function req(input: string, init: { method?: string; mode?: string } = {}): Request {
  return {
    url: new URL(input, ORIGIN).href,
    method: init.method ?? "GET",
    mode: init.mode ?? "cors",
  } as unknown as Request;
}

function createSandbox(options: {
  initialCaches?: Record<string, Record<string, string>>;
  fetchImpl?: (input: RequestInfo | URL) => Promise<Response>;
} = {}) {
  const stores = new Map<string, CacheStore>();
  for (const [name, entries] of Object.entries(options.initialCaches ?? {})) {
    const store: CacheStore = new Map();
    for (const [url, body] of Object.entries(entries)) store.set(keyFor(url), makeResponse(body));
    stores.set(name, store);
  }

  const fetchCalls: string[] = [];
  const defaultFetch = async (input: RequestInfo | URL): Promise<Response> => {
    const key = keyFor(input);
    fetchCalls.push(key);
    const path = new URL(key).pathname;
    if (path === "/" || path === "/demo") {
      return makeResponse(
        '<html><head><link rel="stylesheet" href="/_next/static/css/app.css"></head><body><script src="/_next/static/chunks/main.js"></script></body></html>',
      );
    }
    if (path.startsWith("/_next/static/")) return new Response("asset", { status: 200 });
    return makeResponse("network");
  };

  const caches = {
    async open(name: string) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return {
        async add(input: RequestInfo | URL) {
          const response = await (options.fetchImpl ?? defaultFetch)(input);
          if (!response.ok) throw new Error(`bad status ${response.status}`);
          store.set(keyFor(input), response);
        },
        async match(input: RequestInfo | URL) {
          const hit = store.get(keyFor(input));
          return hit ? hit.clone() : undefined;
        },
        async put(input: RequestInfo | URL, response: Response) {
          store.set(keyFor(input), response);
        },
      };
    },
    async keys() {
      return [...stores.keys()];
    },
    async delete(name: string) {
      return stores.delete(name);
    },
  };

  const listeners = new Map<string, (event: unknown) => void>();
  const claims: number[] = [];
  const self = {
    location: { origin: ORIGIN },
    addEventListener(type: string, handler: (event: unknown) => void) {
      listeners.set(type, handler);
    },
    skipWaiting: async () => undefined,
    clients: {
      claim: async () => {
        claims.push(Date.now());
      },
    },
  };

  const context = vm.createContext({
    self,
    caches,
    fetch: options.fetchImpl ?? defaultFetch,
    URL,
    Request: function Request(input: string, init?: { method?: string; mode?: string }) {
      return req(input, init);
    },
    Response,
    Set,
    Promise,
  });
  vm.runInContext(SW_SOURCE, context);

  function dispatch(type: string, event: Record<string, unknown>) {
    const handler = listeners.get(type);
    assert.ok(handler, `service worker registers a ${type} listener`);
    handler(event);
  }

  return { stores, fetchCalls, claims, dispatch };
}

function installEvent() {
  let wait: Promise<unknown> = Promise.resolve();
  return {
    event: {
      waitUntil(promise: Promise<unknown>) {
        wait = promise;
      },
    },
    done: () => wait,
  };
}

function fetchEvent(request: Request) {
  let responded: Promise<Response> | undefined;
  const waits: Promise<unknown>[] = [];
  return {
    event: {
      request,
      respondWith(promise: Promise<Response>) {
        responded = promise;
      },
      waitUntil(promise: Promise<unknown>) {
        waits.push(promise);
      },
    },
    response: () => responded,
    done: async () => {
      await Promise.allSettled(waits);
    },
  };
}

test("service worker install precaches the shell and the hashed Next assets from both pages", async () => {
  const sw = createSandbox();
  const install = installEvent();
  sw.dispatch("install", install.event);
  await install.done();

  const store = sw.stores.get("railsetu-shell-v3");
  assert.ok(store, "opens the versioned cache");
  for (const path of [
    "/",
    "/demo",
    "/manifest.webmanifest",
    "/favicon.svg",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
    "/icons/icon-maskable-192.png",
    "/icons/icon-maskable-512.png",
    "/icons/apple-touch-icon.png",
    "/_next/static/css/app.css",
    "/_next/static/chunks/main.js",
  ]) {
    assert.ok(store.has(keyFor(path)), `precached ${path}`);
  }
});

test("service worker activate deletes only older railsetu caches and claims clients", async () => {
  const sw = createSandbox({
    initialCaches: {
      "railsetu-shell-v1": { "/": "old" },
      "railsetu-shell-v2": { "/": "older" },
      "railsetu-shell-v3": { "/": "current" },
      "other-app-cache": { "/x": "keep" },
    },
  });
  const activate = installEvent();
  sw.dispatch("activate", {
    waitUntil(promise: Promise<unknown>) {
      activate.event.waitUntil(promise);
    },
  });
  await activate.done();
  assert.deepEqual([...sw.stores.keys()].sort(), ["other-app-cache", "railsetu-shell-v3"]);
  assert.equal(sw.claims.length, 1, "claims open clients after cleanup");
});

test("offline navigation serves the cached shell, and an uncached route falls back to cached /", async () => {
  const offline = createSandbox({
    initialCaches: { "railsetu-shell-v3": { "/": "shell-home", "/demo": "shell-demo" } },
    fetchImpl: async () => {
      throw new Error("offline");
    },
  });

  const home = fetchEvent(req("/", { mode: "navigate" }));
  offline.dispatch("fetch", home.event);
  const homeRes = await home.response()!;
  assert.equal(await homeRes.text(), "shell-home");

  const demo = fetchEvent(req("/demo", { mode: "navigate" }));
  offline.dispatch("fetch", demo.event);
  assert.equal(await (await demo.response()!).text(), "shell-demo");

  const unknown = fetchEvent(req("/something-else", { mode: "navigate" }));
  offline.dispatch("fetch", unknown.event);
  assert.equal(await (await unknown.response()!).text(), "shell-home");
});

test("offline navigation without any cached shell returns a plain 503 fallback", async () => {
  const offline = createSandbox({ fetchImpl: async () => Promise.reject(new Error("offline")) });
  const nav = fetchEvent(req("/", { mode: "navigate" }));
  offline.dispatch("fetch", nav.event);
  const response = await nav.response()!;
  assert.equal(response.status, 503);
  assert.match(await response.text(), /offline/i);
});

test("online navigation refreshes the cached shell in the background", async () => {
  const sw = createSandbox({
    initialCaches: { "railsetu-shell-v3": { "/": "stale-shell" } },
    fetchImpl: async () => makeResponse("fresh-shell"),
  });
  const nav = fetchEvent(req("/", { mode: "navigate" }));
  sw.dispatch("fetch", nav.event);
  assert.equal(await (await nav.response()!).text(), "stale-shell");
  await nav.done();
  const store = sw.stores.get("railsetu-shell-v3")!;
  assert.equal(await store.get(keyFor("/"))!.text(), "fresh-shell");
});

test("static assets are cache-first and only fetched on a miss", async () => {
  let calls = 0;
  const network = createSandbox({
    initialCaches: { "railsetu-shell-v3": { "/_next/static/css/app.css": "cached-css" } },
    fetchImpl: async () => {
      calls += 1;
      return new Response("fresh-asset", { status: 200 });
    },
  });

  const hit = fetchEvent(req("/_next/static/css/app.css"));
  network.dispatch("fetch", hit.event);
  assert.equal(await (await hit.response()!).text(), "cached-css");
  assert.equal(calls, 0, "does not touch the network on a cache hit");

  const miss = fetchEvent(req("/icons/icon-512.png"));
  network.dispatch("fetch", miss.event);
  const res = await miss.response()!;
  assert.equal(await res.text(), "fresh-asset");
  assert.equal(calls, 1);
});

test("service worker ignores non-GET and cross-origin requests", () => {
  const sw = createSandbox();
  const post = fetchEvent(req("/api", { method: "POST" }));
  sw.dispatch("fetch", post.event);
  assert.equal(post.response(), undefined);

  const cross = fetchEvent(req("https://example.com/data"));
  sw.dispatch("fetch", cross.event);
  assert.equal(cross.response(), undefined);
});

test("manifest and PWA icons exist with the declared PNG dimensions", () => {
  const manifest = JSON.parse(readFileSync(join(PUBLIC_DIR, "manifest.webmanifest"), "utf8")) as {
    name: string;
    display: string;
    start_url: string;
    icons: { src: string; sizes: string; purpose?: string }[];
  };
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  assert.ok(manifest.icons.length >= 4);

  for (const icon of manifest.icons) {
    const file = join(PUBLIC_DIR, icon.src);
    assert.ok(existsSync(file), `${icon.src} exists`);
    const png = readFileSync(file);
    assert.equal(png.subarray(1, 4).toString("ascii"), "PNG", `${icon.src} is a PNG`);
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    assert.equal(`${width}x${height}`, icon.sizes, `${icon.src} matches declared size`);
  }
  assert.ok(existsSync(join(PUBLIC_DIR, "icons/apple-touch-icon.png")));
  assert.ok(statSync(join(PUBLIC_DIR, "icons/apple-touch-icon.png")).size > 0);
});
