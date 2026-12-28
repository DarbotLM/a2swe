using System.Collections;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using A2swe.Plugin.Copilot;

namespace A2swe.Plugin;

internal static class PluginVerification
{
    internal static JsonObject VerifyNativeAuthoring(string workspace)
    {
        var schema = Program.Read(Program.Scoped(workspace, "packages/core/schemas/contracts.schema.json"));
        var results = new List<object>();
        void Verify(string name, Action action, bool reject = false)
        {
            try
            {
                action();
                if (reject) throw new InvalidOperationException("Expected strict rejection");
                results.Add(new { name, passed = true });
            }
            catch (Exception error)
            {
                var cause = error is TargetInvocationException invocation ? invocation.InnerException! : error;
                if (reject && cause is InvalidDataException)
                {
                    results.Add(new { name, passed = true, rejected = cause.Message });
                }
                else
                {
                    throw new InvalidOperationException(name, cause);
                }
            }
        }

        Verify("video-rejects-named-quote", () => NativeAuthoring.CheckVideoCopy("“Start today,” said Dana Park."), true);
        Verify("video-allows-product-label", () => NativeAuthoring.CheckVideoCopy("Select “Save” to continue."));
        var capture = typeof(NativeAuthoring).GetNestedType("Capture", BindingFlags.NonPublic)!;
        var sources = (IList)Activator.CreateInstance(typeof(List<>).MakeGenericType(capture))!;
        const string quote = "Human reviewers can approve the specific request.";
        for (var i = 1; i <= 3; i++)
        {
            sources.Add(Activator.CreateInstance(
                capture,
                "src-" + i,
                "https://example.com/" + i,
                "Owned synthetic plugin fixture",
                quote + " Additional original plugin-verification context.",
                new string((char)('a' + i - 1), 64),
                "2026-11-20T00:00:00.000Z"));
        }

        var model = new JsonObject
        {
            ["title"] = "A synthetic authoring plugin verification",
            ["summary"] = "An authored plugin fixture with an accountable human and an evidence-bound approval.",
            ["decision"] = "Review before release",
            ["claims"] = new JsonArray(Enumerable.Range(1, 3).Select(i =>
                (JsonNode)new JsonObject { ["id"] = "claim-" + i, ["sourceId"] = "src-" + i, ["quote"] = quote }).ToArray()),
            ["sections"] = new JsonArray(Enumerable.Range(1, 3).Select(i =>
                (JsonNode)new JsonObject
                {
                    ["id"] = "section-" + i,
                    ["title"] = "Plugin stage " + i,
                    ["body"] = string.Join(" ", Enumerable.Repeat(
                        "The fictional owner reviews the specific request before any proposed action is issued.", 4)),
                    ["claimIds"] = new JsonArray("claim-" + i)
                }).ToArray())
        };
        var request = new NativeAuthoringRequest(
            "Owned plugin fixture",
            "Synthetic plugin verification only",
            "Plugin reviewers",
            "Example",
            "https://example.com",
            ["https://example.com/1"]);
        var build = typeof(NativeAuthoring).GetMethod("BuildCanonical", BindingFlags.NonPublic | BindingFlags.Static)!;
        Dictionary<string, JsonNode> Build(JsonObject value) =>
            (Dictionary<string, JsonNode>)build.Invoke(null, ["native-plugin-verification", request, sources, value])!;

        var canonical = Build((JsonObject)model.DeepClone());
        foreach (var (file, definition) in new[]
                 {
                     ("domain-pack.json", "DomainPack"),
                     ("content-ir.json", "ContentIR"),
                     ("render-spec.json", "RenderSpec"),
                     ("approval-manifest.json", "ApprovalManifest")
                 })
        {
            Verify("existing-schema-valid-" + definition,
                () => NativeAuthoring.ValidateSchema(schema, definition, canonical[file]));
        }
        Verify("schema-missing-required-rejected",
            () => NativeAuthoring.ValidateSchema(schema, "ContentIR", new JsonObject()), true);

        var wrong = canonical["content-ir.json"].DeepClone();
        wrong["unsupported"] = "invented";
        Verify("schema-unknown-property-rejected",
            () => NativeAuthoring.ValidateSchema(schema, "ContentIR", wrong), true);

        var pronunciationContent = canonical["content-ir.json"].DeepClone();
        pronunciationContent["voice"]!["pronunciations"] = new JsonObject { ["Maya"] = "MY-uh" };
        Verify("schema-typed-pronunciation-map",
            () => NativeAuthoring.ValidateSchema(schema, "ContentIR", pronunciationContent));
        pronunciationContent["voice"]!["pronunciations"]!["Maya"] = 7;
        Verify("schema-pronunciation-type-rejected",
            () => NativeAuthoring.ValidateSchema(schema, "ContentIR", pronunciationContent), true);

        var badModel = (JsonObject)model.DeepClone();
        badModel["claims"]![0]!["quote"] = "This invented quotation never appeared in the captured source.";
        Verify("invented-quotation-rejected", () => Build(badModel), true);
        badModel = (JsonObject)model.DeepClone();
        badModel["sections"]![0]!["claimIds"] = new JsonArray("claim-absent");
        Verify("unknown-claim-reference-rejected", () => Build(badModel), true);
        badModel = (JsonObject)model.DeepClone();
        badModel["claims"]![1]!["id"] = "claim-1";
        Verify("duplicate-claim-rejected", () => Build(badModel), true);
        badModel = (JsonObject)model.DeepClone();
        badModel["sections"]![0]!["body"] = "Too short";
        Verify("unsubstantive-fallback-rejected", () => Build(badModel), true);

        var candidateType = typeof(NativeAuthoring).GetNestedType("QuoteCandidate", BindingFlags.NonPublic)!;
        var candidates = (IList)Activator.CreateInstance(typeof(List<>).MakeGenericType(candidateType))!;
        candidates.Add(Activator.CreateInstance(candidateType,
            "src-1-quote-1", "src-1", quote, 0, true, 1));
        var resolve = typeof(NativeAuthoring).GetMethod("ResolveQuoteSelections", BindingFlags.NonPublic | BindingFlags.Static)!;

        JsonObject Selection(string id = "src-1-quote-1", string source = "src-1") =>
            new() { ["claims"] = new JsonArray(new JsonObject { ["id"] = "claim-1", ["sourceId"] = source, ["quoteId"] = id }) };

        var selected = Selection();
        Verify("captured-quote-id-materializes-exact-span", () =>
        {
            resolve.Invoke(null, [selected, candidates]);
            if (selected["claims"]![0]!["quote"]!.GetValue<string>() != quote)
                throw new InvalidOperationException("Selected quote changed");
        });
        Verify("invented-quote-id-rejected", () => resolve.Invoke(null, [Selection("invented-id"), candidates]), true);
        Verify("quote-id-source-mismatch-rejected",
            () => resolve.Invoke(null, [Selection(source: "src-2"), candidates]), true);
        selected = Selection();
        selected["claims"]![0]!["quote"] = "A model retyped quotation";
        Verify("model-retyped-quote-field-rejected", () => resolve.Invoke(null, [selected, candidates]), true);

        var publicIp = typeof(NativeAuthoring).GetMethod("IsPublic", BindingFlags.NonPublic | BindingFlags.Static)!;
        foreach (var ip in new[]
                 {
                     "127.0.0.1", "10.0.0.5", "169.254.169.254", "172.20.0.1", "192.168.1.1",
                     "::1", "2001:db8::1"
                 })
        {
            Verify("private-source-rejected-" + ip, () =>
            {
                if ((bool)publicIp.Invoke(null, [System.Net.IPAddress.Parse(ip)])!)
                    throw new InvalidOperationException("Private address allowed");
            });
        }

        // Repository projects: every canonical voice resolves in the native path, and no two projects share a narrator.
        var registry = Program.Read(Program.Scoped(workspace, "library/assets/speech/voice-profiles.json"));
        var projectRoot = Program.Scoped(workspace, "projects");
        var projects = Directory.GetDirectories(projectRoot).Where(d => File.Exists(Path.Combine(d, "canonical", "content-ir.json"))).Order().ToArray();
        var narrators = new Dictionary<string, string>();
        foreach (var project in projects)
        {
            var id = Path.GetFileName(project);
            Verify("native-voice-" + id, () =>
            {
                var voice = A2swe.Pipeline.NativeVoice.Resolve(Program.Read(Path.Combine(project, "canonical", "content-ir.json"))["voice"], registry);
                if (narrators.TryGetValue(voice.ProfileId, out var other)) throw new InvalidOperationException($"{id} shares voice {voice.ProfileId} with {other}");
                narrators[voice.ProfileId] = id;
            });
        }
        Verify("native-voice-unnamed-rejected", () => A2swe.Pipeline.NativeVoice.Resolve(new JsonObject { ["narration"] = "x" }, registry), true);
        Verify("native-voice-unmapped-agent-rejected", () => A2swe.Pipeline.NativeVoice.Resolve(new JsonObject { ["agentName"] = "no-such-agent" }, registry), true);

        // Long unbroken tokens (source URLs) wrap inside the native safe width without dropping characters.
        using (var graphics = new A2swe.Plugin.WinGpu.NativeGraphics(Program.Scoped(workspace, "template/public/fonts/NotoSansSC.ttf"), A2swe.Pipeline.NativeTheme.Read(null, false)))
        {
            foreach (var project in projects)
            {
                var id = Path.GetFileName(project);
                Verify("native-source-wrap-" + id, () =>
                {
                    var domain = Program.Read(Path.Combine(project, "canonical", "domain-pack.json"));
                    foreach (var source in domain["sources"]?.AsArray() ?? [])
                    {
                        var body = Program.Text(source!["title"]) + "\n\n" + Program.Text(source["canonicalUrl"]);
                        var pages = graphics.Paginate([new A2swe.Pipeline.Page("Source · " + Program.Text(source["sourceId"]), body, "", [], [])]);
                        string Squash(string value) => string.Concat(value.Where(c => !char.IsWhiteSpace(c)));
                        if (Squash(string.Concat(pages.Select(p => p.Body))) != Squash(body)) throw new InvalidOperationException("wrapped source text changed: " + Program.Text(source["sourceId"]));
                    }
                });
            }
            Verify("native-wrap-url-breaks-at-punctuation", () =>
            {
                const string url = "https://blogs.microsoft.com/blog/2026/09/25/introducing-the-new-copilot-with-home-code-and-autopilot/";
                var lines = graphics.Wrap(url, new System.Drawing.Font(System.Drawing.FontFamily.GenericSansSerif, 34, System.Drawing.GraphicsUnit.Pixel), 600);
                if (lines.Count < 2 || string.Concat(lines) != url) throw new InvalidOperationException("URL not wrapped losslessly");
            });
        }

        return JsonSerializer.SerializeToNode(new
        {
            schemaVersion = "1.0.0",
            scope = "Owned synthetic plugin fixtures; real ACP/source/audio/movie acceptance remains separate.",
            passed = results.Count,
            results
        }, Program.JsonOptions)!.AsObject();
    }
}
