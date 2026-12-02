// Mapa de samples gerado automaticamente a partir da pasta samples/.
//
//   samples/<nome>/<arquivo>.wav   →   s("<nome>:<n>")
//
// Os arquivos de cada pasta são ordenados por nome (kick1, kick2, kick10...),
// e o primeiro é o :0. Para adicionar um som novo basta criar a pasta ou
// soltar o arquivo nela; não é preciso mexer em código.
//
// Formatos aceitos: wav, mp3, ogg, flac, m4a.

const files = import.meta.glob('../samples/*/*.{wav,WAV,mp3,MP3,ogg,OGG,flac,FLAC,m4a,M4A}', {
  eager: true,
  query: '?url',
  import: 'default',
});

const byName = (a, b) => a.file.localeCompare(b.file, 'pt-BR', { numeric: true, sensitivity: 'base' });

const groups = {};
for (const [path, url] of Object.entries(files)) {
  const [, folder, file] = path.match(/samples\/([^/]+)\/([^/]+)$/) || [];
  if (!folder) continue;
  (groups[folder.toLowerCase()] ||= []).push({ file, url });
}

// { kick: [url0, url1, ...], snare: [...] }
export const sampleMap = Object.fromEntries(
  Object.entries(groups)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, list]) => [name, list.sort(byName).map((x) => x.url)]),
);

// { kick: ['kick1.wav', ...] } — útil para mostrar o que está disponível
export const sampleFiles = Object.fromEntries(
  Object.entries(groups).map(([name, list]) => [name, list.sort(byName).map((x) => x.file)]),
);
