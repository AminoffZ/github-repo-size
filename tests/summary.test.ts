import { expect, test } from 'bun:test';
import { summarizeTree } from '../src/scripts/internal/get-size';
import type { GitHubTree } from '../src/scripts/internal/types';

test('aggregates nested paths once and preserves incomplete tree status', () => {
  const result = summarizeTree({
    truncated: true,
    tree: [
      { path: 'src/ui/icon', size: 1024 },
      { path: 'src/ui', type: 'tree' },
      { path: 'src/index', size: 1 },
      { path: 'src2/index', size: 2 },
      { path: 'empty', size: 0 },
    ],
  } as GitHubTree);
  expect(result.total).toBe(1027);
  expect(result.truncated).toBe(true);
  const sizes = new Map(result.entries);
  expect(sizes.get('src')).toBe(1025);
  expect(sizes.get('src/ui')).toBe(1024);
  expect(sizes.get('empty')).toBe(0);
});
