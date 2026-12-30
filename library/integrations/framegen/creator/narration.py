"""Local FrameGen, Edge TTS and rockybear narration providers."""

from __future__ import annotations

import asyncio
import base64
import binascii
import json
import os
import re
import subprocess
import sys
import wave
from functools import lru_cache
from pathlib import Path
from threading import Lock
from urllib.parse import urljoin

import requests

try:
    import edge_tts
except ImportError:
    edge_tts = None


ROCKY_VOICE_ALIASES = {"rocky", "rockybear", "rockyvoice"}
DEFAULT_ROCKY_TTS_URL = "http://127.0.0.1:3333"
_speech_lock = Lock()


def voice_provider(voice: str) -> str:
    normalized = str(voice or "").split(" (", 1)[0].strip().lower()
    if normalized in {"framegen", "darbotlabs"}:
        return "framegen"
    return "rocky" if normalized in ROCKY_VOICE_ALIASES else "edge"


def narration_extension(voice: str) -> str:
    return ".mp3" if voice_provider(voice) == "edge" else ".wav"


@lru_cache(maxsize=1)
def _framegen_runtime():
    root = Path(__file__).resolve().parents[4]
    assets = root / "library" / "assets" / "speech"
    template = root / "template"
    if str(template / "scripts") not in sys.path:
        sys.path.insert(0, str(template / "scripts"))
    from speech_runtime import configure_native_libraries, fork_provenance, resolve_voice_tensor, sha256

    configure_native_libraries()
    try:
        fork_provenance(template, "kokoro_onnx")
    except SystemExit as exc:
        raise RuntimeError(str(exc)) from exc
    models = json.loads((assets / "models.json").read_text(encoding="utf-8"))["models"]
    model = models["KOKORO_ONNX_MODEL"]
    bank = models["KOKORO_ONNX_VOICES"]
    model_file = Path(os.environ.get("KOKORO_ONNX_MODEL") or model["path"]).expanduser()
    voices_file = Path(os.environ.get("KOKORO_ONNX_VOICES") or bank["path"]).expanduser()
    if sha256(voices_file) != bank["sha256"]:
        raise RuntimeError("FrameGen voice bank checksum mismatch. Run toolbox.ps1 -Step RenderDeps.")
    digest = sha256(model_file)
    if digest != model["sha256"]:
        # Only the node-local export verified by the release installer may differ.
        local = Path(os.environ["LOCALAPPDATA"]) / "a2swe" / "toolbox" / "models"
        receipt = json.loads((local / "kokoro-v1.0.export.json").read_text(encoding="utf-8"))
        if (model_file.resolve() != (local / "kokoro-v1.0.onnx").resolve()
                or receipt.get("modelSha256") != digest
                or receipt.get("registeredSha256") != model["sha256"]
                or receipt.get("sourceLockSha256") != sha256(template / "speech-sources.json")):
            raise RuntimeError("Unverified FrameGen model. Run toolbox.ps1 -Step RenderDeps.")
    registry = json.loads((assets / "voice-profiles.json").read_text(encoding="utf-8"))
    agent = registry["agents"]["darbotlabs"]
    profile = next((p for p in registry["profiles"] if p["id"] == agent["profileId"]), None)
    if not profile or agent["engine"] != "kokoro_onnx" or profile["language"] not in ("a", "b"):
        raise RuntimeError("No supported local DarbotLabs voice in the a2swe registry.")
    tensor, _ = resolve_voice_tensor(profile, voices_file)
    from kokoro_onnx import Kokoro
    return Kokoro(str(model_file), str(voices_file)), tensor, profile


def _generate_framegen(text: str, output_path: str, rate: str, pitch: str) -> None:
    if not re.fullmatch(r"[+-]?\d+%", rate) or pitch not in ("+0Hz", "0Hz"):
        raise ValueError("FrameGen expects a percentage rate and does not support pitch overrides.")
    with _speech_lock:
        model, voice, profile = _framegen_runtime()
        speed = profile["speed"] * (1 + int(rate[:-1]) / 100)
        if not 0.5 <= speed <= 2:
            raise ValueError("FrameGen speech speed must be between 0.5 and 2.")
        samples, sample_rate = model.create(text, voice=voice, speed=speed,
                                            lang="en-gb" if profile["language"] == "b" else "en-us")
    import numpy as np
    import soundfile as sf
    if not samples.size or not np.isfinite(samples).all() or not np.any(samples):
        raise RuntimeError("FrameGen returned invalid or silent narration.")
    sf.write(output_path, samples, sample_rate, subtype="PCM_16")


def _probe_duration(output_path: str) -> float:
    result = subprocess.run(
        [
            "ffprobe",
            "-v",
            "quiet",
            "-show_entries",
            "format=duration",
            "-of",
            "csv=p=0",
            output_path,
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    return float(result.stdout.strip()) if result.stdout.strip() else 0


async def _generate_edge(
    text: str,
    output_path: str,
    voice: str,
    rate: str,
    pitch: str,
) -> None:
    if edge_tts is None:
        raise ImportError("edge-tts required: pip install edge-tts")
    communicate = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
    await communicate.save(output_path)


def _rocky_timeout() -> float:
    raw = os.environ.get("ROCKY_TTS_TIMEOUT_SECONDS", "120")
    try:
        timeout = float(raw)
    except ValueError as exc:
        raise ValueError("ROCKY_TTS_TIMEOUT_SECONDS must be a number") from exc
    if timeout <= 0:
        raise ValueError("ROCKY_TTS_TIMEOUT_SECONDS must be positive")
    return timeout


def _write_rocky_audio(payload: dict, output_path: str) -> None:
    encoded = payload.get("audio")
    if not isinstance(encoded, str) or not encoded:
        raise RuntimeError("rockybear returned no audio")
    try:
        audio = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error) as exc:
        raise RuntimeError("rockybear returned invalid base64 audio") from exc
    if not audio:
        raise RuntimeError("rockybear returned empty audio")

    output = Path(output_path)
    output.parent.mkdir(parents=True, exist_ok=True)
    audio_format = str(payload.get("format", "pcm")).lower()
    if audio_format == "pcm":
        sample_rate = int(payload.get("sampleRate", 48000))
        channels = int(payload.get("channels", 1))
        bits_per_sample = int(payload.get("bitsPerSample", 16))
        if sample_rate <= 0 or channels <= 0 or bits_per_sample != 16:
            raise RuntimeError("rockybear returned unsupported PCM metadata")
        with wave.open(str(output), "wb") as wav_file:
            wav_file.setnchannels(channels)
            wav_file.setsampwidth(bits_per_sample // 8)
            wav_file.setframerate(sample_rate)
            wav_file.writeframes(audio)
    elif audio_format in {"mp3", "wav", "ogg", "opus"}:
        output.write_bytes(audio)
    else:
        raise RuntimeError(f"rockybear returned unsupported audio format: {audio_format}")


def _generate_rocky(
    text: str,
    output_path: str,
    rate: str,
    pitch: str,
) -> None:
    base_url = os.environ.get("ROCKY_TTS_URL", DEFAULT_ROCKY_TTS_URL).rstrip("/") + "/"
    endpoint = urljoin(base_url, "api/tts")
    try:
        response = requests.post(
            endpoint,
            json={"text": text, "voice": "rocky", "rate": rate, "pitch": pitch},
            timeout=_rocky_timeout(),
        )
        response.raise_for_status()
    except requests.RequestException as exc:
        detail = ""
        if exc.response is not None:
            try:
                detail = exc.response.json().get("error", "")
            except (ValueError, AttributeError):
                detail = exc.response.text.strip()
        suffix = f": {detail}" if detail else ""
        raise RuntimeError(
            f"rockybear TTS is unavailable at {endpoint}{suffix}"
        ) from exc

    try:
        payload = response.json()
    except ValueError as exc:
        raise RuntimeError("rockybear returned invalid JSON") from exc
    _write_rocky_audio(payload, output_path)


def generate_narration(
    text: str,
    output_path: str,
    voice: str = "en-US-AriaNeural",
    rate: str = "+0%",
    pitch: str = "+0Hz",
) -> float:
    """Generate narration through the selected provider and return its duration."""
    if not str(text or "").strip():
        raise ValueError("Narration text is required")

    provider = voice_provider(voice)
    if provider == "framegen":
        _generate_framegen(text, output_path, rate, pitch)
    elif provider == "rocky":
        _generate_rocky(text, output_path, rate, pitch)
    else:
        asyncio.run(_generate_edge(text, output_path, voice, rate, pitch))
    duration = _probe_duration(output_path)
    if duration <= 0:
        raise RuntimeError("Narration has no playable audio.")
    return duration
