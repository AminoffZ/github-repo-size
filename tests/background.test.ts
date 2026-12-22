import { afterAll, expect, mock, test } from 'bun:test';

const originalChrome = globalThis.chrome;
let onNavigation: (details: {
  url: string;
  tabId: number;
  frameId: number;
}) => void;
const sendMessage = mock(
  (_tabId: number, _message: object, reply: (value: boolean) => void) =>
    reply(true)
);

globalThis.chrome = {
  webNavigation: {
    onHistoryStateUpdated: {
      addListener: (listener: typeof onNavigation) => {
        onNavigation = listener;
      },
    },
  },
  runtime: {
    onInstalled: { addListener: () => {} },
    onMessage: { addListener: () => {} },
  },
  tabs: { sendMessage, onUpdated: { addListener: () => {} } },
} as unknown as typeof chrome;

afterAll(() => {
  globalThis.chrome = originalChrome;
  mock.restore();
});

test('notifies the navigating tab on every main-frame GitHub navigation', async () => {
  await import('../src/scripts/background');
  const details = {
    url: 'https://github.com/iAmCorey/Wake',
    tabId: 42,
    frameId: 0,
  };
  onNavigation(details);
  onNavigation(details);
  expect(sendMessage).toHaveBeenCalledTimes(2);
  expect(sendMessage.mock.calls[0][0]).toBe(42);
  expect(sendMessage.mock.calls[0][1]).toEqual({ event: 'grs-update' });

  onNavigation({ ...details, url: 'http://github.com/' });
  onNavigation({ ...details, frameId: 1 });
  onNavigation({ ...details, url: 'https://example.com/' });
  expect(sendMessage).toHaveBeenCalledTimes(2);
});

test('handles missing receivers quietly and reports actual errors as text', () => {
  const originalError = console.error;
  const originalDebug = console.debug;
  const errors = mock(() => {});
  console.error = errors;
  console.debug = mock(() => {});
  const details = {
    url: 'https://github.com/iAmCorey/Wake',
    tabId: 42,
    frameId: 0,
  };
  try {
    for (const message of [
      'Could not establish connection. Receiving end does not exist.',
      'No tab with id: 42.',
    ]) {
      chrome.runtime.lastError = { message };
      onNavigation(details);
    }
    expect(errors).not.toHaveBeenCalled();

    chrome.runtime.lastError = { message: 'Unexpected messaging failure' };
    onNavigation(details);
    expect(errors).toHaveBeenCalledWith(
      'GRS: Could not notify tab 42: Unexpected messaging failure'
    );

    delete chrome.runtime.lastError;
    sendMessage.mockImplementationOnce((_tabId, _message, reply) =>
      reply(false)
    );
    onNavigation(details);
    expect(errors).toHaveBeenCalledWith(
      'GRS: Content script in tab 42 did not acknowledge the update.'
    );
  } finally {
    delete chrome.runtime.lastError;
    console.error = originalError;
    console.debug = originalDebug;
  }
});
