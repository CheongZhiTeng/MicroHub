// Paged feeds return one extra row as a lookahead. Search only within the
// caller's authorized feed, stopping as soon as an exact object is found.
export async function findFeedItem<T extends { id: string }>(
  id: string,
  load: (page: number) => Promise<T[]>,
  signal: AbortSignal,
) {
  for (let page = 0; !signal.aborted; page++) {
    const rows = await load(page);
    const found = rows.find((item) => item.id === id);
    if (found || rows.length <= 20) return found ?? null;
  }
  return null;
}

export async function matchingFeedPage<T>(
  page: number,
  load: (page: number) => Promise<T[]>,
  matches: (item: T) => boolean,
  signal: AbortSignal,
) {
  const offset = page * 20;
  const output: T[] = [];
  let skipped = 0;
  for (let source = 0; !signal.aborted; source++) {
    const rows = await load(source);
    for (const row of rows.slice(0, 20)) {
      if (!matches(row)) continue;
      if (skipped < offset) skipped++;
      else output.push(row);
      if (output.length === 21) return output;
    }
    if (rows.length <= 20) break;
  }
  return output;
}
