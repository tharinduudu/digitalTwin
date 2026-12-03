export function dailySnapshotURL(baseURI) {
  const base = new URL('.', baseURI).href.replace(/(?:releases\/)?(?:[a-f0-9]{12}|preview)\/$/, '');
  return new URL('data/network-snapshot.json', base).href;
}

export async function loadNetworkSnapshot(baseURI, fetcher = fetch) {
  try {
    const response = await fetcher(dailySnapshotURL(baseURI), { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Daily network export: ${response.status}`);
    return await response.json();
  } catch {
    // GitHub/local previews and a temporarily unavailable export retain a dated
    // bundled snapshot. Its capture timestamp remains visible on the map.
    const response = await fetcher(new URL('./assets/network-snapshot.json', baseURI));
    if (!response.ok) throw new Error('Network information unavailable');
    return response.json();
  }
}
