// Lossless transport only: decompression restores the original GLB byte for byte.
// Some web servers apply Content-Encoding to .gz files, others return raw gzip.
// Accept either response without requiring special hosting configuration.
export async function binaryResponseBytes(response) {
  if (!response.ok) throw new Error(`CAD request failed: ${response.status}`);
  let bytes = await response.arrayBuffer();
  const signature = new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength));
  if (signature[0] === 0x1f && signature[1] === 0x8b) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes = await new Response(stream).arrayBuffer();
  }
  return bytes;
}

export async function cadResponseBytes(response) {
  const bytes = await binaryResponseBytes(response);
  if (new DataView(bytes).getUint32(0, true) !== 0x46546c67) throw new Error('Invalid GLB response');
  return bytes;
}

export async function fetchCadBytes(url) {
  if (typeof DecompressionStream === 'function') {
    const compressed = new URL(url);
    compressed.pathname += '.gz';
    try { return await cadResponseBytes(await fetch(compressed)); }
    catch { /* Older releases or hosts may not provide the compressed copy. */ }
  }
  return cadResponseBytes(await fetch(url));
}
