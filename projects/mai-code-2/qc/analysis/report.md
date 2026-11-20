---
title: mai-code-2 render analysis
description: Measured audio, spectrogram and video-layer comparison for every mai-code-2 revision.
---

## Method

Every revision video is decoded with FFmpeg and measured with the core `media-analyze` method. Spectrograms use a Hann window, logarithmic magnitude and a 120 dB range, with frequency, time and dBFS legends. Loudness uses ITU-R BS.1770 (EBU R128). Video layers are measured per layout zone as frame-to-frame motion and edge detail.

The video spectrogram is the visual counterpart of the audio spectrogram. Each pixel's brightness is a signal sampled at the frame rate, and a short-time Fourier transform of every pixel, averaged per layout zone, shows the temporal frequencies each layer carries. Scene and caption changes appear as broadband bursts, eased animation below 2 Hz, and flicker or shimmer as sustained narrow lines. The spatial spectrogram shows horizontal detail per content band over time; the fine-detail share above 0.18 cycles per pixel tracks text sharpness and density.

These are objective measurements. They do not replace listening and viewing.

## Revisions

| Revision | Status | Output | Voice | Size | Duration | LUFS | True peak | Pause floor | Speech HF>8k | Longest pause | Flicker | Motion <2 Hz | Body detail | Findings |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| mai-code-2-2026-01 | superseded | mai-code-2-2026-01.mp4 | am_michael / kokoro_onnx | 1920x1080 | 116.5 s | -16.1 | -1.5 dBTP | -61.2 dBFS | 0.34% | 1.65 s | 0.00 s | 93.5% | 23.1% | none |
| mai-code-2-2026-02 | superseded | mai-code-2-2026-02.mp4 | am_michael / kokoro_onnx | 1920x1080 | 116.8 s | -16.0 | -1.5 dBTP | -61.2 dBFS | 0.34% | 1.65 s | 0.00 s | 93.5% | 23.1% | none |
| mai-code-2-2026-03 | superseded | mai-code-2-2026-03.mp4 | am_michael / kokoro_onnx | 1920x1080 | 116.8 s | -16.0 | -1.5 dBTP | -61.1 dBFS | 0.34% | 1.65 s | 0.00 s | 93.5% | 23.1% | none |
| mai-code-2-2026-04 | superseded | mai-code-2-2026-04.mp4 | am_michael / kokoro_onnx | 1920x1080 | 116.8 s | -16.0 | -1.5 dBTP | -61.1 dBFS | 0.34% | 1.65 s | 0.00 s | 93.5% | 23.1% | none |
| mai-code-2-2026-05 | current | mai-code-2-2026-05.mp4 | am_michael / kokoro_onnx | 1920x1080 | 116.8 s | -16.0 | -1.5 dBTP | -61.1 dBFS | 0.33% | 1.65 s | 0.00 s | 93.5% | 23.1% | none |

## Findings by revision

### mai-code-2-2026-01 mai-code-2-2026-01.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 10.167 s from 1.6 s.

Evidence: [analysis](mai-code-2-2026-01/mai-code-2-2026-01/analysis.json), [spectrogram](mai-code-2-2026-01/mai-code-2-2026-01/spectrogram.jpg), [speech spectrogram](mai-code-2-2026-01/mai-code-2-2026-01/spectrogram-speech.jpg), [video spectrogram](mai-code-2-2026-01/mai-code-2-2026-01/video-spectrogram.jpg), [spatial spectrogram](mai-code-2-2026-01/mai-code-2-2026-01/spatial-spectrogram.jpg), [layers](mai-code-2-2026-01/mai-code-2-2026-01/layers.png), [frames](mai-code-2-2026-01/mai-code-2-2026-01/contact-sheet.jpg).

### mai-code-2-2026-02 mai-code-2-2026-02.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 10.167 s from 1.6 s.

Evidence: [analysis](mai-code-2-2026-02/mai-code-2-2026-02/analysis.json), [spectrogram](mai-code-2-2026-02/mai-code-2-2026-02/spectrogram.jpg), [speech spectrogram](mai-code-2-2026-02/mai-code-2-2026-02/spectrogram-speech.jpg), [video spectrogram](mai-code-2-2026-02/mai-code-2-2026-02/video-spectrogram.jpg), [spatial spectrogram](mai-code-2-2026-02/mai-code-2-2026-02/spatial-spectrogram.jpg), [layers](mai-code-2-2026-02/mai-code-2-2026-02/layers.png), [frames](mai-code-2-2026-02/mai-code-2-2026-02/contact-sheet.jpg).

### mai-code-2-2026-03 mai-code-2-2026-03.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 10.167 s from 1.6 s.

Evidence: [analysis](mai-code-2-2026-03/mai-code-2-2026-03/analysis.json), [spectrogram](mai-code-2-2026-03/mai-code-2-2026-03/spectrogram.jpg), [speech spectrogram](mai-code-2-2026-03/mai-code-2-2026-03/spectrogram-speech.jpg), [video spectrogram](mai-code-2-2026-03/mai-code-2-2026-03/video-spectrogram.jpg), [spatial spectrogram](mai-code-2-2026-03/mai-code-2-2026-03/spatial-spectrogram.jpg), [layers](mai-code-2-2026-03/mai-code-2-2026-03/layers.png), [frames](mai-code-2-2026-03/mai-code-2-2026-03/contact-sheet.jpg).

### mai-code-2-2026-04 mai-code-2-2026-04.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 10.167 s from 1.6 s.

Evidence: [analysis](mai-code-2-2026-04/mai-code-2-2026-04/analysis.json), [spectrogram](mai-code-2-2026-04/mai-code-2-2026-04/spectrogram.jpg), [speech spectrogram](mai-code-2-2026-04/mai-code-2-2026-04/spectrogram-speech.jpg), [video spectrogram](mai-code-2-2026-04/mai-code-2-2026-04/video-spectrogram.jpg), [spatial spectrogram](mai-code-2-2026-04/mai-code-2-2026-04/spatial-spectrogram.jpg), [layers](mai-code-2-2026-04/mai-code-2-2026-04/layers.png), [frames](mai-code-2-2026-04/mai-code-2-2026-04/contact-sheet.jpg).

### mai-code-2-2026-05 mai-code-2-2026-05.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 10.167 s from 1.6 s.

Evidence: [analysis](mai-code-2-2026-05/mai-code-2-2026-05/analysis.json), [spectrogram](mai-code-2-2026-05/mai-code-2-2026-05/spectrogram.jpg), [speech spectrogram](mai-code-2-2026-05/mai-code-2-2026-05/spectrogram-speech.jpg), [video spectrogram](mai-code-2-2026-05/mai-code-2-2026-05/video-spectrogram.jpg), [spatial spectrogram](mai-code-2-2026-05/mai-code-2-2026-05/spatial-spectrogram.jpg), [layers](mai-code-2-2026-05/mai-code-2-2026-05/layers.png), [frames](mai-code-2-2026-05/mai-code-2-2026-05/contact-sheet.jpg).

## Comparison images

* [Spectrogram stack](spectrogram-stack.jpg)
* [Video spectrogram stack](video-spectrogram-stack.jpg)
* [Spatial spectrogram stack](spatial-spectrogram-stack.jpg)
* [Frame grid](frames-grid.jpg)
* [Layer activity stack](layers-stack.jpg)
