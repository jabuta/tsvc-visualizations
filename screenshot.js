const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const http = require('http');

// ── CLI args ─────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
function getArg(name) {
    const idx = args.indexOf(name);
    return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : null;
}

const HTML_DIR  = getArg('--html-dir')
    ? path.resolve(getArg('--html-dir'))
    : path.join(process.cwd(), 'html');

const OUTPUT_DIR = getArg('--output-dir')
    ? path.resolve(getArg('--output-dir'))
    : path.join(process.cwd(), 'output');

// ── Auto-discover HTML files ──────────────────────────────────────────────────
const files = fs.existsSync(HTML_DIR)
    ? fs.readdirSync(HTML_DIR).filter(f => f.endsWith('.html'))
    : [];

if (files.length === 0) {
    console.log('No HTML files found in html/ directory.');
    console.log('Place your HTML files in: ' + HTML_DIR);
    process.exit(0);
}

// ── Ensure output directory exists ───────────────────────────────────────────
if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// ── Local HTTP server ─────────────────────────────────────────────────────────
// Serves from the parent of HTML_DIR (i.e. images/ root), so:
//   http://127.0.0.1:<port>/html/<file>.html  → HTML_DIR/<file>.html
//   http://127.0.0.1:<port>/node_modules/...  → images/node_modules/...
// This makes the relative FA path ../node_modules/... resolve correctly from
// within html/*.html files.
function startServer(root) {
    const mimeTypes = {
        '.html':  'text/html',
        '.css':   'text/css',
        '.js':    'application/javascript',
        '.png':   'image/png',
        '.jpg':   'image/jpeg',
        '.svg':   'image/svg+xml',
        '.woff':  'font/woff',
        '.woff2': 'font/woff2',
        '.ttf':   'font/ttf',
        '.eot':   'application/vnd.ms-fontobject',
    };

    const server = http.createServer((req, res) => {
        const decoded = decodeURIComponent(req.url.split('?')[0]);
        const filePath = path.join(root, decoded);
        const ext = path.extname(filePath);
        const contentType = mimeTypes[ext] || 'application/octet-stream';

        fs.readFile(filePath, (err, data) => {
            if (err) {
                console.warn('  [404] ' + decoded);
                res.writeHead(404);
                res.end();
                return;
            }
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(data);
        });
    });

    return new Promise(resolve => {
        server.listen(0, '127.0.0.1', () => {
            resolve({ server, port: server.address().port });
        });
    });
}

// ── Main ──────────────────────────────────────────────────────────────────────
(async () => {
    // Server root is the parent of HTML_DIR so ../node_modules resolves
    const serverRoot = path.dirname(HTML_DIR);
    const htmlSubdir = path.basename(HTML_DIR);

    const { server, port } = await startServer(serverRoot);
    console.log(`[screenshot] Local server on port ${port}`);
    console.log(`[screenshot] HTML dir:    ${HTML_DIR}`);
    console.log(`[screenshot] Output dir:  ${OUTPUT_DIR}`);
    console.log(`[screenshot] Processing ${files.length} HTML file(s)...\n`);

    const launchArgs = [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
    ];

    const browser = await chromium.launch({ headless: true, args: launchArgs });

    const context = await browser.newContext({
        deviceScaleFactor: 2,
        viewport: { width: 700, height: 900 },
    });

    for (const filename of files) {
        try {
            const page = await context.newPage();
            await page.goto(`http://127.0.0.1:${port}/${htmlSubdir}/${filename}`, {
                waitUntil: 'networkidle',
                timeout: 30000,
            });

            const container = page.locator('.container');
            await container.screenshot({
                path: path.join(OUTPUT_DIR, filename.replace('.html', '.png')),
                omitBackground: true,
            });

            console.log(`[screenshot] Saved: ${filename.replace('.html', '.png')}`);
            await page.close();
        } catch (err) {
            console.error(`[screenshot] ERROR processing ${filename}: ${err.message}`);
        }
    }

    await browser.close();
    server.close();

    console.log(`\n[screenshot] Done: ${files.length} files → output/`);
})().catch(err => {
    console.error('[screenshot] Fatal error:', err.message);
    process.exit(1);
});
