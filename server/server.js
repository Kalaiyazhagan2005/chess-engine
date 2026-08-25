import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 3000;

// Path to C++ engine executable
const ENGINE_PATH = process.platform === 'win32'
    ? path.join(ROOT_DIR, 'sovereign_engine.exe')
    : path.join(ROOT_DIR, 'sovereign_engine');

let engineProcess = null;
let engineReady = false;
const activeListeners = new Set();

function spawnEngine() {
    if (fs.existsSync(ENGINE_PATH)) {
        console.log(`[Engine] Found C++ binary at ${ENGINE_PATH}`);
        try {
            engineProcess = spawn(ENGINE_PATH, [], {
                stdio: ['pipe', 'pipe', 'pipe']
            });

            engineProcess.stdout.on('data', (data) => {
                const lines = data.toString().split('\n');
                for (const line of lines) {
                    const trimmed = line.trim();
                    if (!trimmed) continue;
                    if (trimmed === 'readyok' || trimmed === 'uciok') {
                        engineReady = true;
                    }
                    for (const listener of activeListeners) {
                        listener(trimmed);
                    }
                }
            });

            engineProcess.stderr.on('data', (data) => {
                console.error(`[Engine Stderr] ${data.toString().trim()}`);
            });

            engineProcess.on('close', (code) => {
                console.log(`[Engine] Process exited with code ${code}`);
                engineReady = false;
                engineProcess = null;
            });

            engineProcess.stdin.write('uci\nisready\n');
        } catch (err) {
            console.error('[Engine] Failed to spawn C++ binary:', err);
        }
    } else {
        console.log(`[Engine] C++ binary not yet compiled at ${ENGINE_PATH}. Browser will use internal Web Worker bitboard engine.`);
    }
}

spawnEngine();

function sendEngineCommand(cmd) {
    if (engineProcess && engineProcess.stdin.writable) {
        engineProcess.stdin.write(cmd + '\n');
        return true;
    }
    return false;
}

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2'
};

const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
    const pathname = parsedUrl.pathname;

    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // API: Engine Status
    if (pathname === '/api/status') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            hasNativeEngine: !!engineProcess,
            enginePath: ENGINE_PATH,
            engineReady
        }));
        return;
    }

    // API: Engine Search Stream (Server-Sent Events)
    if (pathname === '/api/search-stream') {
        const fen = parsedUrl.searchParams.get('fen') || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
        const depth = parsedUrl.searchParams.get('depth') || '8';
        const movetime = parsedUrl.searchParams.get('movetime') || '';

        if (!engineProcess) {
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Native C++ engine not active' }));
            return;
        }

        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive'
        });

        const onEngineLine = (line) => {
            res.write(`data: ${JSON.stringify({ line })}\n\n`);
            if (line.startsWith('bestmove')) {
                activeListeners.delete(onEngineLine);
                res.end();
            }
        };

        activeListeners.add(onEngineLine);

        req.on('close', () => {
            activeListeners.delete(onEngineLine);
            sendEngineCommand('stop');
        });

        sendEngineCommand(`position fen ${fen}`);
        if (movetime) {
            sendEngineCommand(`go movetime ${movetime}`);
        } else {
            sendEngineCommand(`go depth ${depth}`);
        }
        return;
    }

    // Static File Serving
    let filePath = path.join(ROOT_DIR, pathname === '/' ? 'index.html' : pathname);

    // Normalize path to avoid escaping root
    filePath = path.normalize(filePath);
    if (!filePath.startsWith(ROOT_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }

    fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('404 Not Found');
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        res.writeHead(200, { 'Content-Type': contentType });
        const stream = fs.createReadStream(filePath);
        stream.pipe(res);
    });
});

server.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(` Sovereign C++ Chess Engine & Web Server Started`);
    console.log(` URL: http://localhost:${PORT}`);
    console.log(` Native Engine: ${fs.existsSync(ENGINE_PATH) ? 'AVAILABLE' : 'STANDBY'}`);
    console.log(`======================================================\n`);
});
