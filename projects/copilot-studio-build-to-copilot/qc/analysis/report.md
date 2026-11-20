---
title: copilot-studio-build-to-copilot render analysis
description: Measured audio, spectrogram and video-layer comparison for every copilot-studio-build-to-copilot revision.
---

## Method

Every revision video is decoded with FFmpeg and measured with the core `media-analyze` method. Spectrograms use a Hann window, logarithmic magnitude and a 120 dB range, with frequency, time and dBFS legends. Loudness uses ITU-R BS.1770 (EBU R128). Video layers are measured per layout zone as frame-to-frame motion and edge detail.

The video spectrogram is the visual counterpart of the audio spectrogram. Each pixel's brightness is a signal sampled at the frame rate, and a short-time Fourier transform of every pixel, averaged per layout zone, shows the temporal frequencies each layer carries. Scene and caption changes appear as broadband bursts, eased animation below 2 Hz, and flicker or shimmer as sustained narrow lines. The spatial spectrogram shows horizontal detail per content band over time; the fine-detail share above 0.18 cycles per pixel tracks text sharpness and density.

These are objective measurements. They do not replace listening and viewing.

## Revisions

| Revision | Status | Output | Voice | Size | Duration | LUFS | True peak | Pause floor | Speech HF>8k | Longest pause | Flicker | Motion <2 Hz | Body detail | Findings |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| copilot-studio-build-to-copilot-2026-01 | current | copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx.mp4 | am_michael / kokoro_onnx | 1920x1080 | 157.2 s | -16.0 | -1.5 dBTP | -62.3 dBFS | 0.33% | 1.65 s | 0.00 s | 93.4% | 22.9% | none |
| copilot-studio-build-to-copilot-2026-01 | current | copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-1.mp4 | am_michael / kokoro_onnx | 1920x1080 | 157.2 s | -16.0 | -1.5 dBTP | -62.3 dBFS | 0.33% | 1.65 s | 0.00 s | 93.1% | 19.3% | none |
| copilot-studio-build-to-copilot-2026-01 | current | copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-2.mp4 | am_michael / kokoro_onnx | 1920x1080 | 157.2 s | -16.0 | -1.5 dBTP | -62.3 dBFS | 0.33% | 1.65 s | 0.00 s | 94.7% | 28.3% | none |

## Findings by revision

### copilot-studio-build-to-copilot-2026-01 copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 8.433 s from 26.667 s.
* info: No visible motion for 8.5 s from 58.733 s.
* info: No visible motion for 10.167 s from 105.867 s.

Evidence: [analysis](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx/analysis.json), [spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx/spectrogram.jpg), [speech spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx/spectrogram-speech.jpg), [video spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx/video-spectrogram.jpg), [spatial spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx/spatial-spectrogram.jpg), [layers](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx/layers.png), [frames](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx/contact-sheet.jpg).

### copilot-studio-build-to-copilot-2026-01 copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-1.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 9.233 s from 26.667 s.
* info: No visible motion for 8.5 s from 58.733 s.
* info: No visible motion for 10.167 s from 105.867 s.

Evidence: [analysis](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-1/analysis.json), [spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-1/spectrogram.jpg), [speech spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-1/spectrogram-speech.jpg), [video spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-1/video-spectrogram.jpg), [spatial spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-1/spatial-spectrogram.jpg), [layers](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-1/layers.png), [frames](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-1/contact-sheet.jpg).

### copilot-studio-build-to-copilot-2026-01 copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-2.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 8.967 s from 3.833 s.
* info: No visible motion for 9.367 s from 26.667 s.
* info: No visible motion for 8.5 s from 58.733 s.
* info: No visible motion for 10.167 s from 105.867 s.

Evidence: [analysis](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-2/analysis.json), [spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-2/spectrogram.jpg), [speech spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-2/spectrogram-speech.jpg), [video spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-2/video-spectrogram.jpg), [spatial spectrogram](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-2/spatial-spectrogram.jpg), [layers](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-2/layers.png), [frames](copilot-studio-build-to-copilot-2026-01/copilot-studio-build-to-copilot-2026-01-am_michael-kokoro_onnx-regen-2/contact-sheet.jpg).

## Comparison images

* [Spectrogram stack](spectrogram-stack.jpg)
* [Video spectrogram stack](video-spectrogram-stack.jpg)
* [Spatial spectrogram stack](spatial-spectrogram-stack.jpg)
* [Frame grid](frames-grid.jpg)
* [Layer activity stack](layers-stack.jpg)
