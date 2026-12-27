import { build } from 'esbuild';
import { readFileSync as read, mkdirSync, writeFileSync as write } from 'node:fs';
import { gzipSync } from 'node:zlib';
const snapshot = gzipSync(read('src/snapshot.json'), { level: 9 }).toString('base64');
const { outputFiles } = await build({
  entryPoints: ['src/main.jsx'],
  bundle: true,
  format: 'iife',
  jsx: 'automatic',
  minify: true,
  write: false,
  target: 'es2022',
  define: { __SNAPSHOT__: JSON.stringify(snapshot), 'process.env.NODE_ENV': '"production"' },
});
const fonts = ['latin', 'cyrillic', 'latin-ext', 'cyrillic-ext']
  .map((language) => {
    const url = 'node_modules/@fontsource-variable/inter/files/inter-' + language + '-wght-normal.woff2';
    return (
      '@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,' +
      read(url).toString('base64') +
      ') format("woff2")}'
    );
  })
  .join('');
const code = outputFiles[0].text.replaceAll('</script', '<\\/script');
const credits = ['@fontsource-variable/inter', 'react', 'react-dom', 'scheduler', 'fflate', 'lucide-react']
  .map((dep) => dep + '\n' + read('node_modules/' + dep + '/LICENSE', 'utf8'))
  .join('\n\n')
  .replaceAll('--', '—');
mkdirSync('dist', { recursive: true });
write(
  'dist/index.html',
  '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>BankScope KZ · Банки Казахстана</title><meta name="theme-color" content="#295fe7"><link rel="icon" href="data:,"><style>' +
    fonts +
    read('src/style.css', 'utf8') +
    '</style></head><body><div id="root"></div><script>' +
    code +
    '</script><!--' +
    credits +
    '--></body></html>',
);
