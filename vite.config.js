import { defineConfig } from 'vite';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const AUDIO = /\.(wav|mp3|ogg|flac|m4a)$/i;
const RAW_BASE = 'https://raw.githubusercontent.com/ribeiroLevi/codigosEbatidas/main/samples/';

// Gera o strudel.json na raiz a partir da pasta samples/, para que os mesmos
// sons funcionem no strudel.cc com:  samples('github:ribeiroLevi/codigosEbatidas')
// Roda sozinho no `npm run dev` e no `npm run build`; só reescreve se mudou.
function strudelJson() {
  const root = resolve(__dirname, 'samples');
  const out = resolve(__dirname, 'strudel.json');
  const generate = () => {
    if (!existsSync(root)) return;
    const map = { _base: RAW_BASE };
    for (const dir of readdirSync(root).sort()) {
      if (!statSync(resolve(root, dir)).isDirectory()) continue;
      const files = readdirSync(resolve(root, dir))
        .filter((f) => AUDIO.test(f))
        .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' }))
        .map((f) => `${dir}/${encodeURIComponent(f)}`);
      if (files.length) map[dir.toLowerCase()] = files;
    }
    const json = JSON.stringify(map, null, 2) + '\n';
    const prev = existsSync(out) ? readFileSync(out, 'utf8') : '';
    if (prev !== json) writeFileSync(out, json);
  };
  return {
    name: 'strudel-json',
    buildStart: generate,
    configureServer(server) {
      server.watcher.add(root);
      const onChange = (p) => p.includes('samples') && generate();
      server.watcher.on('add', onChange);
      server.watcher.on('unlink', onChange);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [strudelJson()],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
  server: { port: 5173 },
});
