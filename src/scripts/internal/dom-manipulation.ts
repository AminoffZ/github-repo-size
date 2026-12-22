import {
  createSizeLabel,
  createTotalSizeElement,
  formatBytes,
  getFileAnchors,
  getNavButtons,
  getPathObject,
  getPageRef,
  getRepoInfo,
  getTable,
  getTotalSizeButton,
  getTotalSizeSpan,
} from '.';
import { summarizeTree } from './get-size';

function showSize(
  span: HTMLElement,
  bytes: number | undefined,
  partial: boolean,
  exact: boolean
) {
  if (bytes === undefined) {
    span.textContent = 'N/A';
    return;
  }
  const prefix = partial ? '≥ ' : '';
  span.textContent =
    prefix + (exact ? bytes.toLocaleString() + ' B' : formatBytes(bytes));
  span.title =
    (partial ? 'Incomplete GitHub tree. At least ' : '') +
    bytes.toLocaleString() +
    ' bytes';
}

export async function updateDOM() {
  const pathname = window.location.pathname;
  const table = getTable();
  if (!table) return;
  const anchors = getFileAnchors(table);
  const header = table.tHead?.rows[0];
  if (!anchors?.length || !header) return;

  const ref = getPageRef(pathname);
  const path = getPathObject(pathname, ref);
  if (!path.owner || !path.repo) return;
  if (path.type === 'tree' && (!ref || path.branch !== ref)) return;
  const tree = await getRepoInfo(`${path.owner}/${path.repo}`, path.branch);
  const summary = tree?.tree ? summarizeTree(tree) : null;
  // GitHub may replace the table while a request is in flight.
  if (
    window.location.pathname !== pathname ||
    getPageRef(pathname) !== ref ||
    getTable() !== table ||
    Array.from(anchors).some((anchor) => !table.contains(anchor))
  )
    return;

  const previous =
    header.querySelector<HTMLButtonElement>('th.grs-size button');
  let exact = previous?.getAttribute('aria-pressed') === 'true';
  table
    .querySelectorAll('td.grs, th.grs-size')
    .forEach((cell) => cell.remove());
  getTotalSizeButton()?.remove();
  if (!summary) return false;

  const { truncated, total: totalBytes } = summary;
  const sizes = new Map(summary.entries);
  const label = createSizeLabel();
  header.insertBefore(label, header.lastElementChild);
  const up = table.querySelector<HTMLTableCellElement>('tbody td[colspan]');
  if (up) up.colSpan = header.cells.length;
  const button = label.querySelector('button')!;
  const displays: Array<() => void> = [];
  const nav = getNavButtons();
  if (nav) {
    const total = createTotalSizeElement();
    const span = getTotalSizeSpan(total)!;
    displays.push(() => showSize(span, totalBytes, truncated, exact));
    nav.appendChild(total);
  }

  // Responsive layouts can include multiple links for the same row.
  const seen = new Set<HTMLTableRowElement>();
  for (const anchor of Array.from(anchors)) {
    const row = anchor.closest('tr');
    if (!row || seen.has(row) || row.cells.length < 2) continue;
    const item = getPathObject(anchor.pathname, ref);
    if (!item.path || (item.type !== 'tree' && item.type !== 'blob')) continue;
    seen.add(row);
    const cell = row.insertCell(row.cells.length - 1);
    cell.className = 'grs';
    cell.style.cssText = 'text-align:right;white-space:nowrap';
    const size = sizes.get(item.path);
    displays.push(() =>
      showSize(cell, size, truncated && item.type === 'tree', exact)
    );
  }
  function render() {
    button.textContent = exact ? 'Bytes' : 'Size';
    button.setAttribute('aria-pressed', String(exact));
    for (const display of displays) display();
  }
  button.onclick = () => {
    exact = !exact;
    render();
  };
  render();
  return true;
}
