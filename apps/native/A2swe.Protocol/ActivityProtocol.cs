namespace A2swe.Protocol;

public static class PluginProtocols
{
    public const string AgentPlugins = "agent-plugins/1.0";
    public const string AgentClientProtocol = "acp/1";
    public const string ActivityProtocol = "activity/1.0";
    public const string StudioCard = "yumlog-studio-card/1.0";
}

public sealed record ActivityParticipant(string Id, string Name);

public sealed record ActivityEnvelope(
    string Type,
    string Id,
    DateTimeOffset Timestamp,
    ActivityParticipant From,
    ActivityParticipant Recipient,
    string? Text,
    object? Value,
    string? ReplyToId = null,
    string? ConversationId = null)
{
    public string Schema => "a2swe.plugin/activity/1.0";
}

public static class ActivityAdapter
{
    public static ActivityEnvelope FromToolResult(
        string pluginId,
        string conversationId,
        object result,
        string? replyToId = null) =>
        new(
            "a2swe.plugin.toolResult",
            Guid.NewGuid().ToString("D"),
            DateTimeOffset.UtcNow,
            new(pluginId, pluginId),
            new("a2swe.runtime", "a2swe"),
            null,
            result,
            replyToId,
            conversationId);
}
