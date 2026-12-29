// 本地小服务器：只在这台电脑上提供网页（127.0.0.1），并列出 scores 文件夹里的乐谱
import http from 'http'; import { createReadStream, statSync, readdirSync, writeFileSync, existsSync } from 'fs'; import { join, extname, normalize, sep } from 'path'; import { fileURLToPath } from 'url';
const APP = fileURLToPath(new URL('.', import.meta.url)), ROOT = join(APP, '..'), PORT = +process.env.PORT || 8640;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.mxl': 'application/octet-stream' };
http.createServer((q, r) => {
  const host = (q.headers.host || '').split(':')[0]; if (host !== 'localhost' && host !== '127.0.0.1') { r.writeHead(403); return r.end(); }
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); return r.end(); }
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400); return r.end(); }
  if (p === '/api/scores') { const o = readdirSync(join(ROOT, 'scores'), { recursive: true }).filter(f => /\.(mxl|musicxml|xml|midi?)$/i.test(f)).map(f => f.split(sep).join('/')); r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify(o)); }
  if (p.endsWith('/')) p += 'index.html'; const base = p.startsWith('/scores/') ? ROOT : APP, f = normalize(join(base, p)); if (!f.startsWith(normalize(base))) { r.writeHead(403); return r.end(); }
  try { const s = statSync(f); if (!s.isFile()) throw 0; r.writeHead(200, { 'content-type': T[extname(f).toLowerCase()] || 'application/octet-stream', 'content-length': s.size, 'cache-control': 'no-cache' }); createReadStream(f).pipe(r); } catch { r.writeHead(404); r.end('404'); }
}).listen(PORT, '127.0.0.1', () => console.log('虚拟管弦乐团：http://localhost:' + PORT)).on('error', e => { console.log(e.code === 'EADDRINUSE' ? '已经在运行：http://localhost:' + PORT : e.message); });
