/**
 * Listen for navigation events and send a message to the content script
 * to update the DOM. This is needed because GitHub uses pushState to
 * navigate between pages. This means that the content script is not
 * reloaded when the user navigates to a new page. Notify the content
 * script in the navigating tab, including tabs that are not active.
 * @see https://developer.chrome.com/docs/extensions/reference/webNavigation/#event-order
 */
function setupNavigationHandler() {
  chrome.webNavigation.onHistoryStateUpdated.addListener(
    function (details) {
      const url = new URL(details.url);
      if (url.origin !== 'https://github.com' || details.frameId !== 0) {
        return;
      }
      notifyContentScript(details.tabId);
    },
    { url: [{ schemes: ['https'], hostEquals: 'github.com' }] }
  );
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

setupNavigationHandler();
import { setupGithubOAuth } from './internal/oauth';

setupGithubOAuth();
