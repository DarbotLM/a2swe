using System.Text.Json.Nodes;

namespace A2swe.Pipeline;

public sealed record PluginContext(string Workspace, string ProjectId, string OutputRoot);

public interface IPluginStage
{
    string Id { get; }
    ValueTask<JsonNode?> ExecuteAsync(PluginContext context, CancellationToken cancellationToken = default);
}
