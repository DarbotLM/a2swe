using System.Text.Json.Serialization;

namespace A2swe.Protocol;

public sealed record ProtocolBinding(string Name, string Version, string Status);

public sealed record PluginCapability(string Id, string Title, string[] Inputs, string[] Outputs, string[] Actions);

public sealed record StudioCardBinding(
    string Schema,
    string Type,
    string Version,
    string Size,
    string[] Sizes,
    StudioCardFront Front,
    StudioCardBack Back,
    string[] Faces,
    StudioCardTab[] Tabs,
    StudioCardRefresh Refresh,
    string[] Actions);

public sealed record StudioCardFront(string Title, string? Detail);
public sealed record StudioCardBack(string Title, string Schema);
public sealed record StudioCardTab(string Key, string Label, string Role, string[] Actions);
public sealed record StudioCardRefresh(string Method, int IntervalMs);

public sealed record PluginRuntime(string Framework, string RuntimeIdentifier, string Executable);
public sealed record PluginComponent(string Id, string Assembly, string TargetFramework, string Kind);

public sealed record PluginManifest(
    [property: JsonPropertyName("$schema")] string Schema,
    string Type,
    string Version,
    string ProductVersion,
    string Id,
    string Title,
    string Description,
    ProtocolBinding[] Protocols,
    PluginCapability[] Capabilities,
    PluginComponent[] Components,
    StudioCardBinding StudioCard,
    PluginRuntime Runtime)
{
    public const string SchemaUri = "a2swe:///schemas/plugin-1.0.schema.json";
    public const string PluginType = "A2swePlugin";
    public const string PluginVersion = "1.0";
}
