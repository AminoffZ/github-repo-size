import { afterAll, expect, mock, test } from 'bun:test';

const originalChrome = globalThis.chrome;
const originalSetTimeout = globalThis.setTimeout;
const originalDocument = globalThis.document;
const originalObserver = globalThis.MutationObserver;
const originalWindow = globalThis.window;
let onMutation: () => void;
let currentTable: { querySelector: () => object } | null = null;
let currentRef: string | undefined = 'main';
const timers: Array<() => void> = [];
const updateDOM = mock(async (): Promise<boolean | undefined> => true);
let onMessage: (
  request: { event: string },
  sender: object,
  reply: (value: boolean) => void
) => void;

mock.module('../src/scripts/internal', () => ({
  updateDOM,
  getTable: () => currentTable,
  getPageRef: () => currentRef,
}));
globalThis.window = {
  location: { pathname: '/owner/repo' },
} as unknown as Window & typeof globalThis;
globalThis.document = { documentElement: {} } as unknown as Document;
globalThis.MutationObserver = class {
  constructor(callback: () => void) {
    onMutation = callback;
  }
  observe() {}
} as unknown as typeof MutationObserver;
globalThis.chrome = {
  runtime: {
    onMessage: {
      addListener: (listener: typeof onMessage) => {
        onMessage = listener;
      },
    },
  },
} as unknown as typeof chrome;
globalThis.setTimeout = ((callback: () => void) => {
  timers.push(callback);
  return timers.length;
}) as unknown as typeof setTimeout;

async function tick() {
  timers.shift()?.();
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
}

afterAll(() => {
  globalThis.chrome = originalChrome;
  globalThis.setTimeout = originalSetTimeout;
  globalThis.document = originalDocument;
  globalThis.MutationObserver = originalObserver;
  globalThis.window = originalWindow;
  mock.restore();
});

test('updates on direct load, retries missing DOM, and serializes navigation', async () => {
  await import('../src/scripts/content');
  await tick();
  expect(updateDOM).toHaveBeenCalledTimes(1);
  expect(timers).toHaveLength(0);

  updateDOM.mockResolvedValueOnce(undefined);
  const reply = mock(() => {});
  onMessage({ event: 'grs-update' }, {}, reply);
  await tick();
  expect(reply).toHaveBeenCalledWith(true);
  expect(updateDOM).toHaveBeenCalledTimes(2);
  await tick();
  expect(updateDOM).toHaveBeenCalledTimes(3);
  expect(timers).toHaveLength(0);

  let finish!: (value: boolean) => void;
  updateDOM.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  onMessage({ event: 'grs-update' }, {}, reply);
  await tick();
  onMessage({ event: 'grs-update' }, {}, reply);
  expect(timers).toHaveLength(0);
  finish(true);
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
  await tick();
  expect(updateDOM).toHaveBeenCalledTimes(5);
  expect(timers).toHaveLength(0);

  updateDOM.mockResolvedValueOnce(false);
  onMessage({ event: 'grs-update' }, {}, reply);
  await tick();
  expect(timers).toHaveLength(0);

  updateDOM.mockResolvedValue(undefined);
  onMessage({ event: 'grs-update' }, {}, reply);
  for (let i = 0; i < 5; i += 1) await tick();
  expect(updateDOM).toHaveBeenCalledTimes(11);
  expect(timers).toHaveLength(0);

  // A file list appearing after all five attempts must still be processed.
  updateDOM.mockResolvedValue(true);
  const anchor = {};
  currentTable = { querySelector: () => anchor };
  onMutation();
  await tick();
  expect(updateDOM).toHaveBeenCalledTimes(12);
  onMutation();
  expect(timers).toHaveLength(0);

  // Hydration replacing a table starts a new update, unlike our own cells.
  const nextAnchor = {};
  currentTable = { querySelector: () => nextAnchor };
  onMutation();
  await tick();
  expect(updateDOM).toHaveBeenCalledTimes(13);

  updateDOM.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  onMessage({ event: 'grs-update' }, {}, reply);
  await tick();
  expect(timers).toHaveLength(1);
  await tick();
  expect(updateDOM).toHaveBeenCalledTimes(15);
  expect(timers).toHaveLength(0);

  currentRef = 'feature/demo';
  onMutation();
  await tick();
  expect(updateDOM).toHaveBeenCalledTimes(16);
  onMutation();
  expect(timers).toHaveLength(0);
});
