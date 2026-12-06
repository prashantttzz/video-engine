"""Generate custom music beds and spatial SFX for Monster and Warden locally (zero paid API).

Uses /home/developer/.t3/projects/claude-videos/audio/{dsp,instruments,sfx_gen}.py.
Writes:
  public/monster/music.mp3 + public/monster/sfx/*.wav
  public/warden/music.mp3  + public/warden/sfx/*.wav
Prints each SFX filename, total duration, and exact peak offset (s) for sound.json.
"""
import os
import subprocess
import sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
AUDIO_LIB = ROOT.parent / 'audio'
sys.path.insert(0, str(AUDIO_LIB))

import dsp as D  # noqa: E402
import instruments as I  # noqa: E402
import sfx_gen as G  # noqa: E402


def save_wav(path: Path, x: np.ndarray):
    path.parent.mkdir(parents=True, exist_ok=True)
    x = D.st(x)
    pk = np.abs(x).max()
    if pk > 0.89:
        x = x * (0.89 / pk)
    D.write_wav(str(path), x, bits=24)


def save_mp3(wav_path: Path, mp3_path: Path, x: np.ndarray):
    save_wav(wav_path, x)
    subprocess.run(
        ['ffmpeg', '-y', '-v', 'error', '-i', str(wav_path), '-b:a', '192k', str(mp3_path)],
        check=True,
    )
    wav_path.unlink(missing_ok=True)


def peak_offset(x: np.ndarray) -> float:
    m = np.mean(np.abs(D.st(x)), axis=0)
    win = max(1, D.ns(0.015))
    sm = np.convolve(m, np.ones(win) / win, mode='same')
    return round(float(np.argmax(sm) / D.SR), 3)


def make_ir(dur=0.9, bright=2800, seed=1):
    r = D.rng(seed)
    n = D.ns(dur)
    t = np.arange(n) / D.SR
    ir = np.zeros((2, n))
    for ch in range(2):
        noise = D.lp(r.standard_normal(n), bright)
        env = np.exp(-t / (dur * 0.28))
        ir[ch] = noise * env
    ir /= np.sqrt((ir ** 2).sum()) + 1e-9
    return ir


def place(buf: np.ndarray, sig: np.ndarray, t_s: float, p=0.0, gain=1.0):
    s = sig if sig.ndim == 2 else D.pan(sig, p)
    D.place(buf, s * gain, t_s)


def build_monster_music(dur=73.0):
    r = D.rng(101)
    n = D.ns(dur)
    dry = np.zeros((2, n))
    wet = np.zeros((2, n))
    Q = 0.54  # ~111 bpm

    # Subtle harmonic beds by narrative phase
    chords = [
        (0.0, 14.0, [50, 57, 65], 0.35),   # Dm
        (14.0, 27.0, [48, 55, 64], 0.38),  # C
        (27.0, 38.5, [46, 53, 62], 0.42),  # Bb tension
        (42.5, 58.0, [50, 57, 65], 0.40),  # Dm dark
        (58.0, 72.5, [45, 52, 61], 0.46),  # A7 ominous resolve
    ]
    for a, b, notes, vel in chords:
        freqs = [I.m2f(m) for m in notes]
        p = I.pad(freqs, b - a, vel=vel, r=r, att=0.6, rel=1.0, warm=1500.0, detune=6.0)
        place(wet, p, a, 0.0, 0.52)

    # Rich rhythmic musicbox/vibes ostinato + bass pluck groove throughout
    pat = [62, 69, 65, 69, 62, 70, 69, 65]
    t = 0.15
    idx = 0
    while t < dur - 1.5:
        blackout = 38.5 <= t <= 42.5
        m = pat[idx % len(pat)]
        if t > 52.0 and idx % 4 == 2:
            m -= 1  # sinister semitone bend on act 3
        v_vel = 0.26 if blackout else (0.58 if t < 38.5 else 0.68)
        v = I.vibes(I.m2f(m), vel=v_vel, r=r, dur=0.95, trem=4.5, trem_depth=0.22)
        place(wet, v, t, -0.24 if idx % 2 == 0 else 0.24, 0.62)
        if not blackout and idx % 2 == 0:
            bass_note = 38 if t < 38.5 else (45 if t > 58.0 else 37)
            pl = I.pluck(I.m2f(bass_note), vel=0.68, r=r, dur=0.65, bright=0.48)
            place(dry, pl, t, 0.0, 0.72)
        if not blackout and idx % 2 == 1:
            place(dry, I.brush(vel=0.32, r=r, dur=0.14), t, 0.12 if idx % 4 == 1 else -0.12, 0.42)
        t += Q * 0.5
        idx += 1

    # Power-down sub thump right before blackout gap
    place(dry, I.timpani(I.m2f(38), vel=0.88, r=r, dur=1.6), 38.5, 0.0, 0.72)
    # Finale rising tension pulse
    for k in range(6):
        place(dry, I.timpani(I.m2f(38 + (k // 2)), vel=0.52 + 0.07 * k, r=r, dur=1.1), 62.0 + k * 1.6, 0.0, 0.60)

    rev = D.convolve_st(wet, make_ir(1.0, 2600, 11))
    mix = dry + 0.46 * rev
    mix = D.hp(mix, 70)
    mix = D.peq(mix, 260, -2.5, q=0.9)  # leave crisp pocket for voice body while keeping mid warmth clear
    mix = D.norm_to(mix, -16.0, mode='integrated')
    return D.fades(mix, 0.04, 1.5)


def build_warden_music(dur=73.5):
    r = D.rng(202)
    n = D.ns(dur)
    dry = np.zeros((2, n))
    wet = np.zeros((2, n))
    Q = 0.62  # taut nocturnal suspense pulse

    # Warm suspense pedal chords (Am -> F -> Dm -> E7sus4 -> Am)
    beds = [
        (0.0, 18.0, [45, 52, 60], 0.42),   # Am
        (18.0, 34.5, [41, 48, 57], 0.45),  # F
        (34.5, 56.0, [38, 45, 53], 0.50),  # Dm cold corridor
        (56.0, 72.5, [40, 47, 52], 0.56),  # E drone
    ]
    for a, b, notes, vel in beds:
        freqs = [I.m2f(m) for m in notes]
        p = I.pad(freqs, b - a, vel=vel, r=r, att=0.6, rel=1.2, warm=1450.0, detune=5.0, trem=lambda tt: 1.0 - 0.14 * np.sin(D.TAU * 0.22 * tt))
        place(wet, p, a, 0.0, 0.54)

    # Taut prison clockwork pulse + nocturnal vibes/glock arpeggio throughout
    t = 0.2
    k = 0
    ticks = [69, 72, 71, 69, 64, 69, 72, 76]
    bass_seq = [45, 45, 41, 41, 38, 38, 40, 40]
    while t < dur - 1.5:
        pause_beat = 34.8 <= t <= 38.8
        note = ticks[k % len(ticks)]
        g_vel = 0.24 if pause_beat else (0.46 if t < 35 else 0.56)
        g = I.glock(I.m2f(note), vel=g_vel, r=r, dur=1.2)
        place(wet, g, t, 0.24 if k % 2 == 0 else -0.24, 0.46)
        if not pause_beat and k % 2 == 0:
            bm = bass_seq[min(len(bass_seq) - 1, int(t // 9))]
            place(dry, I.pluck(I.m2f(bm), vel=0.58, r=r, dur=0.75, bright=0.45), t, 0.0, 0.65)
        br = I.brush(vel=0.22 if pause_beat else 0.36, r=r, dur=0.14)
        place(dry, br, t, -0.1, 0.48)
        t += Q
        k += 1

    # Act 3 tunnel sting at ~61s
    place(dry, I.timpani(I.m2f(33), vel=0.82, r=r, dur=2.2), 62.5, 0.0, 0.68)
    place(wet, I.pad([I.m2f(45), I.m2f(52), I.m2f(57)], 9.0, vel=0.56, r=r, att=0.4, rel=2.0, warm=1500.0), 63.0, 0.0, 0.55)

    rev = D.convolve_st(wet, make_ir(1.25, 2500, 22))
    mix = dry + 0.48 * rev
    mix = D.hp(mix, 70)
    mix = D.peq(mix, 260, -2.5, q=0.9)
    mix = D.norm_to(mix, -16.0, mode='integrated')
    return D.fades(mix, 0.04, 1.8)


def make_sfx_pack():
    r = D.rng(303)
    info = {}

    def emit(film: str, name: str, arr: np.ndarray, target_lufs=-14.0):
        x = D.st(D.norm_to(arr, target_lufs, mode='momentary'))
        out = ROOT / 'public' / film / 'sfx' / name
        save_wav(out, x)
        info[f'{film}/{name}'] = (round(x.shape[1] / D.SR, 3), peak_offset(x))

    # ---- MONSTER SFX ----
    # 1. electric spark / charger zap
    t = D.tt(0.9)
    buzz = np.sin(D.TAU * 120 * t) * 0.35 + D.bp(r.standard_normal(len(t)), 1800, 6500, 2) * np.exp(-((t - 0.18) / 0.11) ** 2)
    zaps = G.stick_slip(0.9, 65, r, jitter=0.45)
    zap_body = D.resbank(zaps, [(1900, 12, 1.0), (3700, 14, 0.8), (6200, 16, 0.6)])
    emit('monster', 'arc_zap.wav', D.fades(buzz * np.exp(-t / 0.25) + zap_body * 1.8, 0.004, 0.12))

    # 2. ocean wave / beach wash
    w = G.water_bed(2.2, r, close=0.7, slosh_rate=0.45)
    surf = D.bp(r.standard_normal(D.ns(2.2)), 180, 1400, 1) * np.hanning(D.ns(2.2)) ** 1.3 * 0.7
    emit('monster', 'beach_waves.wav', D.fades(w + D.st(surf), 0.15, 0.45), -16.0)

    # 3. hatch pop (zipper + shell crack + tiny squeak)
    pop = G.wood_crack(r) * 0.65
    t2 = D.tt(0.32)
    squeak = np.sin(D.phase(920 + 480 * np.exp(-t2 / 0.08))) * np.exp(-t2 / 0.11) * 0.45
    buf = np.zeros(D.ns(0.85))
    G._place_mono(buf, pop[:D.ns(0.4)], 0.05)
    G._place_mono(buf, squeak, 0.26)
    emit('monster', 'hatch_pop.wav', D.fades(buf, 0.003, 0.1))

    # 4. firecracker sparks
    sp = G.clink(r, 3400, 0.9, 1.4) + D.hp(r.standard_normal(D.ns(0.9)), 2400) * np.exp(-D.tt(0.9) / 0.09) * 0.7
    sp2 = G.rattle(0.7, r, density=28, heavy=False) * 0.8
    buf = np.zeros(D.ns(1.0))
    G._place_mono(buf, sp, 0.05)
    G._place_mono(buf, sp2, 0.12)
    emit('monster', 'firecracker_spark.wav', D.fades(buf, 0.002, 0.15))

    # 5. freeze ice crystallize
    ice_hits = np.zeros(D.ns(1.4))
    for k, fk in enumerate([1950, 2600, 3400, 4200, 5100]):
        G._place_mono(ice_hits, I.glock(fk, 0.75, r, 0.55), 0.06 + k * 0.07)
    G._place_mono(ice_hits, G.wood_crack(r) * 0.85, 0.25)
    emit('monster', 'ice_freeze.wav', D.fades(ice_hits, 0.004, 0.2))

    # 6. charger bite / crunch
    cr1 = G.timber_tear(r, 0.45) * 0.85
    cr2 = D.bp(r.standard_normal(D.ns(0.55)), 600, 2800, 2) * np.exp(-D.tt(0.55) / 0.06)
    emit('monster', 'crunch_bite.wav', D.fades(cr1[:D.ns(0.45)] + cr2[:D.ns(0.45)], 0.003, 0.08))

    # 7. whole street power out (heavy breaker clunk + descending transformer hum)
    tp = D.tt(1.7)
    down = np.sin(D.phase(140 * np.exp(-tp * 2.1) + 28)) * np.exp(-tp / 0.65) * 0.85
    G._place_mono(down, G.push_thump(r), 0.04)
    G._place_mono(down, G.clink(r, 1100, 0.18, 0.9), 0.04)
    emit('monster', 'power_out.wav', D.fades(down, 0.004, 0.25), -11.0)

    # 8. car alarm dual chirp in distance
    tc = D.tt(1.6)
    horn = np.zeros_like(tc)
    for st0 in [0.08, 0.52, 0.96]:
        env = ((tc >= st0) & (tc <= st0 + 0.16)).astype(float)
        sig = np.sin(D.TAU * 485 * tc) * 0.6 + np.sin(D.TAU * 612 * tc) * 0.45
        horn += D.bp(sig, 380, 1800, 2) * env
    emit('monster', 'car_alarm.wav', D.fades(horn, 0.005, 0.12), -16.0)

    # 9. garage door metal rattle
    gr = G.chain_groan(1.3, r, 0.3, 0.9, 18, 32) + D.lp(G.rattle(1.3, r, 22, heavy=True), 1600) * 0.55
    emit('monster', 'garage_rattle.wav', D.fades(gr, 0.04, 0.18), -15.0)

    # 10. electric purr / sub threat
    tp2 = D.tt(1.8)
    purr = (np.sin(D.TAU * 60 * tp2) + 0.45 * np.sin(D.TAU * 120 * tp2)) * (0.55 + 0.45 * np.sin(D.TAU * 6.5 * tp2))
    emit('monster', 'purr_threat.wav', D.fades(purr * np.hanning(len(tp2)), 0.08, 0.25), -15.0)

    # ---- WARDEN SFX ----
    # 1. wooden crate creak + brass latch
    w1 = G.creak(0.65, r, 90, 150) * 0.8
    w2 = G.clink(r, 2900, 0.14, 1.0)
    b = np.zeros(D.ns(0.95))
    G._place_mono(b, w2, 0.06)
    G._place_mono(b, w1, 0.22)
    emit('warden', 'box_latch.wav', D.fades(b, 0.004, 0.12))

    # 2. gray rat tiny claws scurrying
    sc = G.rattle(1.0, r, density=24, heavy=False) * 0.45 + D.bp(r.standard_normal(D.ns(1.0)), 1400, 4800, 2) * np.exp(-D.tt(1.0) / 0.45) * 0.18
    emit('warden', 'rat_scurry.wav', D.fades(sc, 0.02, 0.18), -17.0)

    # 3. ceramic mug set down softly / sip
    mug = np.zeros(D.ns(0.35))
    G._place_mono(mug, G.clink(r, 1450, 0.18, 0.7) * 0.55, 0.02)
    G._place_mono(mug, G.stroll_step(r, 0.2) * 0.45, 0.02)
    emit('warden', 'coffee_sip.wav', D.fades(mug, 0.005, 0.08), -16.0)

    # 4. urgent coffee mug slammed down on desk
    slam = G.push_thump(r)
    cl = G.clink(r, 1750, 0.22, 1.2)
    b = np.zeros(D.ns(0.7))
    G._place_mono(b, slam[:D.ns(0.45)], 0.04)
    G._place_mono(b, cl, 0.05)
    emit('warden', 'mug_slam.wav', D.fades(b, 0.003, 0.14), -11.0)

    # 5. heavy boots rushing corridor
    boots = np.zeros(D.ns(1.6))
    for i in range(6):
        G._place_mono(boots, G.boot(r, hard=0.95)[:D.ns(0.24)], 0.08 + i * 0.24)
    emit('warden', 'corridor_boots.wav', D.fades(boots, 0.01, 0.15), -14.0)

    # 6. iron cell bars clank
    bars = G.clink(r, 640, 0.65, 0.9) + G.clink(r, 1280, 0.65, 1.0) * 0.65
    emit('warden', 'cell_clank.wav', D.fades(bars, 0.003, 0.2))

    # 7. cold breeze draft from tunnel
    br = G.breeze(1.6, r, level=1.0, gust=0.35, bright=1350)
    emit('warden', 'cold_breeze.wav', D.fades(br, 0.18, 0.35), -16.5)

    # 8. loose concrete tile pried/scraped
    scr = np.zeros(D.ns(0.95))
    G._place_mono(scr, G.creak(0.85, r, 65, 115, modes=G.TIMBER, rough=0.25, noise=0.18), 0.0)
    G._place_mono(scr, G.wood_crack(r) * 0.55, 0.05)
    emit('warden', 'tile_pry.wav', D.fades(scr, 0.01, 0.15), -13.0)

    # 9. tunnel reveal boom + water drip
    bm = np.zeros(D.ns(2.0))
    G._place_mono(bm, I.timpani(44.0, 0.95, r, 1.8), 0.08)
    G._place_mono(bm, G.bubbles(0.5, r, 3.0, 600, 1600), 0.75)
    emit('warden', 'reveal_boom.wav', D.fades(bm, 0.005, 0.35), -11.5)

    return info


if __name__ == '__main__':
    if '--sfx-only' not in sys.argv:
        print('Generating Monster music bed...')
        save_mp3(ROOT / 'public/monster/music_tmp.wav', ROOT / 'public/monster/music.mp3', build_monster_music())
        print('Generating Warden music bed...')
        save_mp3(ROOT / 'public/warden/music_tmp.wav', ROOT / 'public/warden/music.mp3', build_warden_music())
    print('Generating SFX packs...')
    info = make_sfx_pack()
    for k, (dur, pk) in sorted(info.items()):
        print(f'  {k:32s} dur={dur:5.3f}s  peak={pk:5.3f}s')
