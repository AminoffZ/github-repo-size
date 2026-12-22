import { getPageRef, getTable, updateDOM } from './internal';

let generation = 0;
let running = false;

// Serialize updates so slow API requests cannot start overlapping retries.
async function main() {
  generation += 1;
  if (running) {
    return;
  }
  running = true;
  try {
    let currentGeneration: number;
    do {
      currentGeneration = generation;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        if (currentGeneration !== generation) {
          break;
        }
        let result: boolean | undefined;
        try {
          result = await updateDOM();
        } catch (error) {
          if (attempt === 4) {
            console.error(
              'GRS: Could not update repository sizes after retries.',
              error
            );
            break;
          }
          continue;
        }
        if (result !== undefined) {
          break;
        }
        if (attempt === 4) {
          console.debug(
            'GRS: No file list ready on this page; stopping retries.'
          );
        }
      }
    } while (currentGeneration !== generation);
  } catch (error) {
    console.error('GRS: Could not update repository sizes.', error);
  } finally {
    running = false;
  }
}

/**
 * Listen for messages from the background script. If the message is
 * 'grs-update', update the DOM. We add a delay to increase that the
 * likelyhood that the DOM has been changed before we try to update it.
 * Resets the attempts counter. Send  a response to the background script.
 *
 * @param request - The message from the background script
 * @param sender - The sender of the message
 * @param sendResponse - The function to call when we are done
 */
chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
  if (request.event === 'grs-update') {
    sendResponse(true);
    void main();
  }
});

// Background tabs can hydrate their file list after the initial retry window.
let observedTable = getTable();
let observedAnchor = observedTable?.querySelector('a.Link--primary');
let observedRef = getPageRef(window.location.pathname);
const observer = new MutationObserver(() => {
  const table = getTable();
  const anchor = table?.querySelector('a.Link--primary');
  const ref = getPageRef(window.location.pathname);
  if (
    table === observedTable &&
    anchor === observedAnchor &&
    ref === observedRef
  ) {
    return;
  }
  observedTable = table;
  observedAnchor = anchor;
  observedRef = ref;
  if (table && anchor) {
    void main();
  }
});
observer.observe(document.documentElement, { childList: true, subtree: true });

void main();
