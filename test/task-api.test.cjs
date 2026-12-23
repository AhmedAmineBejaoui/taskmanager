const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { before, after, test } = require('node:test');
const { startServer } = require('../backend/server');

let server, port;
before(async () => {
    server = startServer(0);
    if (!server.listening) await once(server, 'listening');
    port = server.address().port;
});
after(async () => {
    if (server) await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
});

function request(method, path, { headers = {}, body } = {}) {
    return new Promise((resolve, reject) => {
        const req = http.request({
            hostname: '127.0.0.1', port, method, path,
            headers: { ...headers, ...(body === undefined ? {} : { 'Content-Length': Buffer.byteLength(body) }) },
        }, res => {
            let text = '';
            res.setEncoding('utf8');
            res.on('data', chunk => text += chunk);
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text,
                json: text && res.headers['content-type']?.includes('application/json') ? JSON.parse(text) : undefined }));
        });
        req.on('error', reject);
        req.end(body);
    });
}
function json(method, path, payload, headers = {}) {
    return request(method, path, { headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(payload) });
}

test('server is loopback-only and supports normal local GET requests', async () => {
    assert.equal(server.address().address, '127.0.0.1');
    const r = await request('GET', '/tasks');
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, []);
    assert.equal(r.headers['x-powered-by'], undefined);
});
test('browser cross-origin requests and non-local Host headers are denied', async () => {
    const origin = 'https://example.invalid';
    for (const response of [
        await request('GET', '/tasks', { headers: { Origin: origin } }),
        await json('POST', '/tasks', { title: 'must not be saved' }, { Origin: origin }),
        await request('OPTIONS', '/tasks', { headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' } }),
        await request('GET', '/tasks', { headers: { Host: 'example.invalid:' + port } }),
        await request('GET', '/tasks', { headers: { Origin: 'null' } }),
    ]) {
        assert.equal(response.status, 403);
        assert.equal(response.headers['access-control-allow-origin'], undefined);
    }
    assert.equal((await request('GET', '/tasks', { headers: { Origin: 'http://127.0.0.1:' + port } })).status, 200);
    assert.deepEqual((await request('GET', '/tasks')).json, []);
});
test('local CRUD still works and rejects ambiguous IDs', async () => {
    const created = await json('POST', '/tasks', { title: ' Demo ', description: 'fixture', status: 'pending' });
    assert.equal(created.status, 201);
    assert.equal(created.json.title, 'Demo');
    const id = created.json.id;
    for (const bad of ['01', '1e0', '0', '9007199254740992']) {
        assert.equal((await json('PUT', '/tasks/' + bad, { status: 'done' })).status, 400);
        assert.equal((await request('DELETE', '/tasks/' + bad)).status, 400);
    }
    const updated = await json('PUT', '/tasks/' + id, { status: 'done' });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.description, 'fixture');
    assert.equal(updated.json.status, 'done');
    assert.equal((await request('DELETE', '/tasks/' + id)).status, 204);
    assert.equal((await request('DELETE', '/tasks/' + id)).status, 404);
});
test('invalid or oversized fields and unexpected keys are rejected', async () => {
    for (const payload of [[], null, { title: ' ' }, { title: 'x'.repeat(201) },
        { title: 'ok', description: 'x'.repeat(4001) }, { title: 'ok', status: 3 },
        { title: 'ok', status: 'x'.repeat(65) }, { title: 'ok', id: 8 }]) {
        assert.equal((await json('POST', '/tasks', payload)).status, 400);
    }
    assert.deepEqual((await request('GET', '/tasks')).json, []);
});
test('request parser rejects unsupported, malformed or oversized bodies without leaking data', async () => {
    const unsupported = await request('POST', '/tasks', { headers: { 'Content-Type': 'text/plain' }, body: 'fixture' });
    assert.equal(unsupported.status, 415);
    const malformed = await request('POST', '/tasks', { headers: { 'Content-Type': 'application/json' }, body: '{"title":"synthetic-marker"' });
    assert.equal(malformed.status, 400);
    assert.deepEqual(malformed.json, { message: 'Malformed JSON request' });
    assert.doesNotMatch(malformed.text, /synthetic-marker|SyntaxError/);
    const large = await json('POST', '/tasks', { title: 'fixture', description: 'x'.repeat(40000) });
    assert.equal(large.status, 413);
    assert.deepEqual(large.json, { message: 'Request body is too large' });
});
