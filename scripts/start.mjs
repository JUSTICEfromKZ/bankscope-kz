import http from 'node:http';
import { readFile } from 'node:fs/promises';
http
  .createServer(async (req, res) => {
    if (req.url.split('?')[0] !== '/') {
      res.writeHead(404).end();
      return;
    }
    const data = await readFile(new URL('../dist/index.html', import.meta.url));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(data);
  })
  .listen(process.env.PORT || 4173, '127.0.0.1', () =>
    console.log('BankScope · http://127.0.0.1:' + (process.env.PORT || 4173)),
  );
