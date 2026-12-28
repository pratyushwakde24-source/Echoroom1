export interface SpeechVoiceOptions {
  voiceHint?: string;
  pitch?: number;
  rate?: number;
  volume?: number;
  onStart?: () => void;
  onEnd?: () => void;
}

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore browser synthesis errors
  }
}

export function speakText(text: string, options: SpeechVoiceOptions = {}): void {
  if (!isTtsSupported() || !text.trim()) {
    options.onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.pitch = options.pitch ?? 1;
    utterance.rate = options.rate ?? 0.98;
    utterance.volume = options.volume ?? 0.95;

    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
      const matched = options.voiceHint
        ? englishVoices.find((v) => v.name.toLowerCase().includes(options.voiceHint!.toLowerCase()))
        : undefined;
      utterance.voice = matched ?? englishVoices[0] ?? voices[0];
    }

    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onEnd?.();

    window.speechSynthesis.speak(utterance);
  } catch {
    options.onEnd?.();
  }
}
