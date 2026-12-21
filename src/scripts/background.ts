import { storage } from '../shared';

/**
 * Listen for navigation events and send a message to the content script
 * to update the DOM. This is needed because GitHub uses pushState to
 * navigate between pages. This means that the content script is not
 * reloaded when the user navigates to a new page. Notify the content
 * script in the navigating tab, including tabs that are not active.
 * @see https://developer.chrome.com/docs/extensions/reference/webNavigation/#event-order
 */
function setupNavigationHandler() {
  chrome.webNavigation.onHistoryStateUpdated.addListener(function (details) {
    const url = new URL(details.url);
    if (url.hostname !== 'github.com' || details.frameId !== 0) {
      return;
    }
    notifyContentScript(details.tabId);
  });
}

/**
 * Notify an existing content script. Older tabs may have no receiver
 * after an extension reload; their next page load initializes itself.
 *
 * @param tabId - The ID of the tab to send the message to
 * @see https://developer.chrome.com/docs/extensions/mv3/messaging/#sending-messages
 */
function notifyContentScript(tabId: number) {
  chrome.tabs.sendMessage(tabId, { event: 'grs-update' }, function (response) {
    const error = chrome.runtime.lastError;
    if (error) {
      const message = error.message ?? 'Unknown messaging error';
      if (
        message.includes('Receiving end does not exist') ||
        message.includes('No tab with id')
      ) {
        console.debug('GRS: Tab has no content script or was closed.', message);
        return;
      }
      console.error(`GRS: Could not notify tab ${tabId}: ${message}`);
      return;
    }
    if (!response) {
      console.error(
        `GRS: Content script in tab ${tabId} did not acknowledge the update.`
      );
    }
  });
}

/* Check if the extension has been installed before. If not, open the
 * extension's page in a new tab. This is to show the user how to use
 * the extension. The page is only opened once. The extension is considered
 * installed if the 'grs-installed' key is set to true in the storage.
 * This key is set to true when the page is opened.
 */
storage.get('grs-installed', (result) => {
  if (!(result && result['grs-installed'] === true)) {
    chrome.tabs.create({
      url: 'https://aminoffz.github.io/github-repo-size',
    });
    storage.set({
      'grs-installed': true,
    });
  }
});

/* Listen for updates to the tabs. If the URL is the authentication page,
 * extract the token from the URL and store it in the storage.
 */
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (
    tab.url &&
    tab.url.startsWith(
      'https://aminoffz.github.io/github-repo-size/auth/#access_token='
    )
  ) {
    // Extract the token from the URL.
    const url: URL = new URL(tab.url);
    const providerTokenParam: string | undefined = url.hash
      .split('&')
      .find((param) => param.startsWith('provider_token='));
    const providerToken: string | undefined = providerTokenParam?.split('=')[1];

    if (providerToken) {
      storage.set({
        'repo-size-oauth-token': providerToken,
      });
    }
  }
});

/* Listen for messages from the popup. If the message is 'authenticate', open the
 * authentication page in a new tab using the URL from the message payload.
 */
chrome.runtime.onMessage.addListener((request) => {
  if (request.action === 'grs-authenticate') {
    chrome.tabs.create({
      url: request.data,
    });
  }
});

setupNavigationHandler();
