import { OAUTH_TOKEN_KEY } from '../../shared/storage-keys';

const AUTH_URL =
  'https://pyamttwvpgnenxtwmire.supabase.co/auth/v1/authorize?provider=github&redirect_to=https%3A%2F%2Faminoffz.github.io%2Fgithub-repo-size%2Fauth';
const CALLBACK_ORIGIN = 'https://aminoffz.github.io';
const CALLBACK_PATH = '/github-repo-size/auth/';

export function setupGithubOAuth() {
  chrome.runtime.onMessage.addListener((request, sender, reply) => {
    if (request?.action !== 'grs-authenticate') return;
    if (
      sender.id !== chrome.runtime.id ||
      sender.url !== chrome.runtime.getURL('index.html')
    ) {
      reply(false);
      return;
    }

    // Use the upstream endpoint, not an arbitrary URL from a message.
    void (async () => {
      try {
        await chrome.tabs.create({ url: AUTH_URL });
        reply(true);
      } catch {
        console.error('GRS: Could not open GitHub authentication.');
        reply(false);
      }
    })();
    return true;
  });

  chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
    const address = changeInfo.url ?? tab.url;
    if (!address) return;
    let url: URL;
    try {
      url = new URL(address);
    } catch {
      return;
    }
    if (url.origin !== CALLBACK_ORIGIN || url.pathname !== CALLBACK_PATH)
      return;
    const token = new URLSearchParams(url.hash.slice(1)).get('provider_token');
    if (!token) return;

    const storage = chrome.storage.sync ?? chrome.storage.local;
    void storage.set({ [OAUTH_TOKEN_KEY]: token }).catch(() => {
      console.error('GRS: Could not save GitHub authentication.');
    });
  });
}
