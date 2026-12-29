using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.Globalization;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Xml.Linq;
using A2swe.Codecs;
using A2swe.Pipeline;
using A2swe.Plugin.Copilot;
using A2swe.Plugin.Desktop;
using A2swe.Plugin.GenAudio;
using A2swe.Plugin.WinForms;
using A2swe.Plugin.WinGpu;
using A2swe.Plugin.Yumlog;
using A2swe.Protocol;
using A2swe.Runtime;

namespace A2swe.Plugin;

internal static class Program
{
    internal static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase, Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    internal static string Workspace = "", Project = "", Output = "";
    internal static readonly List<object> Checks = [];
    static async Task<int> Main(string[] args) {
        try {
            if (args.Length is 2 && args[0] == "--verify-authoring") {
                Console.WriteLine(PluginVerification.VerifyNativeAuthoring(Path.GetFullPath(args[1])).ToJsonString(JsonOptions));
                return 0;
            }
            if (args.Length is 1 && args[0] == "--describe-plugin") {
                Console.WriteLine(CreateManifest().ToJsonString(JsonOptions));
                return 0;
            }
            var a = new Dictionary<string, string>();
            for (int i = 0; i < args.Length; i += 2) {
                if (i + 1 >= args.Length) throw new Exception("Expected --workspace PATH --project ID");
                a.Add(args[i], args[i + 1]);
            }
            Workspace = Path.GetFullPath(a["--workspace"]);
            var id = a["--project"];
            if (!OperatingSystem.IsWindows()) throw new Exception("Native plugin requires Windows graphics");
            var result = a.TryGetValue("--author-job", out var job)
                ? await NativeAuthoring.RunJobAsync(Workspace, id, job,
                    a.GetValueOrDefault("--copilot-exe") ?? Environment.GetEnvironmentVariable("A2SWE_COPILOT_EXE") ??
                    throw new Exception("Native authoring requires --copilot-exe with the trusted native Copilot path"),
                    !a.TryGetValue("--author-only", out var only) || only != "true")
                : await ProduceExisting(id);
            Console.WriteLine(result.ToJsonString(JsonOptions));
            return 0;
        } catch (Exception e) {
            Console.Error.WriteLine(e.ToString());
            return 1;
        }
    }
    static async Task<JsonObject> ProduceExisting(string id)
    {
        Project = Scoped(Workspace, "projects/" + id);
        var result = await Produce(id);
        var media = Environment.GetEnvironmentVariable("GENAI_MEDIA_ROOT")?.Trim();
        if (string.IsNullOrEmpty(media)) return result;
        if (!Path.IsPathFullyQualified(media) || !Directory.Exists(media))
            throw new IOException("GENAI_MEDIA_ROOT must be an accessible absolute directory.");

        foreach (var (kind, relative) in new[] { ("audio", "audio/narration.wav"), ("video", "movie.mp4") })
        {
            var source = Scoped(Output, relative);
            var hash = Hash(source);
            var name = Path.GetFileNameWithoutExtension(source) + "-" + hash[..16] + Path.GetExtension(source);
            var destination = Scoped(media, $"{kind}/a2swe/{id}/{name}", false);
            Directory.CreateDirectory(Path.GetDirectoryName(destination)!);
            if (!File.Exists(destination)) File.Copy(source, destination);
            if (Hash(destination) != hash) throw new IOException($"Published {kind} failed verification.");
        }
        return result;
    }
    static JsonObject CreateManifest()
    {
        var manifest = new PluginManifest(
            PluginManifest.SchemaUri,
            PluginManifest.PluginType,
            PluginManifest.PluginVersion,
            typeof(Program).Assembly.GetName().Version?.ToString(3) ?? "unknown",
            "a2swe.plugin",
            "a2swe native plugin",
            "Open-source, agent-first native plugin runtime for desktop, Copilot, WinForms, Windows graphics, gen-audio, Yumlog, ACP, Activity protocol, and studio cards.",
            [
                new("agent-plugins", "1.0", "supported"),
                new("agent-client-protocol", "1", "supported"),
                new("activity-protocol", "1.0", "mapped"),
                new("yumlog-studio-card", "1.0", "supported")
            ],
            [
                new("a2swe.plugin.desktop", "Desktop agent bridge", ["project"], ["activity", "toolResult"], ["open", "invoke"]),
                new("a2swe.plugin.copilot", "Native Copilot authoring", ["brief", "sources"], ["canonicalProject"], ["author", "produce"]),
                new(WinFormsAdapter.HostKind, "WinForms native host adapter", ["activity"], ["viewport"], ["open", "close"]),
                new("a2swe.plugin.wingpu", "Windows native graphics and OCR-ready media", ["pages", "assets"], ["png", "jpeg", "pdf"], ["render"]),
                new("a2swe.plugin.genaudio", "Native gen-audio orchestration", ["script", "voice"], ["wav", "receipt"], ["synthesize", "normalize"]),
                new("a2swe.plugin.yumlog", "Yumlog studio card adapter", ["card"], ["viewport", "evidence"], ["render", "export"])
            ],
            [
                new("a2swe.plugin.desktop", "A2swe.Plugin.Desktop.dll", "net11.0", "adapter"),
                new("a2swe.plugin.copilot", "A2swe.Plugin.Copilot.dll", "net11.0", "capability"),
                new("a2swe.plugin.winforms", "A2swe.Plugin.WinForms.dll", "net11.0-windows", "adapter"),
                new("a2swe.plugin.wingpu", "A2swe.Plugin.WinGpu.dll", "net11.0-windows", "capability"),
                new("a2swe.plugin.genaudio", "A2swe.Plugin.GenAudio.dll", "net11.0", "capability"),
                new("a2swe.plugin.yumlog", "A2swe.Plugin.Yumlog.dll", "net11.0", "adapter"),
                new("a2swe.protocol", "A2swe.Protocol.dll", "net11.0", "protocol"),
                new("a2swe.pipeline", "A2swe.Pipeline.dll", "net11.0", "pipeline"),
                new("a2swe.runtime", "A2swe.Runtime.dll", "net11.0", "runtime"),
                new("a2swe.codecs", "A2swe.Codecs.dll", "net11.0", "codec")
            ],
            StudioCardAdapter.CreateDefaultCard(),
            DesktopAdapter.Runtime(Environment.ProcessPath ?? "A2swe.Plugin.exe"));
        return JsonSerializer.SerializeToNode(manifest, JsonOptions)!.AsObject();
    }
    internal static string Hash(string path) => NativeRuntime.Hash(path);
    internal static string HashBytes(byte[] bytes) => NativeRuntime.HashBytes(bytes);
    internal static JsonNode Read(string path) => NativeRuntime.Read(path);
    internal static string Text(JsonNode? n) => n?.GetValue<string>() ?? "";
    internal static JsonArray Array(JsonNode? n) => n as JsonArray ?? [];
    internal static string Canonical(JsonNode? n) => n switch { JsonObject o => "{" + string.Join(",", o.OrderBy(x => x.Key, StringComparer.Ordinal).Select(x => JsonSerializer.Serialize(x.Key) + ":" + Canonical(x.Value))) + "}", JsonArray a => "[" + string.Join(",", a.Select(Canonical)) + "]", null => "null", _ => n.ToJsonString(new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping }) };
    internal static string Digest(JsonNode n) => HashBytes(Encoding.UTF8.GetBytes(Canonical(n)));
    internal static string Scoped(string root, string relative, bool mustExist = true) => NativeRuntime.Scoped(root, relative, mustExist);
    internal static void WriteJson(string path, object value) => NativeRuntime.WriteJson(path, value, JsonOptions);
    internal static Task<string> Run(string exe, IEnumerable<string> arguments, int seconds = 180) => NativeRuntime.Run(exe, arguments, seconds);
    internal static string Tool(string name, string env) => Environment.GetEnvironmentVariable(env) ?? name;
    internal static string Escape(string text) => System.Net.WebUtility.HtmlEncode(text);
    static async Task<JsonObject> Produce(string id)
    {
        var domain = Read(Scoped(Project, "canonical/domain-pack.json")); var content = Read(Scoped(Project, "canonical/content-ir.json")); var render = Read(Scoped(Project, "canonical/render-spec.json")); var approval = Read(Scoped(Project, "canonical/approval-manifest.json"));
        var dd = Digest(domain); var cd = Digest(content); if (Text(content["domainDigest"]) != dd || Text(render["contentDigest"]) != cd || Text(approval["domainDigest"]) != dd || Text(approval["contentDigest"]) != cd) throw new Exception("Canonical/approval digest binding failed");
        var evidence = Array(domain["evidence"]).ToDictionary(x => Text(x!["evidenceId"]), x => x!); var sources = Array(domain["sources"]).ToDictionary(x => Text(x!["sourceId"]), x => x!);
        foreach (var e in evidence.Values) { if (!sources.TryGetValue(Text(e["sourceId"]), out var source) || Text(e["sourceDigest"]) != Text(source["contentHash"]) || Text(e["quoteDigest"]) != HashBytes(Encoding.UTF8.GetBytes(Text(e["quote"])))) throw new Exception("Evidence source/quote binding failed"); }
        foreach (var claim in Array(content["claims"])) { if (Array(claim!["evidenceIds"]).Count == 0 || Array(claim["evidenceIds"]).Any(e => !evidence.ContainsKey(Text(e)))) throw new Exception("Claim lacks bound evidence"); }
        var assets = VerifyAssets(content, approval);
        var font = Scoped(Workspace, "template/public/fonts/NotoSansSC.ttf"); if (!File.Exists(font)) throw new Exception("Licensed shipped font absent");
        var assembly = Assembly.GetExecutingAssembly();
        var producer = GenAudioRuntime.ReadSpeechProducer();
        var runtimeDependencies = new[] { "library/assets/speech/models.json", "library/assets/speech/voice-profiles.json", "template/scripts/speech_runtime.py", "template/speech-sources.json", "template/public/fonts/LICENSE.md" }.Select(relative => new { path = relative, sha256 = Hash(Scoped(Workspace, relative)) }).ToArray();
        var requestPath = Scoped(Project, "canonical/generation-request.json", false); var mediaPlan = MediaPlan.Resolve(Workspace, File.Exists(requestPath) ? Read(requestPath) : null);
        var identity = HashBytes(Encoding.UTF8.GetBytes(mediaPlan.Identity + cd + dd + Digest(render) + Digest(approval) + Hash(font) + HashBytes(Encoding.UTF8.GetBytes(producer)) + assembly.ManifestModule.ModuleVersionId + JsonSerializer.Serialize(runtimeDependencies)));
        var finalOutput = Scoped(Project, "qc/native-plugin/" + identity[..20], false); Directory.CreateDirectory(Path.GetDirectoryName(finalOutput)!); using var runLock = await AcquireRunLock(Scoped(Project,"qc/native-plugin/"+identity[..20]+".lock",false)); Output=finalOutput; if (File.Exists(Path.Combine(Output, "manifest.json"))) { var existing = Read(Path.Combine(Output, "manifest.json")); if (Text(existing["runId"]) != identity || Text(existing["contentDigest"]) != cd || Text(existing["domainDigest"]) != dd) throw new Exception("Cached native manifest binding failed"); foreach (var required in new[] { "presentation.pptx", "document.docx", "document.pdf", "index.html", "deck.json", "poster.png", "poster.jpg", "movie.mp4" }) if (!Array(existing["files"]).Any(f => Text(f!["path"]) == required)) throw new Exception("Cached native primary missing from receipt"); foreach (var f in Array(existing["files"])) { if (Hash(Scoped(Output, Text(f!["path"]))) != Text(f["sha256"])) throw new Exception("Cached native output mutated"); } existing["cached"] = true; return (JsonObject)existing; }
        if (Directory.Exists(finalOutput)) throw new Exception("Incomplete native final output exists; retain it and inspect failure before rerun"); Output=finalOutput+".stage-"+Guid.NewGuid().ToString("N"); Directory.CreateDirectory(Output); Directory.CreateDirectory(Path.Combine(Output, "source")); Directory.CreateDirectory(Path.Combine(Output, "pages")); Directory.CreateDirectory(Path.Combine(Output, "audio"));
        foreach (var file in new[] { "domain-pack.json", "content-ir.json", "render-spec.json", "approval-manifest.json" }) File.Copy(Scoped(Project, "canonical/" + file), Path.Combine(Output, "source", file));
        File.Copy(font, Path.Combine(Output, "source", "NotoSansSC.ttf")); var license = Scoped(Workspace, "template/public/fonts/LICENSE.md"); File.Copy(license, Path.Combine(Output, "source", "OFL-NotoSansSC.txt"));
        var frozenAssets=new Dictionary<string,Asset>(); foreach (var asset in assets.Values) { var target = Path.Combine(Output, "source", "assets", asset.Id); Directory.CreateDirectory(target); var frozen=Path.Combine(target,Path.GetFileName(asset.Path)); File.Copy(asset.Path,frozen); var expected=Array(content["assets"]).Single(a=>Text(a!["assetId"])==asset.Id)!; if(Hash(frozen)!=Text(expected["digest"]))throw new Exception("Asset changed while freezing source"); frozenAssets.Add(asset.Id,new(asset.Id,frozen)); } assets=frozenAssets; foreach(var pair in new[]{("domain-pack.json",dd),("content-ir.json",cd),("render-spec.json",Digest(render)),("approval-manifest.json",Digest(approval))})if(Digest(Read(Path.Combine(Output,"source",pair.Item1)))!=pair.Item2)throw new Exception("Canonical inputs changed while freezing source");
        var title = Text(content["title"]); var pages = new List<Page> { new(title, Text(content["summary"]), Text(content["decision"]), [], []) };
        foreach (var section in Array(content["sections"])) { var s = section!; var refs = Array(s["claimIds"]).Select(Text).ToArray(); var selected = Array(s["assetIds"]).Select(Text).FirstOrDefault(); pages.Add(new(Text(s["title"]), Text(s["body"]), Text(s["speakerNotes"]), refs, refs.SelectMany(c => Array(content["claims"]).Where(cl => Text(cl!["claimId"]) == c).SelectMany(cl => Array(cl!["evidenceIds"]))).Select(e => Text(evidence[Text(e)]["sourceId"])).Distinct().ToArray(), selected != null && assets.TryGetValue(selected, out var asset) ? asset.Path : null)); }
        if (pages.Count < 2) throw new Exception("Substantive canonical sections required");
        A2swe.Plugin.Copilot.NativeAuthoring.CheckVideoCopy(Text(content["voice"]?["narration"]));
        foreach (var page in pages) {
            A2swe.Plugin.Copilot.NativeAuthoring.CheckVideoCopy(page.Title);
            A2swe.Plugin.Copilot.NativeAuthoring.CheckVideoCopy(page.Body);
        }
        var originalPages = pages.ToArray();
        foreach (var claim in Array(content["claims"])) pages.Add(new("Evidence · " + Text(claim!["claimId"]), Text(claim["text"]), string.Join("\n\n", Array(claim["evidenceIds"]).Select(e => { var v = evidence[Text(e)]; return Text(v["quote"]) + "\n" + Text(v["locator"]); })), [Text(claim["claimId"])], Array(claim["evidenceIds"]).Select(e => Text(evidence[Text(e)]["sourceId"])).Distinct().ToArray()));
        foreach (var source in sources.Values) pages.Add(new("Source · " + Text(source["sourceId"]), Text(source["title"]) + "\n\n" + Text(source["canonicalUrl"]), "Source content SHA256: " + Text(source["contentHash"]), [], [Text(source["sourceId"])]));
        var nativeTheme = NativeTheme.Read(render["theme"], Text(content["distribution"]) == "internal"); using var graphics = new NativeGraphics(font, nativeTheme); pages = graphics.Paginate(pages); for (int i = 0; i < pages.Count; i++) graphics.Render(pages[i], Path.Combine(Output, "pages", $"{i + 1:000}.png"), i + 1, pages.Count);
        using (var image = Image.FromFile(Path.Combine(Output, "pages", "001.png"))) image.Save(Path.Combine(Output, "poster.jpg"), ImageFormat.Jpeg); File.Copy(Path.Combine(Output, "pages", "001.png"), Path.Combine(Output, "poster.png"));
        WriteJson(Path.Combine(Output, "scene-notes.json"), pages.Select(p => new { p.Title, p.Body, p.Notes, p.ClaimIds, p.Sources, asset = p.AssetPath == null ? null : CopiedAsset(p, assets) })); WriteJson(Path.Combine(Output, "deck.json"), new JsonObject{["$schema"]="https://darbotlm.github.io/adaptive-slide/schemas/deck.schema.json",["type"]="AdaptiveDeck",["version"]="1.0",["metadata"]=JsonSerializer.SerializeToNode(new{title,author="a2swe-native",description=Text(content["summary"]),contentDigest=cd}),["defaults"]=JsonSerializer.SerializeToNode(new{layout="stack",transition="fade",padding="large"}),["slides"]=JsonSerializer.SerializeToNode(pages.Select((p,i)=>DeckCard(p,i,assets)))});
        var html = "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><title>" + Escape(title) + "</title><style>body{font:20px system-ui;max-width:76ch;margin:3rem auto;padding:1rem;line-height:1.6}article{border-top:1px solid #bbb;margin:3rem 0}pre{white-space:pre-wrap}</style><h1>" + Escape(title) + "</h1><p>Native canonical plugin review. No release promotion or editorial approval implied.</p><a href=\"movie.mp4\">Play sibling movie</a>" + string.Join("", pages.Select(p => "<article><h2>" + Escape(p.Title) + "</h2><pre>" + Escape(p.Body) + "</pre>" + (p.AssetPath == null ? "" : "<img style=\"max-width:100%\" alt=\"Approved original asset\" src=\"" + Escape(CopiedAsset(p, assets)) + "\">") + "<details><summary>Editable shot notes and citations</summary><pre>" + Escape(p.Notes + "\n" + string.Join(", ", p.Sources)) + "</pre></details></article>")) + "</html>"; html = html.Replace("</style>", nativeTheme.Style + "</style>"); File.WriteAllText(Path.Combine(Output, "index.html"), html);
        Office.WritePptx(Path.Combine(Output, "presentation.pptx"), pages, title, sources, nativeTheme); Office.WriteDocx(Path.Combine(Output, "document.docx"), pages, title, sources); Checks.Add(NativeGraphics.Pdf(Path.Combine(Output, "document.pdf"), Directory.GetFiles(Path.Combine(Output, "pages"), "*.png").Order().ToArray()));
        var narration = Text(content["voice"]?["narration"]); if (string.IsNullOrWhiteSpace(narration)) throw new Exception("Explicit canonical voice.narration required; native worker does not invent script"); var resolvedVoice = NativeVoice.Resolve(content["voice"], Read(Scoped(Workspace, "library/assets/speech/voice-profiles.json"))); var profile = resolvedVoice.ProfileId; var speed = resolvedVoice.Speed;
        var paragraphs = narration.Split(["\r\n\r\n", "\n\n"], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries); if (paragraphs.Length != originalPages.Length) throw new Exception("Native canonical movie requires one authored narration paragraph for the summary and each canonical section; no scene mapping is inferred"); var speechJob = new { voiceId = profile, speed, pronunciations = content["voice"]?["pronunciations"], segments = paragraphs.Select((text, i) => new { text, sceneIndex = i }) };
        var speechFile = Path.Combine(Output, "source", "genaudio-speech.py"); File.WriteAllText(speechFile, producer, new UTF8Encoding(false)); var jobFile = Path.Combine(Output, "audio", "speech-job.json"); WriteJson(jobFile, speechJob); var raw = Path.Combine(Output, "audio", "raw.wav"); var python = Environment.GetEnvironmentVariable("A2SWE_PYTHON") ?? Scoped(Workspace, ".a2swe/speech315/python.exe"); await Run(python, [speechFile, Workspace, jobFile, raw], 600); var receipt = Read(raw + ".json"); if (Array(receipt["actualMisakiCalls"]).Count == 0 || Array(receipt["actualInferenceCalls"]).Count == 0 || Text(receipt["rawAudioSha256"]) != Hash(raw)) throw new Exception("Speech inference receipt verification failed");
        var ffmpeg = Tool("ffmpeg", "FFMPEG_PATH"); var ffprobe = Tool("ffprobe", "FFPROBE_PATH"); var audio = Path.Combine(Output, "audio", "narration.wav"); await Run(ffmpeg, ["-v", "error", "-nostdin", "-y", "-i", raw, "-af", mediaPlan.Loudnorm, "-ar", mediaPlan.SampleRate.ToString(CultureInfo.InvariantCulture), "-ac", mediaPlan.Channels.ToString(CultureInfo.InvariantCulture), "-c:a", "pcm_s16le", audio]);
        var loudnessLog = await Run(ffmpeg, ["-hide_banner", "-nostdin", "-i", audio, "-af", mediaPlan.Loudnorm + ":print_format=json", "-f", "null", "-"]);
        var measured = JsonNode.Parse(loudnessLog[loudnessLog.LastIndexOf('{')..(loudnessLog.LastIndexOf('}')+1)])!;
        var integrated = double.Parse(Text(measured["input_i"]), CultureInfo.InvariantCulture);
        var truePeak = double.Parse(Text(measured["input_tp"]), CultureInfo.InvariantCulture);
        if (!double.IsFinite(integrated) || Math.Abs(integrated - mediaPlan.TargetLufs) > 1.5 || !double.IsFinite(truePeak) || truePeak > mediaPlan.TruePeakCeiling + 0.5)
            throw new Exception("Native measured narration loudness/true-peak acceptance failed");
        WriteJson(Path.Combine(Output, "audio", "normalization-receipt.json"), new { inputSha256 = Hash(raw), outputSha256 = Hash(audio), filter = mediaPlan.Loudnorm, audioProfile = mediaPlan.Audio["id"]!.GetValue<string>(), measured, accepted=true, sampleRate = mediaPlan.SampleRate, channels = mediaPlan.Channels, ffmpegVersion = (await Run(ffmpeg, ["-version"])).Split('\n')[0] });
        var movieFile = await Movie(graphics, originalPages, receipt, audio, ffmpeg, ffprobe, mediaPlan);
        await Review(mediaPlan, movieFile, receipt, python);
        VerifyOffice(Path.Combine(Output, "presentation.pptx"), "ppt/slides/slide1.xml"); VerifyOffice(Path.Combine(Output, "document.docx"), "word/document.xml"); using (var img = Image.FromFile(Path.Combine(Output, "poster.png"))) { if (img.Width != 1920 || img.Height != 1080) throw new Exception("Poster dimensions wrong"); }
        foreach(var dependency in runtimeDependencies)if(Hash(Scoped(Workspace,dependency.path))!=dependency.sha256)throw new Exception("Runtime inputs changed during plugin execution"); var fileRecords = Directory.GetFiles(Output, "*", SearchOption.AllDirectories).Where(f => !f.EndsWith("manifest.json")).Order().Select(f => new { path = Path.GetRelativePath(Output, f).Replace('\\', '/'), sha256 = Hash(f), bytes = new FileInfo(f).Length }).ToArray();
        var result = JsonSerializer.SerializeToNode(new { schemaVersion = "2.0.0", engine = "a2swe-plugin-windows-1", fullSchemaValidation = false, theme = nativeTheme, projectId = id, contentDigest = cd, domainDigest = dd, outputRoot = finalOutput, runId = identity, certifiedRelease = false, promoted = false, cached = false, primaryFormats = new[] { "pptx", "docx", "pdf", "html", "adaptiveDeck", "png", "jpeg", "mp4" }, checks = Checks, runtimeDependencies, font = new { path = "source/NotoSansSC.ttf", sha256 = Hash(font), license = "SIL Open Font License 1.1" }, producerModuleVersion = assembly.ManifestModule.ModuleVersionId, files = fileRecords, voiceReceipt = "audio/raw.wav.json", captionAlignment = "measured utterance with proportional caption chunks; not forced word alignment", limitations = new[] { "Native canonical plugin engine; no Bob character rig or Remotion scene execution.", "PDF pages are faithful native raster renderings; PPTX/DOCX text and notes remain editable.", "Approval digests and asset approval are checked; new native outputs require separate editorial review." } }, JsonOptions)!.AsObject(); File.WriteAllText(Path.Combine(Output, "manifest.json"), result.ToJsonString(JsonOptions)); Directory.Move(Output,finalOutput); Output=finalOutput; return result;
    }
    static async Task<FileStream> AcquireRunLock(string path) {
        var started=Stopwatch.StartNew();
        while(true) {
            try{return new FileStream(path,FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);}
            catch(IOException e) when ((e.HResult & 0xffff) is 32 or 33) {
                if(started.Elapsed>TimeSpan.FromMinutes(10))throw new Exception("Native run remains active; no partial package is exposed");
                await Task.Delay(250);
            }
        }
    }
    internal record Asset(string Id, string Path);
    static Dictionary<string, Asset> VerifyAssets(JsonNode content, JsonNode approval) { var output = new Dictionary<string, Asset>(); foreach (var a in Array(content["assets"])) { var id = Text(a!["assetId"]); var selected = Array(approval["selectedAssets"]).SingleOrDefault(x => Text(x!["assetId"]) == id && Text(x["status"]) == "approved" && Text(x["assetDigest"]) == Text(a["digest"])); if (selected == null) throw new Exception("Asset lacks bound explicit approval: " + id); var bundle = Scoped(Project, "canonical/assets/" + id); var m = Read(Scoped(bundle, "manifest.json")); if (Text(m["artifactDigest"]) != Text(a["digest"])) throw new Exception("Asset binding failed"); string? chosen = null; foreach (var file in Array(m["files"])) { var path = Scoped(bundle, Text(file!["path"])); if (Hash(path) != Text(file["digest"]) || new FileInfo(path).Length != file["byteSize"]!.GetValue<long>()) throw new Exception("Asset file mutated"); if (Hash(path) == Text(a["digest"])) chosen = path; } if (chosen == null) throw new Exception("Asset artifact missing"); if (!new[] { ".png", ".jpg", ".jpeg", ".bmp" }.Contains(Path.GetExtension(chosen).ToLowerInvariant())) throw new Exception("Native approved asset renderer currently supports PNG/JPEG/BMP only; rasterize and approve editable vector source separately"); output.Add(id, new(id, chosen)); } return output; }
    static void VerifyOffice(string path, string entry) { using var zip = ZipFile.OpenRead(path); if (zip.GetEntry(entry) == null) throw new Exception("Office primary XML absent"); foreach (var e in zip.Entries.Where(e => e.FullName.EndsWith(".xml") || e.FullName.EndsWith(".rels"))) { using var stream = e.Open(); XDocument.Load(stream); } Checks.Add(new { kind = "ooxml-parse", path = Path.GetFileName(path), passed = true }); }
    static async Task<string> Movie(NativeGraphics graphics, Page[] pages, JsonNode receipt, string audio, string ffmpeg, string ffprobe, MediaPlan plan)
    {
        // Scene frames stay 1920x1080 and caption-free; the media pipeline fits them to its geometry and burns its caption style at delivery resolution.
        var frames = Path.Combine(Output, "video-frames"); Directory.CreateDirectory(frames); var concat = new StringBuilder(); var vtt = new StringBuilder("WEBVTT\n\n"); var srt = new StringBuilder(); var cues = new List<object>(); int index = 0; double previous = 0; var duration = receipt["durationSeconds"]!.GetValue<double>(); var rendered = new Dictionary<int, string>(); var narrationText = new List<string>(); string lastFrame = "";
        foreach (var s in Array(receipt["segments"])) { double start = s!["startSeconds"]!.GetValue<double>(); double end = s["endSeconds"]!.GetValue<double>(); var text = Text(s["text"]); narrationText.Add(text); var chunks = plan.CaptionChunks(text); var scene = Math.Clamp(s["sceneIndex"]!.GetValue<int>(), 0, pages.Length - 1); if (!rendered.TryGetValue(scene, out var frame)) { frame = Path.Combine(frames, $"scene-{scene:0000}.png"); graphics.Render(pages[scene], frame, scene + 1, pages.Length); rendered[scene] = frame; }
            for (int c = 0; c < chunks.Count; c++) { double begin = c == 0 ? previous : start + (end - start) * c / chunks.Count; double finish = c == chunks.Count - 1 ? end : start + (end - start) * (c + 1) / chunks.Count; if (finish <= begin) throw new Exception("Invalid caption timing"); var cueText = string.Join("\n", chunks[c]); concat.AppendLine("file '" + Path.GetFileName(frame) + "'"); concat.AppendLine("duration " + (finish - begin).ToString("F6", CultureInfo.InvariantCulture)); vtt.AppendLine($"{index + 1}\n{Time(begin)} --> {Time(finish)}\n{cueText}\n"); srt.AppendLine($"{index + 1}\n{Time(begin).Replace('.', ',')} --> {Time(finish).Replace('.', ',')}\n{cueText}\n"); cues.Add(new { startSeconds = begin, endSeconds = finish, text = cueText, sourceSegment = scene, sceneIndex = scene, intentionalHold = "Evidence-led static canonical scene" }); previous = finish; lastFrame = frame; index++; } }
        if (index == 0) throw new Exception("No measured captions"); var tail = duration - previous; if (tail > 0) concat.AppendLine("file '" + Path.GetFileName(lastFrame) + "'\nduration " + tail.ToString("F6", CultureInfo.InvariantCulture)); concat.AppendLine("file '" + Path.GetFileName(lastFrame) + "'"); File.WriteAllText(Path.Combine(frames, "frames.txt"), concat.ToString()); File.WriteAllText(Path.Combine(Output, "captions.vtt"), vtt.ToString()); File.WriteAllText(Path.Combine(Output, "captions.srt"), srt.ToString(), new UTF8Encoding(false)); WriteJson(Path.Combine(Output, "caption-cues.json"), cues);
        Directory.CreateDirectory(Path.Combine(Output, "review")); File.WriteAllText(Path.Combine(Output, "review", "reference.txt"), string.Join("\n\n", narrationText), new UTF8Encoding(false));
        var srtFilter = plan.Caption is null ? null : "'" + Path.Combine(Output, "captions.srt").Replace('\\', '/').Replace(":", "\\:").Replace("'", "\\'") + "'";
        var movie = Path.Combine(Output, "movie.mp4"); string[] args = ["-v", "error", "-nostdin", "-y", "-f", "concat", "-safe", "1", "-i", Path.Combine(frames, "frames.txt"), "-i", audio, "-vf", plan.VideoFilter(srtFilter), "-r", plan.Rate, .. plan.VideoArgs(), "-threads", "2", .. plan.AudioArgs(), "-t", duration.ToString("F6", CultureInfo.InvariantCulture), "-movflags", "+faststart", movie];
        await Run(ffmpeg, args, 900);
        var probeText = await Run(ffprobe, ["-v", "error", "-show_streams", "-show_format", "-of", "json", movie]); var probe = JsonNode.Parse(probeText.Trim())!; var streams = Array(probe["streams"]); var video = streams.Single(s => Text(s!["codec_type"]) == "video")!; var sound = streams.Single(s => Text(s!["codec_type"]) == "audio")!;
        if (Text(video["codec_name"]) != Text(plan.Video["codec"]) || video["width"]!.GetValue<int>() != plan.Width || video["height"]!.GetValue<int>() != plan.Height || Text(video["r_frame_rate"]) != plan.Rate || Text(sound["codec_name"]) != "aac" || Text(sound["sample_rate"]) != plan.SampleRate.ToString(CultureInfo.InvariantCulture) || sound["channels"]!.GetValue<int>() != plan.Channels) throw new Exception("Native MP4 stream acceptance failed against media pipeline " + plan.PipelineId);
        await Run(ffmpeg, ["-v", "error", "-nostdin", "-i", movie, "-f", "null", "-"], 900); WriteJson(Path.Combine(Output, "video-acceptance.json"), new { passed = true, fullDecode = true, probe, cueCount = cues.Count, mediaPlan = plan.Describe(), intentionalStaticCanonicalScenes = true }); Checks.Add(new { kind = "mp4-full-decode-streams-media-pipeline", pipeline = plan.PipelineId, passed = true });
        // Keep editable pages and timed cue metadata; discard only our reproducible intermediate movie frames.
        Directory.Delete(frames, true);
        return movie;
    }
    /// <summary>The run ends with the pipeline's media-review: FFmpeg measurement, faster-whisper ASR WER against the narration, captions and loudness.</summary>
    static async Task Review(MediaPlan plan, string movie, JsonNode receipt, string speechPython)
    {
        var node = Tool("node", "A2SWE_NODE"); var asrPython = Environment.GetEnvironmentVariable("A2SWE_ASR_PYTHON") ?? speechPython;
        var target = plan.TargetSeconds ?? receipt["durationSeconds"]!.GetValue<double>();
        var start = new ProcessStartInfo(node) { UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true, CreateNoWindow = true };
        foreach (var argument in new[] { Scoped(Workspace, "packages/core/src/cli.ts"), "media-review", "--file", movie, "--pipeline", plan.PipelineId, "--review-workflow", plan.ReviewWorkflow,
            "--target-seconds", target.ToString("R", CultureInfo.InvariantCulture), "--reference", Path.Combine(Output, "review", "reference.txt"), "--asr-python", asrPython, "--audio-profile", plan.Audio["id"]!.GetValue<string>() }) start.ArgumentList.Add(argument);
        if (plan.Caption is not null) { start.ArgumentList.Add("--captions"); start.ArgumentList.Add(Path.Combine(Output, "captions.srt")); start.ArgumentList.Add("--caption-style"); start.ArgumentList.Add(plan.Caption["id"]!.GetValue<string>()); }
        start.Environment["PYTHONUTF8"] = "1"; start.Environment["HF_HUB_OFFLINE"] = "1"; start.WorkingDirectory = Workspace;
        using var process = Process.Start(start) ?? throw new Exception("Media review requires Node.js (A2SWE_NODE or node on PATH)");
        var stdout = process.StandardOutput.ReadToEndAsync(); var stderr = process.StandardError.ReadToEndAsync();
        using (var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(20))) { try { await process.WaitForExitAsync(timeout.Token); } catch { process.Kill(true); throw new TimeoutException("Media review timed out"); } }
        var output = (await stdout).Trim(); var error = await stderr;
        JsonNode? report = null; try { report = output.Length > 0 ? JsonNode.Parse(output) : null; } catch (JsonException) { }
        if (report is null) { File.WriteAllText(Path.Combine(Output, "review", "media-review-error.log"), error + output); throw new Exception("Media review did not produce a report: " + error.Trim()); }
        File.WriteAllText(Path.Combine(Output, "media-review.json"), report.ToJsonString(JsonOptions), new UTF8Encoding(false));
        var passed = report["passed"]?.GetValue<bool>() == true; Checks.Add(new { kind = "media-review", workflow = plan.ReviewWorkflow, passed });
        if (!passed) throw new Exception($"Media review {plan.ReviewWorkflow} failed; inspect media-review.json in the retained stage output");
    }
    static string CopiedAsset(Page p, Dictionary<string, Asset> assets) { var asset = assets.Values.Single(a => a.Path == p.AssetPath); return "source/assets/" + asset.Id + "/" + Path.GetFileName(asset.Path); }
    static object DeckCard(Page p, int i, Dictionary<string, Asset> assets) { var body = new List<object> { new { type = "Tile.Text", text = p.Title, style="heading", weight="bolder" }, new { type = "Tile.Text", text = p.Body, style="body" } }; if (p.AssetPath != null) body.Add(new { type = "Tile.Image", url = CopiedAsset(p, assets), altText = "Approved original asset", size = "stretch" }); return new { id = $"scene-{i + 1}", type = "AdaptiveSlide", title=p.Title, layout=new{mode="stack",gap="large"}, body, notes = p.Notes+"\nClaims: "+string.Join(", ",p.ClaimIds)+"\nSources: "+string.Join(", ",p.Sources) }; }
    static string Time(double s) => TimeSpan.FromSeconds(s).ToString(@"hh\:mm\:ss\.fff", CultureInfo.InvariantCulture);
}
