"""Rythme d'une musique : temps, temps forts et tempo (flux spectral, sans modèle d'IA)."""
import numpy as np
from scipy import signal

from moteur.commun import lancer, ecrire_json


def analyser(audio_path, sr=22050, hop=512, min_gap=0.32):
    pcm = np.frombuffer(lancer(["ffmpeg", "-v", "error", "-i", str(audio_path), "-vn", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"]).stdout, np.float32)
    if len(pcm) < sr:
        return {"bpm": 120.0, "duree": round(len(pcm) / sr, 3), "temps": [], "temps_forts": []}

    freqs, times, Zxx = signal.stft(pcm, fs=sr, nperseg=1024, noverlap=1024 - hop)
    mag = np.abs(Zxx)
    # Emphasize low-end kick/bass (40-180 Hz) + transient snap (2k-6k Hz)
    low_mask = (freqs >= 40) & (freqs <= 180)
    high_mask = (freqs >= 1800) & (freqs <= 6000)
    flux_low = np.maximum(0.0, np.diff(mag[low_mask, :], axis=1, prepend=mag[low_mask, :1])).mean(axis=0)
    flux_all = np.maximum(0.0, np.diff(mag, axis=1, prepend=mag[:, :1])).mean(axis=0)
    flux_hi = np.maximum(0.0, np.diff(mag[high_mask, :], axis=1, prepend=mag[high_mask, :1])).mean(axis=0)

    novelty = 0.55 * (flux_low / (flux_low.max() + 1e-8)) + 0.30 * (flux_all / (flux_all.max() + 1e-8)) + 0.15 * (flux_hi / (flux_hi.max() + 1e-8))
    # Local adaptive threshold
    win = max(5, int(0.6 * sr / hop))
    baseline = signal.convolve(novelty, np.ones(win) / win, mode="same")
    salience = np.maximum(0.0, novelty - baseline * 1.15)

    min_dist = max(1, int(min_gap * sr / hop))
    prom = max(0.04, np.percentile(salience, 82))
    peaks, props = signal.find_peaks(salience, distance=min_dist, prominence=prom)
    beat_times = [round(float(times[p]), 3) for p in peaks]
    strengths = [float(salience[p]) for p in peaks]

    # Estimate BPM from median inter-onset interval
    bpm = 120.0
    if len(beat_times) >= 4:
        iois = np.diff(beat_times)
        valid = iois[(iois >= 0.28) & (iois <= 1.2)]
        if len(valid) > 0:
            bpm = round(60.0 / float(np.median(valid)), 1)
            while bpm < 75:
                bpm = round(bpm * 2, 1)
            while bpm > 175:
                bpm = round(bpm / 2, 1)

    strong_thresh = np.percentile(strengths, 72) if strengths else 0.0
    forts = [t for t, st in zip(beat_times, strengths) if st >= strong_thresh]

    return {
        "bpm": bpm,
        "duree": round(len(pcm) / sr, 3),
        "temps": beat_times,
        "temps_forts": forts,
    }


def rythme(source, sortie, ecart_min=0.32):
    resultat = analyser(source, min_gap=ecart_min)
    ecrire_json(sortie, resultat)
    return {"sortie": str(sortie), "bpm": resultat["bpm"], "temps": len(resultat["temps"]), "temps_forts": len(resultat["temps_forts"])}
