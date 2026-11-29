"""Transcription au mot près (français par défaut) d'une vidéo ou d'un audio, avec faster-whisper."""
import pathlib

from moteur.commun import Erreur, ecrire_json, lancer


def _essai(pcm, modele, appareil, calcul, langue, amorce):
    from faster_whisper import WhisperModel
    m = WhisperModel(modele, device=appareil, compute_type=calcul)
    segments, infos = m.transcribe(pcm, language=langue, word_timestamps=True, initial_prompt=amorce or None,
                                   vad_filter=True, vad_parameters={"min_silence_duration_ms": 250}, beam_size=5)
    resultat = []
    for s in segments:  # le calcul a lieu ici : les erreurs GPU apparaissent pendant l'itération
        mots = [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3), "p": round(w.probability, 2)}
                for w in (s.words or []) if w.word.strip()]
        if mots:
            resultat.append({"debut": mots[0]["s"], "fin": mots[-1]["e"], "texte": s.text.strip(), "words": mots})
    return resultat, infos


def transcrire(source, sortie=None, langue="fr", modele="small", vocabulaire=()):
    source = pathlib.Path(source)
    if not source.is_file():
        raise Erreur(f"Fichier introuvable : {source}")
    sortie = pathlib.Path(sortie) if sortie else source.with_name(source.stem + ".mots.json")
    try:
        import numpy as np
        import ctranslate2
    except ImportError:
        raise Erreur("faster-whisper n'est pas installé : pip install -r requirements.txt") from None
    pcm = np.frombuffer(lancer(["ffmpeg", "-v", "error", "-i", str(source), "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"]).stdout, np.float32)
    if len(pcm) < 1600:
        raise Erreur("Ce fichier ne contient pas de son exploitable.")
    amorce = ", ".join(vocabulaire) + "." if vocabulaire else ""
    langue = None if langue in (None, "", "auto") else langue
    appareil = ("cuda", "float16") if ctranslate2.get_cuda_device_count() else ("cpu", "int8")
    try:
        segments, infos = _essai(pcm, modele, *appareil, langue, amorce)
    except Exception as e:  # bibliothèques CUDA absentes, mémoire GPU insuffisante...
        if appareil[0] != "cuda":
            raise
        print(f"  GPU indisponible ({str(e).splitlines()[0][:90]}) : passage sur le processeur.")
        segments, infos = _essai(pcm, modele, "cpu", "int8", langue, amorce)
    ecrire_json(sortie, segments)
    return {"sortie": str(sortie), "langue": infos.language, "mots": sum(len(s["words"]) for s in segments),
            "texte": " ".join(s["texte"] for s in segments)}
