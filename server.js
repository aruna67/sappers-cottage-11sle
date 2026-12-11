const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || '11SLE';
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_FILE = path.join(__dirname, 'data', 'bookings.json');

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp'
};

/** @type {Set<http.ServerResponse>} */
const sseClients = new Set();

/**
 * Reads all booking entries from the JSON data file.
 * @returns {Record<string, {booked: boolean, status: string, note?: string}>}
 */
function readBookings() {
    try {
        if (!fs.existsSync(DATA_FILE)) {
            return {};
        }
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        return raw.trim() ? JSON.parse(raw) : {};
    } catch (err) {
        console.error('Failed to read bookings:', err);
        return {};
    }
}

/**
 * Persists booking entries to disk.
 * @param {Record<string, {booked: boolean, status: string, note?: string}>} data
 */
function writeBookings(data) {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

/**
 * Strips internal admin notes for public read-only consumption.
 * @param {Record<string, {booked: boolean, status: string, note?: string}>} data
 */
function toPublicBookings(data) {
    const result = {};
    for (const [dateKey, entry] of Object.entries(data)) {
        if (entry && entry.booked) {
            result[dateKey] = {
                booked: true,
                status: entry.status || 'Booked'
            };
        }
    }
    return result;
}

/**
 * Broadcasts updated public bookings to all connected SSE clients.
 */
function broadcastBookings() {
    const payload = JSON.stringify(toPublicBookings(readBookings()));
    const message = `event: bookings\ndata: ${payload}\n\n`;
    for (const client of sseClients) {
        try {
            client.write(message);
        } catch {
            sseClients.delete(client);
        }
    }
}

/**
 * Sends a JSON HTTP response.
 */
function sendJson(res, statusCode, data) {
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(data));
}

/**
 * Reads and parses a JSON request body with a size guard.
 */
function parseJsonBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => {
            body += chunk;
            if (body.length > 1e6) {
                reject(new Error('Payload too large'));
                req.destroy();
            }
        });
        req.on('end', () => {
            try {
                resolve(body ? JSON.parse(body) : {});
            } catch {
                reject(new Error('Invalid JSON'));
            }
        });
        req.on('error', reject);
    });
}

function isAuthorized(req) {
    const pin = req.headers['x-admin-pin'];
    return typeof pin === 'string' && pin === ADMIN_PIN;
}

function serveStaticFile(res, filePath) {
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(PUBLIC_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }

    fs.readFile(resolved, (err, content) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Not Found');
            return;
        }
        const ext = path.extname(resolved).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
    });
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    // Public API: Get read-only bookings
    if (req.method === 'GET' && pathname === '/api/bookings') {
        return sendJson(res, 200, toPublicBookings(readBookings()));
    }

    // Live Updates: Server-Sent Events stream
    if (req.method === 'GET' && pathname === '/api/events') {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'Connection': 'keep-alive'
        });
        res.write(`event: bookings\ndata: ${JSON.stringify(toPublicBookings(readBookings()))}\n\n`);
        sseClients.add(res);

        req.on('close', () => {
            sseClients.delete(res);
        });
        return;
    }

    // Admin API: Verify PIN
    if (req.method === 'POST' && pathname === '/api/admin/verify') {
        try {
            const body = await parseJsonBody(req);
            if (body.pin === ADMIN_PIN) {
                return sendJson(res, 200, { ok: true });
            }
            return sendJson(res, 401, { ok: false, error: 'Invalid PIN' });
        } catch (err) {
            return sendJson(res, 400, { ok: false, error: err.message });
        }
    }

    // Admin API: Get full bookings (including notes)
    if (req.method === 'GET' && pathname === '/api/admin/bookings') {
        if (!isAuthorized(req)) {
            return sendJson(res, 401, { error: 'Unauthorized' });
        }
        return sendJson(res, 200, readBookings());
    }

    // Admin API: Mark dates as Booked or Available
    if (req.method === 'POST' && pathname === '/api/admin/bookings') {
        if (!isAuthorized(req)) {
            return sendJson(res, 401, { error: 'Unauthorized' });
        }
        try {
            const body = await parseJsonBody(req);
            const dates = Array.isArray(body.dates) ? body.dates : [];
            const booked = Boolean(body.booked);
            const note = typeof body.note === 'string' ? body.note.trim().slice(0, 120) : '';

            if (dates.length === 0) {
                return sendJson(res, 400, { error: 'No dates provided' });
            }

            const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
            const bookings = readBookings();

            for (const dateKey of dates) {
                if (typeof dateKey !== 'string' || !dateRegex.test(dateKey)) {
                    return sendJson(res, 400, { error: `Invalid date format: ${dateKey}` });
                }
                if (booked) {
                    bookings[dateKey] = {
                        booked: true,
                        status: 'Booked',
                        ...(note ? { note } : {})
                    };
                } else {
                    delete bookings[dateKey];
                }
            }

            writeBookings(bookings);
            broadcastBookings();

            return sendJson(res, 200, {
                ok: true,
                bookings,
                publicBookings: toPublicBookings(bookings)
            });
        } catch (err) {
            return sendJson(res, 400, { error: err.message });
        }
    }

    // HTML & Static Routes
    if (req.method === 'GET') {
        if (pathname === '/' || pathname === '/index.html') {
            return serveStaticFile(res, path.join(PUBLIC_DIR, 'index.html'));
        }
        if (pathname === '/admin' || pathname === '/admin.html') {
            return serveStaticFile(res, path.join(PUBLIC_DIR, 'admin.html'));
        }
        return serveStaticFile(res, path.join(PUBLIC_DIR, pathname));
    }

    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
});

// Keep SSE connections alive behind proxies
setInterval(() => {
    for (const client of sseClients) {
        try {
            client.write(': heartbeat\n\n');
        } catch {
            sseClients.delete(client);
        }
    }
}, 25000);

server.listen(PORT, () => {
    console.log(`Sappers Cottage 11SLE server running at http://localhost:${PORT}`);
    console.log(`Public Calendar: http://localhost:${PORT}/`);
    console.log(`Admin Panel:     http://localhost:${PORT}/admin (PIN: ${ADMIN_PIN})`);
});
