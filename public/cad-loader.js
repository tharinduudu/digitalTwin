import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { fetchCadBytes } from './cad-bytes.js';

export async function loadCad(url) {
  const source = new URL(url, document.baseURI);
  const bytes = await fetchCadBytes(source);
  return new GLTFLoader().parseAsync(bytes, new URL('.', source).href);
}
