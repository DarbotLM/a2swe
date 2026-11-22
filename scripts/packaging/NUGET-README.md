# A2swe.Plugin

The open-source native .NET 11 plugin SDK for the a2swe agent-first runtime.

## Included native assemblies

- `A2swe.Protocol` — ACP, Agent Plugins 1.0, Activity protocol, and `AgentClient`.
- `A2swe.Runtime`, `A2swe.Pipeline`, and `A2swe.Codecs`.
- `A2swe.Plugin.Desktop`, `Copilot`, `WinForms`, `WinGpu`, `GenAudio`, and the native F# `Yumlog` adapter.
- The matching `a2swe` desktop executable and `A2swe.Plugin.exe` worker.
- `FSharp.Core` is carried locally in both portable and Windows asset groups, so offline restore remains self-contained.
- Every versioned contract in `packages/core/schemas`, including `plugin-1.0.schema.json`.

## Install and connect

```powershell
dotnet add package A2swe.Plugin --version <release-version> --source D:\A2sweFeed
```

```csharp
using A2swe.Protocol;

await using var client = await AgentClient.ConnectAsync(cancellationToken: cancellation.Token);
var tools = await client.ListToolsAsync(cancellation.Token);
```

The package targets `net11.0-windows` because it includes the self-contained Windows plugin and
WinForms/WinGpu adapters. Protocol payloads remain standard JSON and the runtime transport remains
authenticated loopback ACP with Agent Plugins 1.0 and Activity envelopes.

`A2sweDesktopExecutable`, `A2swePluginExecutable`, `A2sweReleaseManifest`, and
`A2sweSchemaDirectory` expose the packaged executables and contracts to consumers.
