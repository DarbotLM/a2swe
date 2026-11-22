using System.Collections;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace A2swe.Production;

internal static class ProductionVerification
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

        var capture = typeof(NativeAuthoring).GetNestedType("Capture", BindingFlags.NonPublic)!;
        var sources = (IList)Activator.CreateInstance(typeof(List<>).MakeGenericType(capture))!;
        const string quote = "Human reviewers can approve the specific request.";
        for (var i = 1; i <= 3; i++)
        {
            sources.Add(Activator.CreateInstance(
                capture,
                "src-" + i,
                "https://example.com/" + i,
                "Owned synthetic production fixture",
                quote + " Additional original production-verification context.",
                new string((char)('a' + i - 1), 64),
                "2026-11-20T00:00:00.000Z"));
        }

        var model = new JsonObject
        {
            ["title"] = "A synthetic authoring production verification",
            ["summary"] = "An authored production fixture with an accountable human and an evidence-bound approval.",
            ["decision"] = "Review before release",
            ["claims"] = new JsonArray(Enumerable.Range(1, 3).Select(i =>
                (JsonNode)new JsonObject { ["id"] = "claim-" + i, ["sourceId"] = "src-" + i, ["quote"] = quote }).ToArray()),
            ["sections"] = new JsonArray(Enumerable.Range(1, 3).Select(i =>
                (JsonNode)new JsonObject
                {
                    ["id"] = "section-" + i,
                    ["title"] = "Production stage " + i,
                    ["body"] = string.Join(" ", Enumerable.Repeat(
                        "The fictional owner reviews the specific request before any proposed action is issued.", 4)),
                    ["claimIds"] = new JsonArray("claim-" + i)
                }).ToArray())
        };
        var request = new NativeAuthoringRequest(
            "Owned production fixture",
            "Synthetic production verification only",
            "Production reviewers",
            "Example",
            "https://example.com",
            ["https://example.com/1"]);
        var build = typeof(NativeAuthoring).GetMethod("BuildCanonical", BindingFlags.NonPublic | BindingFlags.Static)!;
        Dictionary<string, JsonNode> Build(JsonObject value) =>
            (Dictionary<string, JsonNode>)build.Invoke(null, ["native-production-verification", request, sources, value])!;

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

        return JsonSerializer.SerializeToNode(new
        {
            schemaVersion = "1.0.0",
            scope = "Owned synthetic production fixtures; real ACP/source/audio/movie acceptance remains separate.",
            passed = results.Count,
            results
        }, Program.JsonOptions)!.AsObject();
    }
}
