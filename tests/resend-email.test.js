import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

process.env.SESSION_SECRET ||= 'test-session-secret';
const { callTool, definitions } = await import('../src/mcp/tools.js');
const { handleMcp } = await import('../src/mcp/http.js');
const { swaggerDocument } = await import('../src/swagger/swagger.js');

test('Resend email tool, REST route and Swagger use the same authenticated contract', async t => {
  const savedFetch = globalThis.fetch;
  const savedEnv = Object.fromEntries(['RESEND_API_KEY', 'RESEND_FROM_EMAIL', 'NOTIFICATION_EMAIL']
    .map(key => [key, process.env[key]]));
  t.after(() => {
    globalThis.fetch = savedFetch;
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, {
    RESEND_API_KEY: 'test-key',
    RESEND_FROM_EMAIL: 'sender@example.com',
    NOTIFICATION_EMAIL: 'default@example.com'
  });
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options, body: JSON.parse(options.body) });
    return { ok: true, status: 200, json: async () => ({ id: 'email-123' }) };
  };
  const tool = definitions.find(entry => entry.name === 'send_resend_email');
  const route = swaggerDocument.paths['/api/mcp/resend/send'].post;
  assert.equal(tool.category, 'Email');
  assert.deepEqual(route.security, [{ bearerAuth: [] }]);
  assert.deepEqual(route.requestBody.content['application/json'].schema, tool.inputSchema);

  const args = { to: 'recipient@example.com', subject: 'Subject', text: 'Message',
    attachments: [{ filename: 'file.txt', content: 'aGVsbG8=' }] };
  const result = await callTool('session', 'send_resend_email', args);
  assert.deepEqual(JSON.parse(result.content[0].text), { id: 'email-123' });
  assert.equal(requests[0].url, 'https://api.resend.com/emails');
  assert.equal(requests[0].options.headers.Authorization, 'Bearer test-key');
  assert.deepEqual(requests[0].body, { from: 'sender@example.com', ...args });

  await callTool('session', 'send_resend_email', { subject: 'Subject', text: 'Message' });
  assert.equal(requests[1].body.to, 'default@example.com');
  for (const invalid of [
    { subject: ' ', text: 'Message' },
    { subject: 'Subject', text: 'Message', to: '' },
    { subject: 'Subject', text: 'Message', attachments: [{ filename: 'file', content: 'not base64' }] }
  ]) {
    await assert.rejects(callTool('session', 'send_resend_email', invalid), { statusCode: 400 });
  }
  assert.equal(requests.length, 2);

  const source = readFileSync(new URL('../src/server.js', import.meta.url), 'utf8');
  const start = source.indexOf("app.post(\n  '/api/mcp/resend/send'");
  const end = source.indexOf("\napp.post(", start + 1);
  assert.ok(start >= 0 && end > start);
  let handler;
  const requireSession = () => {};
  vm.runInNewContext(source.slice(start, end), {
    app: { post(path, auth, fn) {
      assert.equal(path, '/api/mcp/resend/send');
      assert.equal(auth, requireSession);
      handler = fn;
    } },
    requireSession, callTool, console
  });
  const res = {
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
  await handler({ mcpSessionId: 'session', body: { arguments: args } }, res);
  assert.deepEqual(JSON.parse(res.body.content[0].text), { id: 'email-123' });
  assert.deepEqual(requests[2].body, requests[0].body);

  globalThis.fetch = async () => ({ ok: false, status: 403, json: async () => ({ message: 'Sender not verified' }) });
  await assert.rejects(callTool('session', 'send_resend_email', args), /Resend API error 403: Sender not verified/);
  const errorRes = {
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
  await handler({ mcpSessionId: 'session', body: { subject: 'Subject', text: '' } }, errorRes);
  assert.equal(errorRes.statusCode, 400);
  assert.match(errorRes.body.error, /subject, text/);
});

test('MCP request logs do not include email contents', async t => {
  const originalFetch = globalThis.fetch, originalLog = console.log;
  const oldKey = process.env.RESEND_API_KEY, oldFrom = process.env.RESEND_FROM_EMAIL;
  t.after(() => {
    globalThis.fetch = originalFetch;
    console.log = originalLog;
    if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
    if (oldFrom === undefined) delete process.env.RESEND_FROM_EMAIL; else process.env.RESEND_FROM_EMAIL = oldFrom;
  });
  process.env.RESEND_API_KEY = 'test-key';
  process.env.RESEND_FROM_EMAIL = 'sender@example.com';
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ id: 'email-123' }) });
  const logs = [];
  console.log = (...values) => logs.push(values.join(' '));
  let response;
  await handleMcp({
    mcpSessionId: 'session',
    body: { id: 1, method: 'tools/call', params: { name: 'send_resend_email',
      arguments: { to: 'recipient@example.com', subject: 'Private subject', text: 'Private body' } } }
  }, { json(value) { response = value; return value; } });
  assert.equal(response.result.content[0].type, 'text');
  assert.doesNotMatch(logs.join('\n'), /recipient@example\.com|Private subject|Private body/);
});
