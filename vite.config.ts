import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  build: {
    // Phones that no longer get updates.
    target: ['chrome87', 'safari14', 'ios14', 'firefox91', 'edge88'],
    modulePreload: false,
    // The Content-Security-Policy allows only files from this site, not data: URLs.
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
  },
  plugins: [
    {
      name: 'short-shaders',
      apply: 'build',
      enforce: 'pre',
      // The build leaves text as it is, and to it the shaders are text. Their comments and indents are for us, not for the visitor.
      transform: (code, id) => (id.endsWith('/sky/shaders.ts')
        ? { code: code.replace(/\/\*[^]*?\*\/|(?<=^|\s)\/\/.*$/gm, '').replace(/\n\s+/g, '\n'), map: null } : undefined),
    },
    {
      name: 'borders-come-later',
      apply: 'build',
      enforce: 'pre',
      // The position library is one file, and a file goes whole into one part of the build. A second copy of it, of which
      // only the constellations' borders are used, lets those come with the cards.
      async resolveId(source, importer) {
        if (source !== 'astronomy-engine' || !importer?.endsWith('/engine/constellation.ts')) return undefined;
        const found = await this.resolve(source, importer, { skipSelf: true });
        return found && `${found.id}?borders`;
      },
    },
    {
      name: 'fetch-fonts-early',
      // Without this the browser finds the font of the first screen only after the styles.
      transformIndexHtml: {
        order: 'post',
        handler: (_, { bundle }) =>
          Object.keys(bundle ?? {})
            .filter((file) => /inter-latin-wght-normal-.*\.woff2$/.test(file))
            .map((file) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: true, href: `/${file}` }, injectTo: 'head' as const })),
      },
    },
    {
      name: 'no-csp-in-dev',
      apply: 'serve',
      // The dev server needs inline styles and a socket. `vite preview` serves the real build.
      transformIndexHtml: (html) => html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ''),
    },
  ],
});
