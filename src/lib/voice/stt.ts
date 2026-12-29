interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as Record<string, SpeechRecognitionCtor | undefined>;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSttSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export interface SttController {
  start: () => boolean;
  stop: () => void;
  abort?: () => void;
}

export function createSttController(callbacks: {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
}): SttController {
  let recognition: SpeechRecognitionLike | null = null;
  let finalBuffer = '';
  let aborted = false;

  return {
    start() {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        callbacks.onError('Speech recognition is unavailable in this browser. Use tap-to-speak chips below.');
        return false;
      }
      try {
        aborted = false;
        recognition = new Ctor();
        recognition.lang = 'en-US';
        recognition.continuous = true;
        recognition.interimResults = true;
        finalBuffer = '';

        recognition.onresult = (event) => {
          if (aborted) return;
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const chunk = res[0]?.transcript ?? '';
            if (res.isFinal) {
              finalBuffer += `${chunk} `;
            } else {
              interim += chunk;
            }
          }
          const combined = `${finalBuffer}${interim}`.trim();
          if (combined) callbacks.onInterim(combined);
        };

        recognition.onerror = (event) => {
          if (aborted) return;
          const msg =
            event.error === 'not-allowed' || event.error === 'service-not-allowed'
              ? 'Microphone permission denied — tap any reply chip below to keep practicing smoothly!'
              : event.error === 'no-speech'
                ? 'No speech detected — tap the mic again or choose a reply chip below.'
                : event.error === 'audio-capture'
                  ? 'No microphone detected — you can type or tap a reply chip below.'
                  : event.error === 'network'
                    ? 'Speech recognition network error — check connection or use tap-to-speak chips.'
                    : `Mic error (${event.error}) — tap-to-speak chips are ready.`;
          callbacks.onError(msg);
        };

        recognition.onend = () => {
          const cleaned = finalBuffer.trim();
          finalBuffer = '';
          if (!aborted && cleaned) callbacks.onFinal(cleaned);
          if (!aborted) callbacks.onEnd();
        };

        recognition.start();
        return true;
      } catch {
        callbacks.onError('Could not access microphone — use tap-to-speak chips below.');
        return false;
      }
    },
    stop() {
      if (recognition) {
        try {
          recognition.stop();
        } catch {
          // ignore
        }
      }
    },
    abort() {
      aborted = true;
      finalBuffer = '';
      if (recognition) {
        try {
          recognition.onresult = null;
          recognition.onerror = null;
          recognition.onend = null;
          recognition.stop();
        } catch {
          // ignore
        }
        recognition = null;
      }
    },
  };
}
