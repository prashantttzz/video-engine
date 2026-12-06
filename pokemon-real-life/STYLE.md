# Style Targets (`reverse-video` Teardown of Reference Shorts)

Measured on Infinix (`opencode/mimo-v2.6-flash-free` via `reverse-video/measure.py` + Canny detail/framing analysis across `teardown/{ricks_mine,ricks_space,ricks_tunnel,rivalbays_jet}` — all `1080×1920`, `30 fps`, `51–61 s`):

| Metric | `ricks_mine` | `ricks_space` | `ricks_tunnel` | `rivalbays_jet` | Target Band (Our Films) |
|---|---:|---:|---:|---:|---|
| **Cuts / min** | 24.5 | 17.6 | 8.7 | 31.5 | **8.7 – 24.5** (smooth joins; word-locked) |
| **Shot median (p10 / p90)** | 1.72 s (0.63 / 5.41) | 1.77 s (0.36 / 7.67) | 5.43 s (1.81 / 11.88) | 1.22 s (0.32 / 3.69) | **1.7 – 5.4 s** (>= 1.8 s cuts) |
| **Camera moving % / locked %** | 98.8% / 0.0% | 96.9% / 1.2% | 100.0% / 0.0% | 33.6% / 63.9% | **97% – 100% moving** (drift + handheld + push) |
| **Brightness (luma)** | 0.384 | 0.247 | 0.466 | 0.375 | **0.25 – 0.46** (tunnel/dark >= 0.28, high white peak) |
| **Black (p3) / White (p97)** | 0.121 / 0.809 | 0.006 / 0.838 | 0.157 / 0.881 | 0.090 / 0.714 | **Black 0.09–0.15 / White 0.80–0.88** |
| **Saturation** | 0.538 | 0.480 | 0.262 | 0.393 | **0.26 – 0.54** |
| **Detail (edge %)** | 6.81% | 4.92% | 6.88% | 6.36% | **4.9% – 6.9%** |
| **Music coverage / vs voice** | 96.9% / −16.8 dB | 100.0% / −17.5 dB | 91.3% / −17.7 dB | 90.1% / −10.7 dB | **91–100% bed at −17.5 to −18.5 dB under voice** |
| **Master loudness** | −14.1 LUFS (TP −1.7) | −14.1 LUFS (TP −1.8) | −14.1 LUFS (TP −1.9) | −14.1 LUFS (TP −1.5) | **−14.0 LUFS, TP <= −1.0 dBTP** |
| **Speech rate** | 227 wpm (99.8%) | 202 wpm (99.5%) | 235 wpm (99.9%) | 233 wpm (84.1%) | **202 – 235 wpm** (ours: 210 WPM / 3.5 w/s) |
| **Captions** | 1 word, y=70.4%, lead −0.147 s | 1 word, y=70.5%, lead −0.140 s | 1 word, y=70.4%, lead −0.141 s | 4 words, y=15.1%, 3 lines | **1 word, y=0.704, lead ~0.14 s, white + black ink** |
| **Cuts locked to word starts** | 83–92% | 83–92% | 83–92% | 55.6% | **>= 85% anchored via `at()`** |
