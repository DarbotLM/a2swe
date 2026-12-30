---
title: a2swe native desktop
description: Native Rust workspace and floating Copilot agent connected to a2swe through MCP.
---

This is the Tauri 3 CEF desktop shell for a2swe. The React UI is intentionally
not a standalone mock: it only displays projects, library entries, statuses,
messages, permissions, inputs, and tool events returned by the native Rust
bridge.

The shell follows Tauri's command/event IPC model:
[Calling Rust](https://v2.tauri.app/develop/calling-rust/),
[capabilities](https://v2.tauri.app/security/capabilities/), and the
[configuration reference](https://v2.tauri.app/reference/config/).

## Development

From the repository root:

```powershell
npm --prefix library/integrations/copilot ci
npm --prefix apps/desktop ci
npm --prefix apps/desktop run tauri:dev
```

The Rust process starts one Node child:

```text
<node> library/integrations/copilot/desktop.ts --workspace <selected workspace>
```

Node is resolved in this order:

1. The saved `nodePath` setting.
2. `A2SWE_NODE`.
3. `node` on `PATH`.

The default workspace is the repository root resolved from the Rust source
location. The workspace and optional Node path are persisted in the native app
config directory. The backend adapter is supplied by
`library/integrations/copilot/desktop.ts`; if it is missing, the shell starts
but reports the concrete bridge error and does not fabricate data.

## Protocol

The Rust bridge accepts only the methods listed in `src-tauri/src/main.rs`,
forwards newline-delimited JSON asynchronously, waits up to 45 seconds for control
replies (30 minutes for a core tool operation),
and emits backend events as `a2swe-bridge-event`. No arbitrary shell command is
exposed to the webview. Image previews use the scoped Rust `read_image`
command, limited to the selected workspace and 10 MB.

## FrameGen Studio

Choose a project, then **Studio → Video Tools**. The Rust host launches the
checkout's `library/integrations/framegen/app.py` on a private loopback route
using `.a2swe/speech315/python.exe`. Run `pwsh -File .\scripts\toolbox.ps1 -Step RenderDeps`
in the checkout to provision it. The same project keeps its session across tabs.
Switching projects, reconnecting or quitting closes the owned renderer tree.

Enable **Save renders to** before generating. The output picker lists saved
cuts in `renders/framegen`; select one and choose **Open in Media review**.
The Studio editor uses the same MP4. Saving is optional and does not publish
an approved release. Source uploads stay in the working session.

Open **Voice** to preview speech or analyze the audio between In and Out.
The Gen-Audio checkout defaults to the sibling `gen-audio` directory. Set
`GEN_AUDIO_HOME` to override it. See the
[Gen-Audio Windows guide](https://github.com/DarbotLM/gen-audio/blob/main/docs/WINGEN_AUDIO.md#framegen-voice-tools-on-windows) for
local model files, virtual environments and loopback services. The installer
does not bundle model weights. **Recheck local files** checks prerequisites.
Run the selected tool to confirm inference.

Keep scripts within 60 words and 320 characters. Use short sentences and
listen before exporting. Analysis accepts a selection of up to 30 seconds.
Word times and speaker intervals start at the selection's In point.
ECAPA compares the two halves of a clip and reports cosine similarity.
Use voiced material in both halves. This score cannot establish identity.

**LiveKit Voice** synthesizes through DLM Speech and sends the clip through
a temporary room on the local development server. The preview is the decoded
monitor track. With Nemotron installed, check the monitor transcript against
your script. No microphone or external meeting is used.

Generated and cleaned WAVs go to `renders/voice` in your project. **Use as
export audio** starts the chosen WAV at the beginning of the assembled cut,
trims it or fills remaining time with silence, and replaces the original audio
on export. The timeline video still plays its source audio.

In **Studio**, select a project video. Click the timeline and press Space to
play or pause. The arrow keys move one frame, or about one second with Shift.
Press I and O to set the first and last frames, A and E to jump to them,
X to clear the range, M to toggle a marker and Shift+L to loop.

In **Edit**, add ranges from the same source, reorder them and preview the
sequence. **Render MP4** uses the sequence when present and the selected
range otherwise. Edits and markers last until you switch sources or close
the project. Exports go to the project's `renders/framegen` folder. Choose
a new name for each export. The limit is 32 clips and ten minutes.
Use **Open Remotion** for the project or template composition.

The bridge needs FFmpeg and FFprobe on PATH or configured through
`FFMPEG_PATH` and `FFPROBE_PATH`. Studio and Media review use `media.previewUrl`
for MP4 playback, a seekable WebM proxy limited to 64 MiB and two minutes of
conversion time. The first open may take longer while FFmpeg prepares it. Downloads
and exports use the original video. Opening a review does not start playback.
Native navigation restores a minimized console; an explicit `review.play` can
start audio without a second click in CEF. Studio reports metadata, play,
pause and seek events to its own `review.state` without taking over Media review.
Timing uses the average frame rate.
For variable-rate footage, check audio sync and cut boundaries after export.

Paraphrase quotes without naming the speaker. Keep attribution in the source
records. Studio checks available captions in selected ranges for common English
attributions. Review spoken and burned-in text separately before publishing.
**Tools → Check signed catalog** contacts the companion catalog configured
in [DarbotLM/framegen](https://github.com/DarbotLM/framegen/tree/745bd19cbca2f4aebe329cec51928c5acbef807c)
and verifies its signature before displaying links.

## Production build

```powershell
npm run desktop:build
```

The root `desktop`, `desktop:build`, and `desktop:check` commands launch, package,
and compile the native app. The packaged host uses the configured checkout and
installed Node 26. It does not bundle model weights or private knowledge files.

## Shared agent and tools

New project needs only a prompt. The default is Auto creation of the domain SWE
agent and all eight presentation formats, including narrated video. Pro mode
expands optional sources, library context, voice, naming and output controls.
Guided mode uses ask permissions; Auto mode permits
the agent to run the full production workflow without per-tool prompts, subject
to managed policy. The core validates and persists the generation specification
before starting a project-scoped session.

Both windows display one SDK session, including streamed messages, tool activity,
pending permission prompts and user-input requests. The workspace-local session
receipt supports reconnect/resume. Stop cancels the SDK turn and active local
tool operations. The Tools tab invokes the same a2swe routes exposed through MCP.

Brand intake captures public URLs or company/product briefs. After capture,
Research and build with agent starts source-backed enrichment through the
existing core tools. A saved input is not falsely labeled a verified domain.

Private PDF collections and their derived assets remain local. The Library tab
previews extracted visuals and searches bounded text chunks with source pages.
