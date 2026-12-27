import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { ACP_DESCRIPTOR_RELATIVE, readAcpDescriptor } from './acp-server.ts';
import type { JsonRpcMessage } from './acp-server.ts';

type ServerRequestHandler = (message: JsonRpcMessage) => Promise<unknown> | unknown;
type NotificationHandler = (message: JsonRpcMessage) => void;

/** Parses `text/event-stream` bytes into JSON-RPC messages. */
export async function* sseMessages(body: ReadableStream<Uint8Array>): AsyncGenerator<{ id?: string; message: JsonRpcMessage }> {
  const decoder = new TextDecoder();
  let buffer = '';
  const drain = function* (): Generator<{ id?: string; message: JsonRpcMessage }> {
    for (;;) {
      const match = /\r?\n\r?\n/.exec(buffer);
      if (!match) return;
      const block = buffer.slice(0, match.index).replace(/\r\n/g, '\n');
      buffer = buffer.slice(match.index + match[0].length);
      let id: string | undefined;
      const data: string[] = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('id:')) id = line.slice(3).trim();
        else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
      }
      if (data.length) yield { id, message: JSON.parse(data.join('\n')) as JsonRpcMessage };
    }
  };
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    yield* drain();
  }
  buffer += decoder.decode();
  yield* drain();
  if (buffer.trim()) throw new Error('acp_stream_ended_with_incomplete_event');
}

/** Minimal ACP client for a2swe's streamable HTTP + SSE transport. */
export class AcpHttpClient {
  sessionHeader?: string;
  private nextId = 1;
  onServerRequest: ServerRequestHandler = () => { throw new Error('no server request handler'); };
  onNotification: NotificationHandler = () => undefined;

  readonly url: string;
  private readonly token: string;

  constructor(url: string, token: string) {
    this.url = url;
    this.token = token;
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return { authorization: `Bearer ${this.token}`, ...(this.sessionHeader ? { 'acp-session-id': this.sessionHeader } : {}), ...extra };
  }

  async request(method: string, params: unknown = {}): Promise<unknown> {
    const id = this.nextId++;
    const response = await fetch(this.url, {
      method: 'POST',
      headers: this.headers({ 'content-type': 'application/json', accept: 'application/json, text/event-stream' }),
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params })
    });
    const session = response.headers.get('acp-session-id');
    if (session) this.sessionHeader = session;
    if (!response.ok) throw new Error(`acp_http_${response.status}: ${await response.text()}`);
    if ((response.headers.get('content-type') ?? '').startsWith('text/event-stream')) {
      for await (const { message } of sseMessages(response.body!)) {
        if (message.id === id && message.method === undefined) return unwrap(message);
        await this.dispatch(message);
      }
      throw new Error('acp_stream_ended_without_response');
    }
    return unwrap(await response.json() as JsonRpcMessage);
  }

  async notify(method: string, params: unknown = {}) {
    const response = await fetch(this.url, {
      method: 'POST', headers: this.headers({ 'content-type': 'application/json' }),
      body: JSON.stringify({ jsonrpc: '2.0', method, params })
    });
    if (response.status !== 202) throw new Error(`acp_http_${response.status}`);
  }

  /** Opens the standalone event stream; resolves when the stream ends or the signal aborts. */
  async listen(signal: AbortSignal, lastEventId?: string) {
    try {
      const response = await fetch(this.url, { method: 'GET', signal, headers: this.headers({ accept: 'text/event-stream', ...(lastEventId ? { 'last-event-id': lastEventId } : {}) }) });
      if (!response.ok) throw new Error(`acp_http_${response.status}`);
      for await (const { message } of sseMessages(response.body!)) await this.dispatch(message);
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  }

  async close() {
    if (!this.sessionHeader) return;
    const response = await fetch(this.url, { method: 'DELETE', headers: this.headers() });
    if (!response.ok) throw new Error(`acp_close_${response.status}: ${await response.text()}`);
    this.sessionHeader = undefined;
  }

  private async dispatch(message: JsonRpcMessage) {
    if (message.method && message.id !== undefined && message.id !== null) {
      let reply: JsonRpcMessage;
      try {
        reply = { jsonrpc: '2.0', id: message.id, result: await this.onServerRequest(message) };
      } catch (error) {
        reply = { jsonrpc: '2.0', id: message.id, error: { code: -32000, message: error instanceof Error ? error.message : String(error) } };
      }
      const response = await fetch(this.url, { method: 'POST', headers: this.headers({ 'content-type': 'application/json' }), body: JSON.stringify(reply) });
      if (response.status !== 202) throw new Error(`acp_http_${response.status}`);
    } else if (message.method) {
      this.onNotification(message);
    }
  }
}

function unwrap(message: JsonRpcMessage): unknown {
  if (message.error) throw new Error(`acp_error_${message.error.code}: ${message.error.message}`);
  return message.result;
}

/** `--smoke`: initialize, then read status, tools, projects and wikis through `_a2swe/bridge`. */
async function main() {
  const { values } = parseArgs({ options: {
    url: { type: 'string' }, token: { type: 'string' }, descriptor: { type: 'string' }, workspace: { type: 'string' }, smoke: { type: 'boolean' }
  } });
  const workspace = path.resolve(values.workspace ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'));
  const explicitUrl = values.url ?? process.env.A2SWE_ACP_URL;
  const descriptorFile = values.descriptor ?? process.env.A2SWE_ACP_DESCRIPTOR ?? (explicitUrl ? undefined : path.join(workspace, ACP_DESCRIPTOR_RELATIVE));
  const descriptor = descriptorFile ? await readAcpDescriptor(path.resolve(workspace, descriptorFile))
    .catch((error: unknown) => {
      if (values.descriptor || process.env.A2SWE_ACP_DESCRIPTOR) throw error;
      return undefined;
    }) : undefined;
  const url = explicitUrl ?? descriptor?.endpoint ?? 'http://127.0.0.1:8766/acp';
  const descriptorToken = descriptor && new URL(url).href === descriptor.endpoint ? descriptor.token : undefined;
  const token = values.token ?? process.env.A2SWE_ACP_TOKEN ?? descriptorToken;
  if (!token) throw new Error('pass --token or use --descriptor/ A2SWE_ACP_TOKEN');
  const client = new AcpHttpClient(url, token);
  const events: string[] = [];
  client.onNotification = (message) => { events.push(String((message.params as { name?: string } | undefined)?.name ?? message.method)); };
  const init = await client.request('initialize', { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false } } }) as { protocolVersion: number; agentInfo: unknown; _meta: { a2swe: { bridgeMethods: string[] } } };
  const listening = new AbortController();
  const stream = client.listen(listening.signal).then(
    () => ({ ok: true } as const),
    (error: unknown) => ({ ok: false, error } as const)
  );
  const readSummary = async () => {
    const status = await client.request('_a2swe/bridge', { method: 'status' }) as Record<string, unknown>;
    const tools = await client.request('_a2swe/tools/list') as { tools?: unknown[] };
    const projects = await client.request('_a2swe/bridge', { method: 'projects' }) as { projects?: unknown[] };
    const wikis = await client.request('_a2swe/bridge', { method: 'wiki.list' }) as { wikis?: Array<{ wikiId: string; pages: unknown[]; missingVideos: number }> };
    return { status, tools, projects, wikis };
  };
  const { status, tools, projects, wikis } = await readSummary().finally(async () => {
    listening.abort();
    try { await stream; } finally { await client.close(); }
  });
  const result = await stream;
  if (!result.ok) throw result.error;
  process.stdout.write(`${JSON.stringify({
    url, session: 'closed', protocolVersion: init.protocolVersion, agentInfo: init.agentInfo,
    bridgeMethods: init._meta.a2swe.bridgeMethods.length, statusKeys: Object.keys(status ?? {}),
    tools: tools.tools?.length ?? 0, projects: projects.projects?.length ?? 0,
    wikis: wikis.wikis?.map((wiki) => ({ id: wiki.wikiId, pages: wiki.pages.length, missingVideos: wiki.missingVideos })),
    eventsSeen: events.length
  }, null, 2)}\n`);
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] ?? '')) main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
