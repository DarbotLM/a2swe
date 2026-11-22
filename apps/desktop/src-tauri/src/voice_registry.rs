//! Agent voice resolution for native requests. The voice is a variable of the agent: agentName (or an ac3.1 agent card's
//! agent_name / voice.voice_id) resolves through library/assets/speech/voice-profiles.json. Mirrors
//! packages/core/src/voice-registry.ts; no voice literal lives in code.
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{fs, path::Path};

#[derive(Debug, PartialEq)]
pub(crate) struct AgentVoice {
    pub agent_name: String,
    pub voice_name: String,
    pub profile_id: String,
}

fn key(name: &str) -> String {
    let mut out = String::new();
    for c in name.trim().to_lowercase().chars() {
        if c.is_ascii_alphanumeric() || c == '_' || c == '-' {
            out.push(c);
        } else if !out.ends_with('-') {
            out.push('-');
        }
    }
    out.trim_matches('-').to_owned()
}

fn pick(pool: &[Value], seed: &str) -> Result<String, String> {
    if pool.is_empty() {
        return Err("voice_registry_derive_pool_empty".into());
    }
    let hash = Sha256::digest(seed.as_bytes());
    let index = u32::from_be_bytes([hash[0], hash[1], hash[2], hash[3]]) as usize % pool.len();
    pool[index]
        .as_str()
        .map(str::to_owned)
        .ok_or_else(|| "voice_registry_derive_pool_invalid".into())
}

pub(crate) fn resolve_with(registry: &Value, p: &Value, project_id: &str) -> Result<AgentVoice, String> {
    let policy = &registry["selectionPolicy"];
    let known = |id: &str| {
        registry["profiles"]
            .as_array()
            .is_some_and(|profiles| profiles.iter().any(|profile| profile["id"] == id))
    };
    let card = &p["agentCard"];
    let agent_name = p["agentName"]
        .as_str()
        .or_else(|| card["agent_name"].as_str())
        .or_else(|| policy["defaultAgentName"].as_str())
        .ok_or("voice_registry_default_agent_missing")?
        .trim()
        .to_owned();
    let agent_key = key(&agent_name);
    let mapped = registry["agents"]
        .get(&agent_key)
        .or_else(|| registry["agents"].get(&agent_name));
    let voice_name = mapped
        .and_then(|agent| agent["voiceName"].as_str())
        .unwrap_or(&agent_name)
        .to_owned();
    let done = |profile_id: String| -> Result<AgentVoice, String> {
        if !known(&profile_id) {
            return Err(format!("unknown_voice_profile: {profile_id}"));
        }
        Ok(AgentVoice { agent_name: agent_name.clone(), voice_name: voice_name.clone(), profile_id })
    };
    if let Some(explicit) = p["voiceProfile"].as_str() {
        return done(explicit.to_owned());
    }
    if let Some(card_voice) = card["voice"]["voice_id"].as_str().filter(|id| known(id)) {
        return done(card_voice.to_owned());
    }
    let pool = policy["derivePool"].as_array().cloned().unwrap_or_default();
    match policy["mode"].as_str() {
        Some("fixed") => done(
            policy["fixedProfileId"]
                .as_str()
                .ok_or("voice_registry_fixed_profile_invalid")?
                .to_owned(),
        ),
        Some("rotate-per-project") => done(pick(&pool, project_id)?),
        Some("agent") => match mapped.and_then(|agent| agent["profileId"].as_str()) {
            Some(profile) => done(profile.to_owned()),
            None if policy["onUnmapped"] == "fail" => Err(format!("unmapped_agent_voice: {agent_name}")),
            None => done(pick(&pool, &agent_key)?),
        },
        _ => Err("voice_registry_selection_policy_invalid".into()),
    }
}

pub(crate) fn resolve(root: &Path, p: &Value, project_id: &str) -> Result<AgentVoice, String> {
    let file = root.join("library/assets/speech/voice-profiles.json");
    let text = fs::read_to_string(&file).map_err(|e| format!("voice_registry_unavailable: {e}"))?;
    let registry: Value = serde_json::from_str(&text).map_err(|e| format!("voice_registry_invalid: {e}"))?;
    resolve_with(&registry, p, project_id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn registry() -> Value {
        let text = include_str!("../../../../library/assets/speech/voice-profiles.json");
        serde_json::from_str(text).unwrap()
    }

    #[test]
    fn resolves_by_agent_name_from_the_registry() {
        let registry = registry();
        for (name, agent) in registry["agents"].as_object().unwrap() {
            let voice = resolve_with(&registry, &json!({"agentName": name}), "p").unwrap();
            assert_eq!(voice.profile_id, agent["profileId"].as_str().unwrap());
            assert_eq!(voice.voice_name, agent["voiceName"].as_str().unwrap());
        }
        let default = resolve_with(&registry, &json!({}), "p").unwrap();
        let default_agent = registry["selectionPolicy"]["defaultAgentName"].as_str().unwrap();
        assert_eq!(default.agent_name, default_agent);
        assert_eq!(default.profile_id, registry["agents"][default_agent]["profileId"].as_str().unwrap());
    }

    #[test]
    fn derives_stably_or_fails_for_unmapped_agents() {
        let mut registry = registry();
        let a = resolve_with(&registry, &json!({"agentName": "brand-new-agent"}), "p").unwrap();
        assert_eq!(a, resolve_with(&registry, &json!({"agentName": "brand-new-agent"}), "q").unwrap());
        registry["selectionPolicy"]["onUnmapped"] = json!("fail");
        assert!(resolve_with(&registry, &json!({"agentName": "brand-new-agent"}), "p")
            .unwrap_err()
            .starts_with("unmapped_agent_voice"));
    }

    #[test]
    fn explicit_and_agent_card_voices_win() {
        let registry = registry();
        let card_voice = registry["selectionPolicy"]["derivePool"][0].as_str().unwrap().to_owned();
        let card = json!({"agentCard": {"agent_name": "marge", "voice": {"voice_id": card_voice}}});
        let voice = resolve_with(&registry, &card, "p").unwrap();
        assert_eq!((voice.agent_name.as_str(), voice.profile_id.as_str()), ("marge", card_voice.as_str()));
        assert!(resolve_with(&registry, &json!({"voiceProfile": "nope"}), "p").is_err());
    }
}
