import { expect, mock, test } from 'bun:test';

mock.module('../src/shared', () => ({ getToken: async () => undefined }));
const { getRepoInfo } = await import('../src/scripts/internal/api');

test('encodes complete refs and never falls back to the default branch on an error', async () => {
  const originalFetch = globalThis.fetch;
  const requests: string[] = [];
  let status = 200;
  globalThis.fetch = (async (input: string | URL | Request) => {
    requests.push(String(input));
    return Response.json(
      status === 200
        ? { tree: [], truncated: false }
        : { message: 'Not Found' },
      { status }
    );
  }) as typeof fetch;
  try {
    expect((await getRepoInfo('owner/repo', 'feature/demo'))?.tree).toEqual([]);
    expect(requests[0]).toBe(
      'https://api.github.com/repos/owner/repo/git/trees/feature%2Fdemo?recursive=1'
    );
    status = 404;
    expect(await getRepoInfo('owner/repo', 'feature/missing')).toBeUndefined();
    expect(requests).toHaveLength(2);
    expect(requests[1]).toContain('/trees/feature%2Fmissing?');
    status = 200;
    await getRepoInfo('owner/repo');
    expect(requests[2]).toContain('/trees/HEAD?');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
