import type { SessionState } from "./types";

/**
 * Bips de session, sans fichier audio.
 * Un son aigu et court pour une bonne saisie, un son plus grave pour une erreur.
 * Si l'API manque ou refuse de jouer, rien ne se passe.
 */

let ctx: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext;
  if (typeof Ctor !== "function") return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  return ctx;
}

/** À appeler pendant un geste (clic, touche) pour que le navigateur autorise le son. */
export function unlockSounds(): void {
  const ac = audioContext();
  if (!ac || ac.state !== "suspended") return;
  void ac.resume().catch(() => {
    /* repli silencieux */
  });
}

function tone(frequency: number, duration: number, volume: number): void {
  const ac = audioContext();
  if (!ac) return;
  const start = () => {
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      /* repli silencieux */
    }
  };
  if (ac.state === "suspended") {
    void ac
      .resume()
      .then(start)
      .catch(() => {
        /* repli silencieux */
      });
    return;
  }
  start();
}

/** Petit son clair : la saisie est bonne. */
export function playOk(): void {
  tone(880, 0.09, 0.07);
}

/** Son plus grave : la saisie est fausse, ou l'accord est inconnu. */
export function playError(): void {
  tone(196, 0.16, 0.09);
}

type FeedbackSnap = {
  index: number;
  noticeNonce: number;
};

export function feedbackSnap(session: SessionState): FeedbackSnap {
  return {
    index: session.index,
    noticeNonce: session.notice?.nonce ?? 0,
  };
}

/**
 * Si l'avertissement et la sortie vocale sont actifs, en caractères comme en texte :
 * juste → ok, erreur ou accord inconnu → bad.
 * Retour arrière, aperçu et recommencer ne jouent rien.
 */
export function charFeedback(prev: FeedbackSnap, session: SessionState): "ok" | "bad" | null {
  if (!session.config.warn || !session.config.speech) return null;
  const nonce = session.notice?.nonce ?? 0;
  if (session.notice?.tone === "bad" && nonce !== prev.noticeNonce) return "bad";
  if (session.index <= prev.index) return null;
  const last = session.answers[session.index - 1];
  return last?.correct ? "ok" : null;
}
