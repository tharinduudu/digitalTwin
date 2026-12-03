// Keep page navigation on the stable entry points. Models and scripts still
// resolve against the versioned document base, so an open scene stays coherent.
export function stablePageURL(href, baseURI) {
  const base = new URL('.', baseURI);
  const root = new URL(base.href.replace(/(?:releases\/)?(?:[a-f0-9]{12}|preview)\/$/, ''));
  const destination = new URL(href, base);
  if (destination.origin !== base.origin) return null;
  const name = destination.pathname.slice(base.pathname.length);
  if (!/^(?:index|network|detector|investigate|learn|scintillation|assembly|assembly-classic|probe)\.html$/.test(name)) return null;
  return new URL(name + destination.search + destination.hash, root).href;
}

if (typeof document !== 'undefined') {
  for (const link of document.querySelectorAll('a[href]')) {
    const destination = stablePageURL(link.getAttribute('href'), document.baseURI);
    if (destination) link.href = destination;
  }
}
