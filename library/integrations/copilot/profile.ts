import path from 'node:path';
import { approveAll, RuntimeConnection } from '@microsoft/copilot-sdk';
import type {
  ClientPluginOptions,
  CopilotClientOptions,
  CreateSessionOptions,
  PermissionHandler,
  SessionPluginOptions
} from '@microsoft/copilot-sdk';
import type { resolveRuntime } from './runtime.ts';

export type PermissionMode = 'auto' | 'ask' | 'deny';
export type CopilotPluginConfiguration = {
  client?: ClientPluginOptions;
  session?: SessionPluginOptions;
};
export type SessionProfileOptions = {
  model?: string;
  agent?: string;
  plugins?: SessionPluginOptions;
};

export function permissionMode(value: string = 'auto'): PermissionMode {
  if (value !== 'auto' && value !== 'ask' && value !== 'deny') throw new Error('permissions must be auto, ask or deny');
  return value;
}

export function profilePermissions(mode: PermissionMode = 'auto', ask?: PermissionHandler): PermissionHandler {
  if (mode === 'deny') return () => ({ kind: 'reject', feedback: 'Tools denied by a2swe session policy.' });
  if (mode === 'ask') {
    if (!ask) throw new Error('ask permission mode requires an interactive permission handler');
    return ask;
  }
  return (request, invocation) => {
    if (invocation.managedSettingsEnabled || request.managedApprovalRequired) {
      return { kind: 'reject', feedback: 'blocked_by_policy: automatic approval cannot override managed settings; use the native Copilot permission flow.' };
    }
    return approveAll(request, invocation);
  };
}

export function profileClient(runtime: ReturnType<typeof resolveRuntime>, plugins?: ClientPluginOptions): CopilotClientOptions {
  if (runtime.runtime !== 'copilot') throw new Error('Agency injects --session-id and cannot launch SDK --headless mode. Use npm run agency:copilot for Agency, or --cli with a Copilot executable for SDK sessions.');
  return {runtime:RuntimeConnection.forSpawnedStdio({...(runtime.cli?{path:runtime.cli,args:runtime.args}:{}),
    baseDirectory:runtime.baseDirectory,workingDirectory:runtime.workingDirectory}),mode:'coding-agent',
    github:{useLoggedInUser:true},observability:{logLevel:'error'},...(plugins ? { plugins } : {})};
}

export function profileSession(workingDirectory: string, onPermissionRequest: PermissionHandler,
  options: SessionProfileOptions = {}): CreateSessionOptions {
  return {workingDirectory,model:options.model,...(options.agent?{agents:{selected:options.agent}}:{}),
    enableConfigDiscovery:true,instructions:{onDemandDiscovery:true,skipCustomInstructions:false},
    skills:{enabled:true},state:{enableCrossSessionStore:true},hooks:{enableRepositoryHooks:true},
    mcp:{oauthTokenStorage:'persistent'},permissions:{onRequest:onPermissionRequest},
    ...(options.plugins ? { plugins: options.plugins } : {})};
}

export function pluginConfiguration(directories: readonly string[]): CopilotPluginConfiguration {
  const validated = directories.map((directory) => {
    if (typeof directory !== 'string' || !directory.trim() || !path.isAbsolute(directory)) {
      throw new Error('plugin directory must be an absolute non-empty path');
    }
    return path.resolve(directory);
  });
  return {
    client: { builtinDirectories: validated },
    session: { directories: validated }
  };
}

export async function deadline<Value>(operation: Promise<Value>, milliseconds: number): Promise<Value> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([operation, new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('copilot_operation_timeout')), milliseconds);
    })]);
  } finally { if (timer) clearTimeout(timer); }
}
