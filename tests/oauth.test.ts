import { expect, mock, test } from 'bun:test';
import { setupGithubOAuth } from '../src/scripts/internal/oauth';

test('restores upstream OAuth without accepting arbitrary message URLs or callback origins', async () => {
  const originalChrome = globalThis.chrome;
  const created = mock(async (options: { url: string }) => {
    void options;
    return {};
  });
  const saved = mock(async (values: object) => {
    void values;
  });
  const localSaved = mock(async (values: object) => {
    void values;
  });
  type MessageListener = (
    ...args: Parameters<
      Parameters<typeof chrome.runtime.onMessage.addListener>[0]
    >
  ) => boolean | void;
  let onMessage!: MessageListener;
  let onUpdated!: Parameters<typeof chrome.tabs.onUpdated.addListener>[0];
  const popup = 'chrome-extension://extension-id/index.html';
  const sender = { id: 'extension-id', url: popup };
  const callback = 'https://aminoffz.github.io/github-repo-size/auth/';
  try {
    globalThis.chrome = {
      runtime: {
        id: 'extension-id',
        getURL: () => popup,
        onMessage: {
          addListener: (listener: typeof onMessage) => {
            onMessage = listener;
          },
        },
      },
      tabs: {
        create: created,
        onUpdated: {
          addListener: (listener: typeof onUpdated) => {
            onUpdated = listener;
          },
        },
      },
      storage: { sync: { set: saved }, local: { set: localSaved } },
    } as unknown as typeof chrome;
    setupGithubOAuth();
    const reply = mock((value: boolean) => {
      void value;
    });
    onMessage(
      { action: 'grs-authenticate', data: 'https://example.com/' },
      { ...sender, url: 'https://github.com/owner/repo' },
      reply
    );
    expect(created).not.toHaveBeenCalled();
    expect(reply).toHaveBeenCalledWith(false);

    expect(
      onMessage(
        { action: 'grs-authenticate', data: 'https://example.com/' },
        sender,
        reply
      )
    ).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(created).toHaveBeenCalledTimes(1);
    expect(created.mock.calls[0][0].url).toStartWith(
      'https://pyamttwvpgnenxtwmire.supabase.co/auth/v1/authorize?'
    );
    expect(reply).toHaveBeenLastCalledWith(true);

    const update = (address: string) =>
      onUpdated(1, { url: address }, {} as chrome.tabs.Tab);
    update('https://example.com/github-repo-size/auth/#provider_token=test');
    update('https://aminoffz.github.io/other/#provider_token=test');
    update(callback + '#access_token=not-a-github-token');
    expect(saved).not.toHaveBeenCalled();
    update(callback + '#access_token=unused&provider_token=test%2Btoken%3D');
    expect(saved).toHaveBeenCalledWith({
      'repo-size-oauth-token': 'test+token=',
    });
    expect(localSaved).not.toHaveBeenCalled();

    delete (chrome.storage as Partial<typeof chrome.storage>).sync;
    onUpdated(1, {}, {
      url: callback + '#provider_token=local-test',
    } as chrome.tabs.Tab);
    expect(localSaved).toHaveBeenCalledWith({
      'repo-size-oauth-token': 'local-test',
    });
  } finally {
    globalThis.chrome = originalChrome;
  }
});
