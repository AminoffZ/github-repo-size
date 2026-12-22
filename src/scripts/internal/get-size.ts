import type { GitHubTree } from './types';

// Aggregate once in the worker instead of scanning the tree for every row.
export function summarizeTree({ tree, truncated }: GitHubTree) {
  const sizes = new Map<string, number>();
  let total = 0;
  for (const { path, type, size } of tree) {
    if (type === 'tree' && !sizes.has(path)) sizes.set(path, 0);
    if (typeof size !== 'number') continue;
    total += size;
    sizes.set(path, size);
    let parent = path;
    while (parent.includes('/')) {
      parent = parent.slice(0, parent.lastIndexOf('/'));
      sizes.set(parent, (sizes.get(parent) ?? 0) + size);
    }
  }
  return { total, truncated, entries: Array.from(sizes) };
}

export type SizeSummary = ReturnType<typeof summarizeTree>;
