namespace A2swe.Plugin.Yumlog

open A2swe.Protocol

module StudioCardAdapter =
    let CreateDefaultCard () =
        StudioCardBinding(
            "a2swe:///schemas/plugin-1.0.schema.json",
            "A2swePluginCard",
            "1.0",
            "studio",
            [| "compact"; "studio"; "wide" |],
            StudioCardFront("a2swe plugin", "Native agent plugin runtime"),
            StudioCardBack("Contract", "a2swe:///schemas/plugin-1.0.schema.json"),
            [| "front"; "back" |],
            [|
                StudioCardTab("pipeline", "Pipeline", "plugin-pipeline", [| "run"; "inspect" |])
                StudioCardTab("copilot", "Copilot", "agent-client-protocol", [| "author"; "prompt" |])
                StudioCardTab("media", "Media", "native-media", [| "render"; "transcribe" |])
                StudioCardTab("runtime", "Runtime", "runtime-observability", [| "status"; "events" |])
                StudioCardTab("settings", "Settings", "local-configuration", [| "configure" |])
            |],
            StudioCardRefresh("plugin.status", 1000),
            [| "open"; "inspect"; "download" |])
