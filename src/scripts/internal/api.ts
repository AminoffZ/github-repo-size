import { getToken } from '../../shared';
import type { GitHubTree } from './types';

/** Fetch only the requested ref; a missing ref must never select another branch. */
export async function getRepoInfo(
  repo: string,
  branch: string = 'HEAD'
): Promise<GitHubTree | undefined> {
  const token = await getToken();
  const response = await fetch(
    `https://api.github.com/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers: token ? { Authorization: `Bearer ${token}` } : {} }
  );
  if (!response.ok) return undefined;
  const data = await response.json();
  return Array.isArray(data.tree) ? (data as GitHubTree) : undefined;
}
