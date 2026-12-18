/** Accepts a bare page ID (e.g. "360467") as-is, or pulls the numeric ID out
 * of a pasted Confluence URL — Cloud's `/pages/<id>/...` path or the legacy
 * `?pageId=<id>` query param. */
export function extractConfluencePageId(rawInput: string): string {
  const trimmed = rawInput.trim();
  const pathMatch = trimmed.match(/\/pages\/(\d+)/);
  if (pathMatch) return pathMatch[1];
  const paramMatch = trimmed.match(/[?&]pageId=(\d+)/);
  if (paramMatch) return paramMatch[1];
  return trimmed;
}
