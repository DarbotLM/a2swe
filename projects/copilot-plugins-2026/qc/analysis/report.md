---
title: copilot-plugins-2026 render analysis
description: Measured audio, spectrogram and video-layer comparison for every copilot-plugins-2026 revision.
---

## Method

Every revision video is decoded with FFmpeg and measured with the core `media-analyze` method. Spectrograms use a Hann window, logarithmic magnitude and a 120 dB range, with frequency, time and dBFS legends. Loudness uses ITU-R BS.1770 (EBU R128). Video layers are measured per layout zone as frame-to-frame motion and edge detail.

The video spectrogram is the visual counterpart of the audio spectrogram. Each pixel's brightness is a signal sampled at the frame rate, and a short-time Fourier transform of every pixel, averaged per layout zone, shows the temporal frequencies each layer carries. Scene and caption changes appear as broadband bursts, eased animation below 2 Hz, and flicker or shimmer as sustained narrow lines. The spatial spectrogram shows horizontal detail per content band over time; the fine-detail share above 0.18 cycles per pixel tracks text sharpness and density.

These are objective measurements. They do not replace listening and viewing.

## Revisions

| Revision | Status | Output | Voice | Size | Duration | LUFS | True peak | Pause floor | Speech HF>8k | Longest pause | Flicker | Motion <2 Hz | Body detail | Findings |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| copilot-plugins-2026-01 | superseded | copilot-plugins-2026-01-am_michael-kokoro.mp4 | am_michael / kokoro | 1920x1080 | 166.5 s | -16.1 | -1.5 dBTP | -62.1 dBFS | 0.35% | 1.68 s | 0.00 s | 87.4% | 18.8% | none |
| copilot-plugins-2026-02 | superseded | copilot-plugins-2026-02-am_michael-kokoro.mp4 | am_michael / kokoro | 1920x1080 | 166.5 s | -16.1 | -1.5 dBTP | -62.2 dBFS | 0.35% | 1.68 s | 0.00 s | 87.4% | 18.8% | none |
| copilot-plugins-2026-03 | superseded | copilot-plugins-2026-03-am_michael-kokoro.mp4 | am_michael / kokoro | 1920x1080 | 164.2 s | -16.1 | -1.5 dBTP | -64.0 dBFS | 0.35% | 1.68 s | 0.00 s | 87.8% | 19.1% | none |
| copilot-plugins-2026-04 | superseded | copilot-plugins-2026-04-agent-darbotlm-kokoro.mp4 | agent-darbotlm / kokoro | 1920x1080 | 135.3 s | -16.1 | -1.5 dBTP | -71.2 dBFS | 1.26% | 1.55 s | 0.00 s | 87.8% | 19.1% | none |
| copilot-plugins-2026-05 | current | copilot-plugins-2026-05-agent-darbotlm-kokoro.mp4 | agent-darbotlm / kokoro | 1920x1080 | 135.4 s | -16.1 | -1.5 dBTP | -70.9 dBFS | 1.26% | 1.52 s | 0.00 s | 87.8% | 19.1% | none |

## Findings by revision

### copilot-plugins-2026-01 copilot-plugins-2026-01-am_michael-kokoro.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 16.833 s from 1.6 s.
* info: No visible motion for 9.4 s from 25.533 s.
* info: No visible motion for 8.8 s from 38.033 s.
* info: No visible motion for 8.533 s from 46.833 s.
* info: No visible motion for 13.5 s from 57.033 s.
* info: No visible motion for 13.567 s from 70.533 s.
* info: No visible motion for 10.1 s from 91.133 s.
* info: No visible motion for 10.467 s from 114.9 s.
* info: No visible motion for 13.467 s from 127.267 s.
* info: No visible motion for 11.133 s from 140.733 s.
* info: No visible motion for 14.1 s from 151.867 s.

Evidence: [analysis](copilot-plugins-2026-01/copilot-plugins-2026-01-am_michael-kokoro/analysis.json), [spectrogram](copilot-plugins-2026-01/copilot-plugins-2026-01-am_michael-kokoro/spectrogram.jpg), [speech spectrogram](copilot-plugins-2026-01/copilot-plugins-2026-01-am_michael-kokoro/spectrogram-speech.jpg), [video spectrogram](copilot-plugins-2026-01/copilot-plugins-2026-01-am_michael-kokoro/video-spectrogram.jpg), [spatial spectrogram](copilot-plugins-2026-01/copilot-plugins-2026-01-am_michael-kokoro/spatial-spectrogram.jpg), [layers](copilot-plugins-2026-01/copilot-plugins-2026-01-am_michael-kokoro/layers.png), [frames](copilot-plugins-2026-01/copilot-plugins-2026-01-am_michael-kokoro/contact-sheet.jpg).

### copilot-plugins-2026-02 copilot-plugins-2026-02-am_michael-kokoro.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 16.833 s from 1.6 s.
* info: No visible motion for 9.4 s from 25.533 s.
* info: No visible motion for 8.8 s from 38.033 s.
* info: No visible motion for 8.533 s from 46.833 s.
* info: No visible motion for 13.5 s from 57.033 s.
* info: No visible motion for 13.567 s from 70.533 s.
* info: No visible motion for 10.1 s from 91.133 s.
* info: No visible motion for 10.467 s from 114.9 s.
* info: No visible motion for 13.467 s from 127.267 s.
* info: No visible motion for 11.133 s from 140.733 s.
* info: No visible motion for 14.1 s from 151.867 s.

Evidence: [analysis](copilot-plugins-2026-02/copilot-plugins-2026-02-am_michael-kokoro/analysis.json), [spectrogram](copilot-plugins-2026-02/copilot-plugins-2026-02-am_michael-kokoro/spectrogram.jpg), [speech spectrogram](copilot-plugins-2026-02/copilot-plugins-2026-02-am_michael-kokoro/spectrogram-speech.jpg), [video spectrogram](copilot-plugins-2026-02/copilot-plugins-2026-02-am_michael-kokoro/video-spectrogram.jpg), [spatial spectrogram](copilot-plugins-2026-02/copilot-plugins-2026-02-am_michael-kokoro/spatial-spectrogram.jpg), [layers](copilot-plugins-2026-02/copilot-plugins-2026-02-am_michael-kokoro/layers.png), [frames](copilot-plugins-2026-02/copilot-plugins-2026-02-am_michael-kokoro/contact-sheet.jpg).

### copilot-plugins-2026-03 copilot-plugins-2026-03-am_michael-kokoro.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 11.167 s from 1.6 s.
* info: No visible motion for 10.533 s from 105.467 s.
* info: No visible motion for 9.6 s from 122.067 s.
* info: No visible motion for 8.1 s from 135.833 s.
* info: No visible motion for 8.667 s from 155 s.

Evidence: [analysis](copilot-plugins-2026-03/copilot-plugins-2026-03-am_michael-kokoro/analysis.json), [spectrogram](copilot-plugins-2026-03/copilot-plugins-2026-03-am_michael-kokoro/spectrogram.jpg), [speech spectrogram](copilot-plugins-2026-03/copilot-plugins-2026-03-am_michael-kokoro/spectrogram-speech.jpg), [video spectrogram](copilot-plugins-2026-03/copilot-plugins-2026-03-am_michael-kokoro/video-spectrogram.jpg), [spatial spectrogram](copilot-plugins-2026-03/copilot-plugins-2026-03-am_michael-kokoro/spatial-spectrogram.jpg), [layers](copilot-plugins-2026-03/copilot-plugins-2026-03-am_michael-kokoro/layers.png), [frames](copilot-plugins-2026-03/copilot-plugins-2026-03-am_michael-kokoro/contact-sheet.jpg).

### copilot-plugins-2026-04 copilot-plugins-2026-04-agent-darbotlm-kokoro.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 9 s from 1.6 s.

Evidence: [analysis](copilot-plugins-2026-04/copilot-plugins-2026-04-agent-darbotlm-kokoro/analysis.json), [spectrogram](copilot-plugins-2026-04/copilot-plugins-2026-04-agent-darbotlm-kokoro/spectrogram.jpg), [speech spectrogram](copilot-plugins-2026-04/copilot-plugins-2026-04-agent-darbotlm-kokoro/spectrogram-speech.jpg), [video spectrogram](copilot-plugins-2026-04/copilot-plugins-2026-04-agent-darbotlm-kokoro/video-spectrogram.jpg), [spatial spectrogram](copilot-plugins-2026-04/copilot-plugins-2026-04-agent-darbotlm-kokoro/spatial-spectrogram.jpg), [layers](copilot-plugins-2026-04/copilot-plugins-2026-04-agent-darbotlm-kokoro/layers.png), [frames](copilot-plugins-2026-04/copilot-plugins-2026-04-agent-darbotlm-kokoro/contact-sheet.jpg).

### copilot-plugins-2026-05 copilot-plugins-2026-05-agent-darbotlm-kokoro.mp4

* info: Left and right channels carry identical mono narration.
* info: No visible motion for 9 s from 1.6 s.

Evidence: [analysis](copilot-plugins-2026-05/copilot-plugins-2026-05-agent-darbotlm-kokoro/analysis.json), [spectrogram](copilot-plugins-2026-05/copilot-plugins-2026-05-agent-darbotlm-kokoro/spectrogram.jpg), [speech spectrogram](copilot-plugins-2026-05/copilot-plugins-2026-05-agent-darbotlm-kokoro/spectrogram-speech.jpg), [video spectrogram](copilot-plugins-2026-05/copilot-plugins-2026-05-agent-darbotlm-kokoro/video-spectrogram.jpg), [spatial spectrogram](copilot-plugins-2026-05/copilot-plugins-2026-05-agent-darbotlm-kokoro/spatial-spectrogram.jpg), [layers](copilot-plugins-2026-05/copilot-plugins-2026-05-agent-darbotlm-kokoro/layers.png), [frames](copilot-plugins-2026-05/copilot-plugins-2026-05-agent-darbotlm-kokoro/contact-sheet.jpg).

## Comparison images

* [Spectrogram stack](spectrogram-stack.jpg)
* [Video spectrogram stack](video-spectrogram-stack.jpg)
* [Spatial spectrogram stack](spatial-spectrogram-stack.jpg)
* [Frame grid](frames-grid.jpg)
* [Layer activity stack](layers-stack.jpg)
