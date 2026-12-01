---
title: gen-audio render analysis
description: Measured audio, spectrogram and video-layer comparison for every gen-audio revision.
---

## Method

Every revision video is decoded with FFmpeg and measured with the core `media-analyze` method. Spectrograms use a Hann window, logarithmic magnitude and a 120 dB range, with frequency, time and dBFS legends. Loudness uses ITU-R BS.1770 (EBU R128). Video layers are measured per layout zone as frame-to-frame motion and edge detail.

The video spectrogram is the visual counterpart of the audio spectrogram. Each pixel's brightness is a signal sampled at the frame rate, and a short-time Fourier transform of every pixel, averaged per layout zone, shows the temporal frequencies each layer carries. Scene and caption changes appear as broadband bursts, eased animation below 2 Hz, and flicker or shimmer as sustained narrow lines. The spatial spectrogram shows horizontal detail per content band over time; the fine-detail share above 0.18 cycles per pixel tracks text sharpness and density.

These are objective measurements. They do not replace listening and viewing.

## Revisions

| Revision | Status | Output | Voice | Size | Duration | LUFS | True peak | Pause floor | Speech HF>8k | Longest pause | Flicker | Motion <2 Hz | Body detail | Findings |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| gen-audio-2026-01 | superseded | gen-audio-2026-01-anton-kokoro_onnx.mp4 | anton / kokoro_onnx | 1920x1080 | 90.9 s | -16.0 | -1.5 dBTP | -66.8 dBFS | 0.08% | 1.45 s | 0.00 s | 87.9% | 22.0% | none |
| gen-audio-2026-02 | superseded | gen-audio-2026-02-khortana-kokoro_onnx.mp4 | khortana / kokoro_onnx | 1920x1080 | 81.2 s | -16.0 | -1.8 dBTP | -61.6 dBFS | 0.88% | 1.60 s | 0.00 s | 87.8% | 22.1% | none |
| gen-audio-2026-03 | current | gen-audio-2026-03-ivo-kokoro_onnx.mp4 | ivo / kokoro_onnx | 1920x1080 | 135.2 s | -16.1 | -1.5 dBTP | -68.6 dBFS | 0.50% | 2.00 s | 0.00 s | 87.8% | 21.8% | none |
| gen-audio-2026-04 | superseded | gen-audio-2026-04-khortana-kokoro_onnx.mp4 | khortana / kokoro_onnx | 1920x1080 | 63.4 s | -16.0 | -2.3 dBTP | -61.2 dBFS | 0.83% | 1.50 s | 0.00 s | 87.8% | 21.6% | warning:hum |

## Findings by revision

### gen-audio-2026-01 gen-audio-2026-01-anton-kokoro_onnx.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 11.367 s from 4.367 s.
* info: No visible motion for 8.633 s from 75.233 s.

Evidence: [analysis](gen-audio-2026-01/gen-audio-2026-01-anton-kokoro_onnx/analysis.json), [spectrogram](gen-audio-2026-01/gen-audio-2026-01-anton-kokoro_onnx/spectrogram.jpg), [speech spectrogram](gen-audio-2026-01/gen-audio-2026-01-anton-kokoro_onnx/spectrogram-speech.jpg), [video spectrogram](gen-audio-2026-01/gen-audio-2026-01-anton-kokoro_onnx/video-spectrogram.jpg), [spatial spectrogram](gen-audio-2026-01/gen-audio-2026-01-anton-kokoro_onnx/spatial-spectrogram.jpg), [layers](gen-audio-2026-01/gen-audio-2026-01-anton-kokoro_onnx/layers.png), [frames](gen-audio-2026-01/gen-audio-2026-01-anton-kokoro_onnx/contact-sheet.jpg).

### gen-audio-2026-02 gen-audio-2026-02-khortana-kokoro_onnx.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 10.3 s from 2.767 s.

Evidence: [analysis](gen-audio-2026-02/gen-audio-2026-02-khortana-kokoro_onnx/analysis.json), [spectrogram](gen-audio-2026-02/gen-audio-2026-02-khortana-kokoro_onnx/spectrogram.jpg), [speech spectrogram](gen-audio-2026-02/gen-audio-2026-02-khortana-kokoro_onnx/spectrogram-speech.jpg), [video spectrogram](gen-audio-2026-02/gen-audio-2026-02-khortana-kokoro_onnx/video-spectrogram.jpg), [spatial spectrogram](gen-audio-2026-02/gen-audio-2026-02-khortana-kokoro_onnx/spatial-spectrogram.jpg), [layers](gen-audio-2026-02/gen-audio-2026-02-khortana-kokoro_onnx/layers.png), [frames](gen-audio-2026-02/gen-audio-2026-02-khortana-kokoro_onnx/contact-sheet.jpg).

### gen-audio-2026-03 gen-audio-2026-03-ivo-kokoro_onnx.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 9.2 s from 6.267 s.
* info: No visible motion for 9.4 s from 37 s.
* info: No visible motion for 8.167 s from 48.4 s.
* info: No visible motion for 11.9 s from 64.2 s.
* info: No visible motion for 9.533 s from 84.033 s.
* info: No visible motion for 10.9 s from 93.567 s.
* info: No visible motion for 14.9 s from 107.067 s.
* info: No visible motion for 10.4 s from 124.267 s.

Evidence: [analysis](gen-audio-2026-03/gen-audio-2026-03-ivo-kokoro_onnx/analysis.json), [spectrogram](gen-audio-2026-03/gen-audio-2026-03-ivo-kokoro_onnx/spectrogram.jpg), [speech spectrogram](gen-audio-2026-03/gen-audio-2026-03-ivo-kokoro_onnx/spectrogram-speech.jpg), [video spectrogram](gen-audio-2026-03/gen-audio-2026-03-ivo-kokoro_onnx/video-spectrogram.jpg), [spatial spectrogram](gen-audio-2026-03/gen-audio-2026-03-ivo-kokoro_onnx/spatial-spectrogram.jpg), [layers](gen-audio-2026-03/gen-audio-2026-03-ivo-kokoro_onnx/layers.png), [frames](gen-audio-2026-03/gen-audio-2026-03-ivo-kokoro_onnx/contact-sheet.jpg).

### gen-audio-2026-04 gen-audio-2026-04-khortana-kokoro_onnx.mp4

* warning: Tonal component at 100 Hz is 12.39 dB above neighbors.
* info: Left and right channels carry identical mono narration.
* info: No visible motion for 8.033 s from 2.233 s.

Evidence: [analysis](gen-audio-2026-04/gen-audio-2026-04-khortana-kokoro_onnx/analysis.json), [spectrogram](gen-audio-2026-04/gen-audio-2026-04-khortana-kokoro_onnx/spectrogram.jpg), [speech spectrogram](gen-audio-2026-04/gen-audio-2026-04-khortana-kokoro_onnx/spectrogram-speech.jpg), [video spectrogram](gen-audio-2026-04/gen-audio-2026-04-khortana-kokoro_onnx/video-spectrogram.jpg), [spatial spectrogram](gen-audio-2026-04/gen-audio-2026-04-khortana-kokoro_onnx/spatial-spectrogram.jpg), [layers](gen-audio-2026-04/gen-audio-2026-04-khortana-kokoro_onnx/layers.png), [frames](gen-audio-2026-04/gen-audio-2026-04-khortana-kokoro_onnx/contact-sheet.jpg).

## Comparison images

* [Spectrogram stack](spectrogram-stack.jpg)
* [Video spectrogram stack](video-spectrogram-stack.jpg)
* [Spatial spectrogram stack](spatial-spectrogram-stack.jpg)
* [Frame grid](frames-grid.jpg)
* [Layer activity stack](layers-stack.jpg)
