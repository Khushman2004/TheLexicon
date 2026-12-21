import test from "node:test";
import assert from "node:assert/strict";
import { coach } from "./src/services/coach.js";
import { createApp } from "./src/app.js";
import { createDatabaseConfig } from "../databaseConfig.js";

test("signed-in practice requests reach the coach route even without a provider key", async t => {
  delete process.env.GROQ_API_KEY;
  const app = createApp({ getUserForRequest: async () => ({ id: 42 }) }, {});
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));
  const reply = await fetch(`http://127.0.0.1:${server.address().port}/api/learning/coach`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "adaptive", messages: [{ role: "user", content: "Quiz me" }] }),
  });
  assert.equal(reply.status, 503);
  assert.match((await reply.json()).error, /GROQ_API_KEY/);
});

test("coach validates roles, handles missing configuration and forwards practice notes", async t => {
  delete process.env.GROQ_API_KEY;
  const body = { mode: "reading", notes: "A red kite", messages: [{ role: "user", content: "Ask me" }] };
  await assert.rejects(coach(1, body), { status: 503 });
  await assert.rejects(coach(1, { ...body, messages: [{ role: "system", content: "test" }] }), { status: 400 });
  process.env.GROQ_API_KEY = "test-only";
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: "What color?" } }] }));
  for (const mode of ["adaptive", "speaking", "reading", "writing"]) {
    assert.equal((await coach(1, { ...body, mode })).content, "What color?");
  }
  assert.match(mock.mock.calls[0].arguments[1].body, /A red kite/);
  assert.equal(mock.mock.calls[0].arguments[0], "https://api.groq.com/openai/v1/chat/completions");
  assert.equal(mock.mock.calls[0].arguments[1].headers.Authorization, "Bearer test-only");
  mock.mock.mockImplementation(async () => new Response(null, { status: 401 }));
  await assert.rejects(coach(1, body), { status: 503, message: /Groq rejected/ });
  mock.mock.mockImplementation(async () => Response.json({ error: { code: "rate_limit_exceeded" } }, { status: 429 }));
  await assert.rejects(coach(1, body), { status: 429 });
  mock.mock.mockImplementation(async () => new Response(null, { status: 500 }));
  await assert.rejects(coach(1, body), { status: 502 });
});

test("remote connections require complete credentials and verify TLS", () => {
  process.env.DB_SERVER = "db.example.org";
  process.env.DB_USER = "app";
  delete process.env.DB_PASSWORD;
  assert.throws(() => createDatabaseConfig());
  process.env.DB_PASSWORD = "fixture";
  assert.deepEqual(createDatabaseConfig().options, { encrypt: true, trustServerCertificate: false });
});
