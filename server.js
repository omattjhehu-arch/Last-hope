const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const PORT = process.env.PORT || 8080;
const THREADS = Math.max(1, os.cpus().length);
const HASH_MB = parseInt(process.env.SF_HASH_MB || '512', 10);

let sfQueue = Promise.resolve();

function queryNativeStockfish(movesUCI, timeMs) {
  return new Promise((resolve, reject) => {
    const sf = spawn('stockfish');
    let buffer = '';
    let lastInfo = { depth: 1, nodes: 0, score: 0, pv: [] };
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { sf.kill(); } catch (_) {}
        reject(new Error('Stockfish timeout'));
      }
    }, Math.min(30000, timeMs + 5000));

    sf.stdout.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const raw of lines) {
        const line = raw.trim();
        if (line === 'uciok') {
          sf.stdin.write(`setoption name Threads value ${THREADS}\n`);
          sf.stdin.write(`setoption name Hash value ${HASH_MB}\n`);
          sf.stdin.write('setoption name Move Overhead value 10\n');
          sf.stdin.write('isready\n');
        } else if (line === 'readyok') {
          const pos = movesUCI.length ? `position startpos moves ${movesUCI.join(' ')}` : 'position startpos';
          sf.stdin.write(`${pos}\n`);
          sf.stdin.write(`go movetime ${timeMs}\n`);
        } else if (line.startsWith('info ') && line.includes(' pv ')) {
          const d = line.match(/depth (\d+)/);
          const n = line.match(/nodes (\d+)/);
          const cp = line.match(/score cp (-?\d+)/);
          const mt = line.match(/score mate (-?\d+)/);
          const pv = line.match(/ pv (.+)$/);
          let score = 0;
          if (mt) {
            const m = parseInt(mt[1], 10);
            score = m > 0 ? (900000 - m * 2) : (-900000 - m * 2);
          } else if (cp) {
            score = parseInt(cp[1], 10);
          }
          lastInfo = {
            depth: d ? parseInt(d[1], 10) : lastInfo.depth,
            nodes: n ? parseInt(n[1], 10) : lastInfo.nodes,
            score,
            pv: pv ? pv[1].trim().split(/\s+/) : lastInfo.pv
          };
        } else if (line.startsWith('bestmove ')) {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            const bestUCI = line.split(/\s+/)[1];
            try { sf.stdin.write('quit\n'); } catch (_) {}
            resolve({ bestUCI, ...lastInfo });
          }
        }
      }
    });

    sf.on('error', (err) => {
      clearTimeout(timer);
      if (!settled) { settled = true; reject(err); }
    });

    sf.stdin.write('uci\n');
  });
}

const server = http.createServer((req, res) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');

  if (req.method === 'POST' && req.url === '/api/move') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 1e5) req.destroy(); });
    req.on('end', () => {
      try {
        const { movesUCI = [], timeMs = 5000 } = JSON.parse(body || '{}');
        const clampedTime = Math.max(500, Math.min(25000, parseInt(timeMs, 10) || 5000));
        sfQueue = sfQueue.then(() => queryNativeStockfish(movesUCI, clampedTime))
          .then((result) => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(result));
          })
          .catch((err) => {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: err.message }));
          });
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  const publicDir = path.join(__dirname, 'public');
  const filePath = path.join(publicDir, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!filePath.startsWith(publicDir) || !fs.existsSync(filePath)) {
    res.writeHead(404);
    return res.end('Not Found');
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`Last Hope Top-10 Stockfish 17 server running on port ${PORT} (${THREADS} CPU threads, ${HASH_MB}MB Hash)`);
});
