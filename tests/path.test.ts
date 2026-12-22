import { expect, test } from 'bun:test';
import {
  getPageRef,
  getPathObject,
} from '../src/scripts/internal/get-path-object';

function pageData(ref: string, path: string, route = 'codeViewTreeRoute') {
  return {
    querySelectorAll: () => [
      {
        textContent: JSON.stringify({
          payload: { [route]: { path, refInfo: { name: ref } } },
        }),
      },
    ],
  } as unknown as ParentNode;
}

test('uses GitHub resolved refs to distinguish branches from directory paths', () => {
  expect(
    getPageRef('/owner/repo/tree/feature/demo', pageData('feature/demo', '/'))
  ).toBe('feature/demo');
  const pathname = '/owner/repo/tree/feature/demo/src';
  const ref = getPageRef(pathname, pageData('feature/demo', 'src'));
  expect(ref).toBe('feature/demo');
  expect(getPathObject(pathname, ref)).toEqual({
    owner: 'owner',
    repo: 'repo',
    type: 'tree',
    branch: 'feature/demo',
    path: 'src',
  });
  expect(
    getPathObject('/owner/repo/blob/feature/demo/src/index.ts', ref).path
  ).toBe('src/index.ts');
  expect(getPageRef(pathname, pageData('feature', 'demo/src'))).toBe('feature');
});

test('rejects stale metadata and refs that do not match the current route', () => {
  expect(
    getPageRef('/owner/repo/tree/feature/demo/src', pageData('main', 'src'))
  ).toBeUndefined();
  expect(
    getPageRef('/owner/repo/tree/feature/demo/src', pageData('feature', 'src'))
  ).toBeUndefined();
  expect(
    getPathObject('/owner/repo/tree/main/src', 'feature/demo').branch
  ).toBeUndefined();
});

test('handles encoded refs, Unicode names and literal percent sequences without double decoding', () => {
  expect(
    getPathObject(
      '/owner/repo/tree/feature%2Fdemo/src/%E4%B8%AD%E6%96%87.txt',
      'feature/demo'
    ).path
  ).toBe('src/中文.txt');
  expect(
    getPathObject('/owner/repo/blob/main/percent%2520.txt', 'main').path
  ).toBe('percent%20.txt');
  expect(
    getPageRef('/owner/repo', pageData('feature/demo', '', 'codeViewRepoRoute'))
  ).toBe('feature/demo');
});

test('waits for embedded ref data rather than guessing a branch', () => {
  const missing = { querySelectorAll: () => [] } as unknown as ParentNode;
  const malformed = {
    querySelectorAll: () => [{ textContent: '{' }],
  } as unknown as ParentNode;
  expect(
    getPageRef('/owner/repo/tree/feature/demo/src', missing)
  ).toBeUndefined();
  expect(
    getPageRef('/owner/repo/tree/feature/demo/src', malformed)
  ).toBeUndefined();
});
