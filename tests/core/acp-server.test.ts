import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { BRIDGE_METHODS, DEFAULT_ACP_PORT, GEN_AUDIO_MCP_PORT, claimStaleAcpLease, readAcpDescriptor, startAcpServer } from '../../library/integrations/copilot/acp-server.ts';
import type { AcpBridge, JsonRpcMessage } from '../../library/integrations/copilot/acp-server.ts';
import { AcpHttpClient, sseMessages } from '../../library/integrations/copilot/acp-client.ts';

type JsonObject = Record<string, unknown>;
const workspace = path.resolve(import.meta.dirname, '..', '..');
const TOKEN = 'test-token-0123456789abcdef';

test('ACP server names a port conflict instead of a bare EADDRINUSE', async () => {
  const idle: AcpBridge = { handle: async () => ({}), shutdown: async () => {} } as unknown as AcpBridge;
  const first = await startAcpServer({ bridge: idle, token: TOKEN, port: 0, version: '9.9.9' });
  try {
    const port = Number(new URL(first.url).port);
    await assert.rejects(startAcpServer({ bridge: idle, token: TOKEN, port, version: '9.9.9' }),
      (error: NodeJS.ErrnoException) => error.code === 'EADDRINUSE' && /acp_port_in_use: 127\.0\.0\.1:\d+ is already in use/.test(error.message));
  } finally { await first.close(); }
});

test('ACP default port does not collide with gen-audio-mcp', () => {
  assert.equal(DEFAULT_ACP_PORT, 8766);
  assert.notEqual(DEFAULT_ACP_PORT, GEN_AUDIO_MCP_PORT);
});

/** A scripted desktop bridge: one Copilot-like turn with a delta stream, a tool call and a permission prompt. */
class FakeBridge implements AcpBridge {
  calls: Array<{ method: string; params?: JsonObject }> = [];
  private listeners = new Set<(name: string, data: JsonObject) => void>();
  private permission?: (approved: boolean) => void;
  onEvent(listener: (name: string, data: JsonObject) => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
  emit(name: string, data: JsonObject) {
    for (const listener of [...this.listeners]) listener(name, data);
  }
  async handle(envelope: { method: string; params?: JsonObject }) {
    this.calls.push({ method: envelope.method, params: envelope.params });
    switch (envelope.method) {
      case 'status': return { connected: true };
      case 'tools.list': return { tools: [{ name: 'a2swe_validate' }, { name: 'a2swe_audio_render' }] };
      case 'tools.call': return { ok: true, name: envelope.params?.name };
      case 'agent.start': return { sessionId: 'copilot-session-1', resumed: false, saved: true };
      case 'agent.abort': this.emit('agent.status', { state: 'aborted', sessionId: 'copilot-session-1' }); return { aborted: true };
      case 'agent.permission': this.permission?.(envelope.params?.approved === true); return { resolved: true };
      case 'agent.send': {
        const sessionId = 'copilot-session-1';
        this.emit('agent.status', { state: 'running', sessionId });
        setTimeout(async () => {
          this.emit('agent.message.delta', { text: 'Rendering ', sessionId });
          this.emit('agent.tool', { name: 'a2swe_audio_render', status: 'start', details: { toolCallId: 'call-1' }, sessionId });
          this.emit('project.generation.unit', { unit: 'audio', state: 'running' });
          const approved = await new Promise<boolean>((resolve) => {
            this.permission = resolve;
            this.emit('agent.permission', { requestId: 'perm-1', request: { kind: 'shell', toolName: 'a2swe_audio_render' } });
          });
          this.emit('agent.tool', { status: approved ? 'complete' : 'error', details: { toolCallId: 'call-1' }, sessionId });
          this.emit('agent.message.delta', { text: approved ? 'done.' : 'skipped.', sessionId });
          this.emit('agent.status', { state: 'idle', sessionId });
        }, 5);
        return { queued: true, sessionId };
      }
      default: throw new Error(`unexpected ${envelope.method}`);
    }
  }
}

async function withServer(run: (url: string, bridge: FakeBridge) => Promise<void>) {
  const bridge = new FakeBridge();
  const server = await startAcpServer({ bridge, token: TOKEN, port: 0, version: '9.9.9' });
  try { await run(server.url, bridge); } finally { await server.close(); }
}

test('ACP uses a dynamic port and an atomically readable connection descriptor', async () => {
  assert.equal(DEFAULT_ACP_PORT, 8766);
  const directory = await mkdtemp(path.join(tmpdir(), 'a2swe-acp-descriptor-'));
  const descriptor = path.join(directory, 'nested', 'connection.json');
  const server = await startAcpServer({ bridge: new FakeBridge(), token: TOKEN, descriptor });
  try {
    const record = await readAcpDescriptor(descriptor);
    assert.equal(record.endpoint, server.url);
    assert.equal(record.token, TOKEN);
    assert.ok(Number(new URL(record.endpoint).port) > 0);
  } finally {
    await server.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test('stale lease claimant restores and preserves a replacement owner', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'a2swe-acp-lease-claim-'));
  const lock = path.join(directory, 'repository-lease');
  const observed = { pid: 99999999, instanceId: 'observed-stale', acquiredAt: '2000-01-01T00:00:00.000Z' };
  const replacement = { pid: process.pid, instanceId: 'replacement-active', acquiredAt: new Date().toISOString() };
  try {
    await mkdir(lock);
    await writeFile(path.join(lock, 'owner.json'), JSON.stringify(replacement));
    assert.equal(await claimStaleAcpLease(lock, observed), false);
    assert.deepEqual(JSON.parse(await readFile(path.join(lock, 'owner.json'), 'utf8')), replacement);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('active ACP repository lease excludes another ACP server even after a day', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'a2swe-acp-repository-lease-'));
  const first = await startAcpServer({ bridge: new FakeBridge(), token: TOKEN, workspace: directory });
  try {
    const ownerFile = path.join(directory, '.a2swe', 'runtime', 'repository-lease', 'owner.json');
    const owner = JSON.parse(await readFile(ownerFile, 'utf8'));
    owner.acquiredAt = '2000-01-01T00:00:00.000Z';
    await writeFile(ownerFile, JSON.stringify(owner));
    await assert.rejects(
      startAcpServer({ bridge: new FakeBridge(), token: 'second-token-0123456789', workspace: directory }),
      /ACP lease/
    );
    assert.deepEqual(JSON.parse(await readFile(ownerFile, 'utf8')), owner);
  } finally {
    await first.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test('stale overlapping server cleanup cannot remove the active workspace descriptor', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'a2swe-acp-overlap-'));
  const descriptor = path.join(directory, 'connection.json');
  let first: Awaited<ReturnType<typeof startAcpServer>> | undefined;
  let second: Awaited<ReturnType<typeof startAcpServer>> | undefined;
  try {
    first = await startAcpServer({ bridge: new FakeBridge(), token: TOKEN, descriptor });
    second = await startAcpServer({ bridge: new FakeBridge(), token: 'replacement-token-0123456789', descriptor });
    const active = await readAcpDescriptor(descriptor);
    assert.equal(active.endpoint, second.url);
    assert.ok(active.instanceId);
    await first.close();
    first = undefined;
    assert.deepEqual(await readAcpDescriptor(descriptor), active, 'older cleanup must retain the replacement descriptor');
    await second.close();
    second = undefined;
    await assert.rejects(readAcpDescriptor(descriptor), /ENOENT|no such file/i);
  } finally {
    await first?.close();
    await second?.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test('SSE parsing handles CRLF boundaries split across byte chunks', async () => {
  const bytes = Buffer.from('id: 7\r\ndata: {"jsonrpc":"2.0","method":"fixture"}\r\n\r\n');
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of [bytes.subarray(0, 8), bytes.subarray(8, 27), bytes.subarray(27)]) controller.enqueue(part);
      controller.close();
    }
  });
  const messages = [];
  for await (const entry of sseMessages(stream)) messages.push(entry);
  assert.deepEqual(messages, [{ id: '7', message: { jsonrpc: '2.0', method: 'fixture' } }]);
});

test('ACP bridge allowlist matches the Tauri shell allowlist', async () => {
  const main = await readFile(path.join(workspace, 'apps', 'desktop', 'src-tauri', 'src', 'main.rs'), 'utf8');
  const block = /ALLOWED_METHODS: &\[&str\] = &\[([^\]]*)\]/.exec(main)?.[1] ?? '';
  const tauri = [...block.matchAll(/"([^"]+)"/g)].map((match) => match[1]).sort();
  assert.deepEqual([...BRIDGE_METHODS].sort(), tauri);
});

test('the ACP endpoint requires the bearer token, a loopback Origin and an initialized session', async () => {
  await withServer(async (url) => {
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: 1 } });
    assert.equal((await fetch(url, { method: 'POST', body, headers: { 'content-type': 'application/json' } })).status, 401);
    const auth = { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' };
    assert.equal((await fetch(url, { method: 'POST', body, headers: { ...auth, origin: 'https://evil.example' } })).status, 403);
    const call = JSON.stringify({ jsonrpc: '2.0', id: 2, method: '_a2swe/tools/list' });
    assert.equal((await fetch(url, { method: 'POST', body: call, headers: auth })).status, 404);
    assert.equal((await fetch(url.replace('/acp', '/other'), { method: 'POST', body, headers: auth })).status, 404);
    await assert.rejects(startAcpServer({ bridge: new FakeBridge(), token: TOKEN, host: '0.0.0.0' }), /non_loopback/);
  });
});

test('initialize, tools and allowlisted bridge methods work over JSON responses', async () => {
  await withServer(async (url, bridge) => {
    const client = new AcpHttpClient(url, TOKEN);
    const init = await client.request('initialize', { protocolVersion: 1 }) as JsonObject;
    assert.equal(init.protocolVersion, 1);
    assert.deepEqual(init.agentInfo, { name: 'a2swe', title: 'a2swe', version: '9.9.9' });
    assert.ok(client.sessionHeader);
    assert.equal(((await client.request('_a2swe/tools/list')) as { tools: unknown[] }).tools.length, 2);
    assert.deepEqual(await client.request('_a2swe/tools/call', { name: 'a2swe_validate', arguments: { file: 'x' } }), { ok: true, name: 'a2swe_validate' });
    assert.deepEqual(await client.request('_a2swe/bridge', { method: 'status' }), { connected: true });
    await assert.rejects(client.request('_a2swe/bridge', { method: 'shutdown' }), /not allowed/);
    await assert.rejects(client.request('session/new', { cwd: 'relative' }), /absolute/);
    assert.deepEqual(bridge.calls.at(-1), { method: 'status', params: {} });
    await client.close();
    await assert.rejects(client.request('_a2swe/tools/list'), /acp_http_404/);
  });
});

test('session/prompt streams agent chunks, tool calls and a permission round trip over SSE, and UI events reach the GET stream', async () => {
  await withServer(async (url, bridge) => {
    const client = new AcpHttpClient(url, TOKEN);
    await client.request('initialize', { protocolVersion: 1 });
    const { sessionId } = await client.request('session/new', { cwd: workspace, mcpServers: [], _meta: { projectId: 'demo' } }) as { sessionId: string };
    assert.equal(sessionId, 'copilot-session-1');
    assert.deepEqual(bridge.calls.at(-1), { method: 'agent.start', params: { new: true, projectId: 'demo', permissions: 'ask' } });

    const uiEvents: string[] = [];
    const updates: JsonObject[] = [];
    const listening = new AbortController();
    const stream = new AcpHttpClient(url, TOKEN);
    stream.sessionHeader = client.sessionHeader;
    stream.onNotification = (message: JsonRpcMessage) => { uiEvents.push(String((message.params as JsonObject).name)); };
    const streaming = stream.listen(listening.signal);
    await new Promise((resolve) => setTimeout(resolve, 50));

    const permissionRequests: JsonObject[] = [];
    client.onServerRequest = (message) => {
      permissionRequests.push(message.params as JsonObject);
      return { outcome: { outcome: 'selected', optionId: 'allow_once' } };
    };
    client.onNotification = (message) => { if (message.method === 'session/update') updates.push((message.params as JsonObject).update as JsonObject); };
    const result = await client.request('session/prompt', { sessionId, prompt: [{ type: 'text', text: 'Render the narration' }] });
    assert.deepEqual(result, { stopReason: 'end_turn' });
    assert.deepEqual(updates.map((update) => update.sessionUpdate), ['agent_message_chunk', 'tool_call', 'tool_call_update', 'agent_message_chunk']);
    assert.equal((updates[1] as { toolCallId: string }).toolCallId, 'call-1');
    assert.equal((updates[2] as { status: string }).status, 'completed');
    assert.equal(((updates[3] as { content: { text: string } }).content).text, 'done.');
    assert.equal(permissionRequests.length, 1);
    assert.equal((permissionRequests[0].toolCall as JsonObject).toolCallId, 'perm-1');
    assert.ok(bridge.calls.some((call) => call.method === 'agent.permission' && call.params?.approved === true));
    assert.deepEqual(bridge.calls.find((call) => call.method === 'agent.send')?.params, { prompt: 'Render the narration' });

    await client.notify('session/cancel', { sessionId });
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.ok(bridge.calls.some((call) => call.method === 'agent.abort'));
    listening.abort();
    await streaming;
    assert.ok(uiEvents.includes('project.generation.unit'));
    assert.ok(uiEvents.includes('agent.permission'));
    await client.close();
  });
});
