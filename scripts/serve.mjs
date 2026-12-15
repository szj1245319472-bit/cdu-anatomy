import { createServer } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
const root = resolve('_site'), port = Number(process.env.PORT || 4199);
createServer((req,res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/cdu-anatomy\//, '/');
  const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
  if (!file.startsWith(root + sep) || !existsSync(file)) { res.writeHead(404).end(); return; }
  const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.css') ? 'text/css; charset=utf-8' :
    file.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'model/gltf-binary';
  res.writeHead(200, {'Content-Type': type});createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log('Preview http://127.0.0.1:' + port + '/cdu-anatomy/'));
