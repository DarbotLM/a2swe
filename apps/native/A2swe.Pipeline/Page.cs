namespace A2swe.Pipeline;

public sealed record Page(
    string Title,
    string Body,
    string Notes,
    string[] ClaimIds,
    string[] Sources,
    string? AssetPath = null);
