using System.Globalization;
using System.Text;
using System.Text.Json.Nodes;

namespace A2swe.Plugin;

/// <summary>
/// The request's media pipeline resolved from library/media-presets.json (the same catalog media-presets.ts validates).
/// The native worker renders, encodes and captions with it and ends with the pipeline's media-review workflow.
/// </summary>
internal sealed record MediaPlan(string PipelineId, int Width, int Height, int FpsNumerator, int FpsDenominator,
    JsonNode Video, JsonNode Audio, int SampleRate, int Channels, JsonNode? Caption, string ReviewWorkflow, double? TargetSeconds, string CatalogSha256)
{
    static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;
    static string Text(JsonNode? n) => n?.GetValue<string>() ?? "";
    static JsonNode Find(JsonNode catalog, string group, string id) =>
        (catalog[group] as JsonArray ?? []).SingleOrDefault(item => Text(item!["id"]) == id) ?? throw new Exception($"Unknown media preset {group} {id}");

    public static MediaPlan Resolve(string workspace, JsonNode? request)
    {
        var catalogPath = Path.Combine(workspace, "library", "media-presets.json");
        var catalog = JsonNode.Parse(File.ReadAllText(catalogPath))!;
        var pipelineId = request?["mediaPipeline"] is JsonNode chosen ? Text(chosen) : Text(catalog["defaults"]!["pipeline"]);
        var pipeline = Find(catalog, "pipelinePresets", pipelineId);
        JsonNode? Stage(string name) => (pipeline["stages"] as JsonArray ?? []).SingleOrDefault(s => Text(s!["stage"]) == name);
        var render = Stage("render") ?? throw new Exception($"Native worker produces video; media pipeline {pipelineId} has no render stage");
        var encode = Stage("encode")!;
        var resolution = Find(catalog, "resolutionPresets", Text(render["resolution"]));
        var rate = Find(catalog, "frameRatePresets", Text(render["frameRate"]));
        var audio = Find(catalog, "audioProfiles", Text(encode["audioProfile"]));
        if (Text(audio["codec"]) != "aac") throw new Exception("Native MP4 delivery needs an aac audio profile");
        var delivery = Find(catalog, "audioPresets", Text(audio["delivery"]));
        var caption = encode["captionStyle"] is JsonNode style ? Find(catalog, "captionStyles", Text(style)) : null;
        // An explicit narrative duration target is reviewed as requested; otherwise the movie is reviewed against its own narration length.
        var target = request?["narrativeVariants"]?["durationTargetSeconds"] is JsonValue value && request["narrativeVariants"]?["enabled"]?.GetValue<bool>() == true
            ? value.GetValue<double>() : (double?)null;
        return new(pipelineId, resolution["width"]!.GetValue<int>(), resolution["height"]!.GetValue<int>(), rate["numerator"]!.GetValue<int>(), rate["denominator"]!.GetValue<int>(),
            Find(catalog, "videoProfiles", Text(encode["videoProfile"])), audio, delivery["sampleRate"]!.GetValue<int>(), delivery["channels"]!.GetValue<int>(), caption,
            Text(Stage("review")!["workflow"]), target, Program.Hash(catalogPath));
    }

    public string Rate => $"{FpsNumerator}/{FpsDenominator}";
    public string Loudnorm => string.Format(Invariant, "loudnorm=I={0}:TP={1}:LRA={2}", Audio["integratedLufs"]!.GetValue<double>(), Audio["truePeakDbtp"]!.GetValue<double>(), Audio["loudnessRangeLu"]!.GetValue<double>());
    public double TargetLufs => Audio["integratedLufs"]!.GetValue<double>();
    public double TruePeakCeiling => Audio["truePeakDbtp"]!.GetValue<double>();
    public string Identity => string.Join("|", PipelineId, CatalogSha256);

    public string[] VideoArgs()
    {
        var args = new List<string> { "-c:v", Text(Video["encoder"]), "-preset", Text(Video["preset"]), "-crf", Video["crf"]!.GetValue<int>().ToString(Invariant),
            "-maxrate", Video["maxBitrateKbps"]!.GetValue<int>().ToString(Invariant) + "k", "-bufsize", Video["bufferKbps"]!.GetValue<int>().ToString(Invariant) + "k", "-pix_fmt", Text(Video["pixelFormat"]) };
        if (Video["tag"] is JsonNode tag) args.AddRange(["-tag:v", Text(tag)]);
        if (Video["profile"] is JsonNode profile) args.AddRange(["-profile:v", Text(profile)]);
        return [.. args];
    }
    public string[] AudioArgs() => ["-c:a", "aac", "-b:a", Audio["bitrateKbps"]!.GetValue<int>().ToString(Invariant) + "k", "-ar", SampleRate.ToString(Invariant), "-ac", Channels.ToString(Invariant)];

    /// <summary>Fit and pad the 1920x1080 scene frames into the delivery geometry, then burn captions at delivery resolution.</summary>
    public string VideoFilter(string? srtFileName)
    {
        var filter = $"scale={Width}:{Height}:force_original_aspect_ratio=decrease,pad={Width}:{Height}:(ow-iw)/2:(oh-ih)/2,setsar=1";
        if (Caption is null || srtFileName is null) return filter;
        return filter + $",subtitles={srtFileName}:force_style='{ForceStyle()}'";
    }
    /// <summary>libass force_style; same conversion as media-presets.ts captionForceStyle (1080-pixel reference on the short side).</summary>
    public string ForceStyle()
    {
        var c = Caption!; double scale = 288.0 / 1080 * Math.Min(Width, Height) / Height;
        string Ass(string hex, string alpha) => "&H" + alpha + hex[5..7] + hex[3..5] + hex[1..3];
        int R(double v) => (int)Math.Round(v, MidpointRounding.AwayFromZero);
        return string.Join(",", $"FontName={Text(c["fontFamily"])}", $"FontSize={R(c["fontSizePx"]!.GetValue<int>() * scale)}",
            $"PrimaryColour={Ass(Text(c["primaryColor"]), "00")}", $"OutlineColour={Ass(Text(c["outlineColor"]), "00")}", $"BackColour={Ass(Text(c["outlineColor"]), "60")}",
            $"BorderStyle={(c["box"]!.GetValue<bool>() ? 3 : 1)}", $"Outline={Math.Max(0, R(c["outlinePx"]!.GetValue<int>() * scale))}", "Shadow=0",
            $"Alignment={(Text(c["position"]) == "top" ? 8 : 2)}", $"MarginV={R(c["marginVerticalPx"]!.GetValue<int>() * scale)}");
    }
    /// <summary>Caption cues of at most maxLines lines of maxCharsPerLine characters, split on word boundaries (media-presets.ts captionChunks).</summary>
    public List<string[]> CaptionChunks(string text)
    {
        int maxChars = Caption?["maxCharsPerLine"]?.GetValue<int>() ?? 42, maxLines = Caption?["maxLines"]?.GetValue<int>() ?? 2;
        var cues = new List<string[]>(); var lines = new List<string>(); var line = "";
        foreach (var word in text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries))
        {
            var next = line.Length == 0 ? word : line + " " + word;
            if (new StringInfo(next).LengthInTextElements <= maxChars || line.Length == 0) { line = next; continue; }
            lines.Add(line); line = word;
            if (lines.Count == maxLines) { cues.Add([.. lines]); lines.Clear(); }
        }
        if (line.Length > 0) lines.Add(line);
        if (lines.Count > 0) cues.Add([.. lines]);
        return cues;
    }
    public object Describe() => new { pipeline = PipelineId, width = Width, height = Height, frameRate = Rate, videoProfile = Text(Video["id"]), codec = Text(Video["codec"]),
        audioProfile = Text(Audio["id"]), loudnorm = Loudnorm, sampleRate = SampleRate, channels = Channels, captionStyle = Caption is null ? null : Text(Caption["id"]),
        forceStyle = Caption is null ? null : ForceStyle(), reviewWorkflow = ReviewWorkflow, targetSeconds = TargetSeconds, catalogSha256 = CatalogSha256 };
}
