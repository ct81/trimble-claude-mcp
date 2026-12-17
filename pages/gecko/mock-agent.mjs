// Mock A2A agent + MCP server for testing GeckoPlugtail. Run: node mock-agent.mjs  (Node 18+)
import http from 'node:http';
const PORT = 3000, BASE = `http://localhost:${PORT}`;
const card = {
  protocolVersion: '0.3.0', name: 'Call Report Agent', description: 'Summarizes call transcripts into reports',
  url: `${BASE}/a2a`, version: '1.0.0', capabilities: { streaming: true },
  defaultInputModes: ['text/plain'], defaultOutputModes: ['text/plain', 'application/json'],
  skills: [{ id: 'summarize-calls', name: 'Summarize calls', description: 'Turns a call transcript into a short report', tags: ['calls', 'summary'], examples: ["Summarize today's call reports"] }]
};
const tasks = {}, text = 'Report: 12 calls summarized, 3 follow-ups';
const rpc = (id, result) => JSON.stringify({ jsonrpc: '2.0', id, result });
http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  if (req.method === 'GET' && req.url === '/.well-known/agent-card.json') return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(card));
  let body = ''; req.on('data', c => body += c);
  req.on('end', () => {
    let q = {}; try { q = JSON.parse(body); } catch {}
    const { id, method, params } = q; console.log(req.method, req.url, method ?? '', req.headers.authorization ?? '');
    const json = r => res.writeHead(200, { 'Content-Type': 'application/json' }).end(rpc(id, r));
    if (req.url === '/mcp') {
      if (method === 'initialize') return json({ protocolVersion: '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'mock-mcp', version: '1.0' } });
      if (method === 'tools/list') return json({ tools: [{ name: 'save_report', description: 'Save a report' }, { name: 'search', description: 'Search' }] });
      if (method === 'tools/call') return json({ content: [{ type: 'text', text: `saved via ${params?.name}` }] });
    }
    if (method === 'message/send') {
      const t = { kind: 'task', id: 'task-' + Date.now(), status: { state: 'working' } }; tasks[t.id] = { polls: 0 }; return json(t);
    }
    if (method === 'tasks/get') {
      const k = tasks[params?.id] ?? (tasks[params?.id] = { polls: 0 }); k.polls++;
      return json(k.polls >= 2 ? { kind: 'task', id: params.id, status: { state: 'completed' }, artifacts: [{ artifactId: 'a1', parts: [{ kind: 'text', text }] }] } : { kind: 'task', id: params.id, status: { state: 'working' } });
    }
    if (method === 'message/stream') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
      const tid = 'task-' + Date.now(), send = r => res.write(`data: ${rpc(id, r)}\n\n`);
      const ev = [{ kind: 'task', id: tid, status: { state: 'working' } },
        { kind: 'artifact-update', taskId: tid, artifact: { parts: [{ kind: 'text', text: 'Report: 12 calls ' }] } },
        { kind: 'artifact-update', taskId: tid, artifact: { parts: [{ kind: 'text', text: 'summarized, 3 follow-ups' }] } },
        { kind: 'status-update', taskId: tid, status: { state: 'completed' }, final: true }];
      let i = 0; const t = setInterval(() => { send(ev[i++]); if (i >= ev.length) { clearInterval(t); res.end(); } }, 500); return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } }));
  });
}).listen(PORT, () => console.log(`Mock agent at ${BASE}  (card: ${BASE}/.well-known/agent-card.json, MCP: ${BASE}/mcp)`));
