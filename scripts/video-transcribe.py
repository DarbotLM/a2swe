"""Timestamped local ASR using Gen-Audio's recognizer dependencies and normalization.

Run with the provisioned Gen-Audio Python environment. No model downloads occur.
Output is machine transcription, never human-reviewed captions.
"""
import argparse
import hashlib
import importlib.metadata
import json
from pathlib import Path

from faster_whisper import WhisperModel
from gen_audio.asr_wer import normalize_words


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--model", default="tiny.en")
    parser.add_argument("--compute-type", default="int8", choices=["int8", "float32"])
    args = parser.parse_args()
    if args.out.exists():
        raise ValueError("Refusing to overwrite existing transcription")
    model = WhisperModel(args.model, device="cpu", compute_type=args.compute_type, local_files_only=True)
    segments, info = model.transcribe(str(args.source), language="en", vad_filter=True,
                                      word_timestamps=True, beam_size=5)
    rows = []
    for segment in segments:
        row = {"id": f"asr-{len(rows)+1:05d}", "startSeconds": segment.start,
               "endSeconds": segment.end, "text": segment.text.strip(),
               "avgLogprob": segment.avg_logprob, "noSpeechProbability": segment.no_speech_prob,
               "wordCount": len(normalize_words(segment.text)),
               "reviewRequired": segment.avg_logprob < -0.7 or segment.no_speech_prob > 0.3,
               "words": [{"start": w.start, "end": w.end, "text": w.word,
                          "probability": w.probability} for w in (segment.words or [])]}
        rows.append(row)
        if len(rows) % 100 == 0:
            print(f"Transcribed {segment.end:.1f}s; {len(rows)} segments", flush=True)
    with args.source.open("rb") as stream:
        source_hash = hashlib.file_digest(stream, "sha256").hexdigest()
    result = {"schemaVersion": "1.0.0", "origin": "machine-transcription",
              "sourceSha256": source_hash, "durationSeconds": info.duration,
              "engine": "Gen-Audio / faster-whisper", "model": args.model, "computeType": args.compute_type,
              "packages": {p: importlib.metadata.version(p) for p in ["gen-audio", "faster-whisper", "ctranslate2"]},
              "humanReviewed": False, "segments": rows}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(rows)} timestamped segments to {args.out}", flush=True)


if __name__ == "__main__":
    main()
