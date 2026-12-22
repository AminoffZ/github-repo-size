import type { PathObject } from './types';

/**
 * Get the path object from a path string
 *
 * @param path - The path string
 * @returns PathObject
 * @example
 * ```ts
 * getPathObject('/owner/repo/tree/branch/path/to/file');
 * // {
 * //   owner: 'owner',
 * //   repo: 'repo',
 * //   type: 'tree',
 * //   branch: 'branch',
 * //   path: 'path/to/file',
 * // }
 * ```
 */
export const getPathObject = (path?: string, ref?: string) => {
  path = path ?? window.location.pathname;
  const pathObject = {};
  try {
    const paths = path.split('/');
    const remainder = paths.slice(4).map(decodeURIComponent).join('/');
    const branch = ref ?? decodeURIComponent(paths.at(4) ?? '');
    const matchesRef =
      remainder === branch || remainder.startsWith(branch + '/');
    Object.assign(pathObject, {
      owner: paths.at(1),
      repo: paths.at(2),
      type: paths.at(3),
      branch: matchesRef ? branch || undefined : undefined,
      path: matchesRef ? remainder.slice(branch.length + 1) : undefined,
    });
  } catch (e) {
    console.error(e);
  }
  return pathObject as PathObject;
};

type RepositoryRoute = { path?: string; refInfo?: { name?: string } };

/** Read GitHub's resolved ref instead of guessing where a slash-containing ref ends. */
export function getPageRef(pathname: string, root: ParentNode = document) {
  for (const script of Array.from(
    root.querySelectorAll(
      'script[type="application/json"][data-target="react-app.embeddedData"]'
    )
  )) {
    try {
      const data = JSON.parse(script.textContent ?? '') as {
        payload?: {
          codeViewRepoRoute?: RepositoryRoute;
          codeViewTreeRoute?: RepositoryRoute;
          codeViewBlobRoute?: RepositoryRoute;
        };
      };
      for (const route of [
        data.payload?.codeViewRepoRoute,
        data.payload?.codeViewTreeRoute,
        data.payload?.codeViewBlobRoute,
      ]) {
        const ref = route?.refInfo?.name;
        if (typeof ref !== 'string' || !ref) continue;
        const path = getPathObject(pathname, ref);
        const routePath = route?.path === '/' ? '' : (route?.path ?? '');
        if (!path.type && !routePath) return ref;
        if (path.branch === ref && path.path === routePath) return ref;
      }
    } catch {
      // Ignore incomplete embedded data while GitHub is rendering the page.
    }
  }
  return undefined;
}
