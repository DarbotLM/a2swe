using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
namespace A2swe.Pipeline;

/// <summary>
/// Resolves a canonical ContentIR voice to a registry profile with the same precedence as
/// packages/core/src/voice-registry.ts and the media path's speechProfile: an explicit voice.profileId wins; otherwise
/// voice.agentName resolves through library/assets/speech/voice-profiles.json agents (node-agent blends are only reachable
/// this way, because ContentIR profileId rejects hyphenated ids). Speed is voice.speed, else the profile's own speed.
/// The native worker never derives or substitutes a voice: a voice that names neither field, or names an unknown one, fails.
/// </summary>
public sealed record NativeVoice(string ProfileId, double Speed, string Resolution)
{
    public static string AgentKey(string agentName) =>
        Regex.Replace(Regex.Replace(agentName.Trim().ToLowerInvariant(), "[^a-z0-9_-]+", "-"), "^-+|-+$", "");

    public static NativeVoice Resolve(JsonNode? voice, JsonNode registry)
    {
        var profiles = registry["profiles"]?.AsArray() ?? throw new InvalidDataException("voice_registry_profiles_missing");
        JsonNode? Profile(string id) => profiles.FirstOrDefault(p => p?["id"]?.GetValue<string>() == id);
        var explicitId = voice?["profileId"]?.GetValue<string>()?.Trim() ?? "";
        var agentName = voice?["agentName"]?.GetValue<string>()?.Trim() ?? "";
        string profileId, resolution;
        if (explicitId.Length > 0) { profileId = explicitId; resolution = "explicit"; }
        else if (agentName.Length > 0)
        {
            var agents = registry["agents"]?.AsObject() ?? throw new InvalidDataException("voice_registry_agents_missing");
            var mapped = agents[AgentKey(agentName)] ?? agents[agentName] ?? throw new InvalidDataException("unmapped_agent_voice: " + agentName);
            profileId = mapped["profileId"]?.GetValue<string>() ?? throw new InvalidDataException("voice_registry_agent_profile_missing: " + agentName);
            resolution = "agent";
        }
        else throw new InvalidDataException("Explicit voice.profileId or voice.agentName required; the native worker does not choose a voice");
        var profile = Profile(profileId) ?? throw new InvalidDataException("unknown_voice_profile: " + profileId);
        var speed = voice?["speed"]?.GetValue<double>() ?? profile["speed"]?.GetValue<double>() ?? 1;
        if (!double.IsFinite(speed) || speed < .5 || speed > 2) throw new InvalidDataException("Invalid voice speed");
        return new(profileId, speed, resolution);
    }
}
