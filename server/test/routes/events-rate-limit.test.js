"use strict";

// Its own file (and so its own process) because the limits are read once,
// when app.js loads, and this test needs them low.
process.env.DB_PATH = ":memory:";
process.env.RATE_LIMIT_API = "3";
process.env.RATE_LIMIT_EVENTS = "2";
process.env.RATE_LIMIT_UPLOADS = "100000";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const app = require("../../app");

let server;
let port;
const open = [];

before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = server.address().port;
});

after(async () => {
    for (const request of open) request.destroy();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
});

// Resolves with the status code as soon as headers arrive, leaving the
// connection open: an SSE response never ends.
function statusOf(path) {
    return new Promise((resolve, reject) => {
        const request = http.request({
            host: "127.0.0.1",
            port,
            path,
            method: "GET",
            headers: {
                "X-Forwarded-Email": "limits@example.com",
                "X-Forwarded-User": "limits@example.com",
            },
        });
        open.push(request);
        request.on("response", (res) => {
            res.resume();
            resolve(res.statusCode);
        });
        request.on("error", reject);
        request.end();
    });
}

test("stream opens and API requests are counted against separate budgets", async () => {
    // Two stream opens fit the events budget and leave the API budget whole.
    assert.equal(await statusOf("/api/events"), 200);
    assert.equal(await statusOf("/api/events?all=true"), 200);

    assert.equal(await statusOf("/api/me"), 200);
    assert.equal(await statusOf("/api/me"), 200);
    assert.equal(await statusOf("/api/me"), 200);

    // Each budget is enforced on its own.
    assert.equal(await statusOf("/api/me"), 429);
    assert.equal(await statusOf("/api/events"), 429);
});
