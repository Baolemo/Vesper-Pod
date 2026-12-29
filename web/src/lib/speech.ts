// 浏览器语音朗读工具：仅由用户主动点击触发；支持可用性检测与降级
export interface SpeechEnv {
  synth?: any;
  Utterance?: any;
}

export interface SpeechAvailability {
  supported: boolean;
  reason?: string;
}

export function detectSpeechSupport(env: SpeechEnv = {}): SpeechAvailability {
  const win = typeof window !== "undefined" ? (window as any) : undefined;
  const synth = env.synth ?? win?.speechSynthesis;
  const Utterance = env.Utterance ?? win?.SpeechSynthesisUtterance;
  if (!synth || typeof synth.speak !== "function" || !Utterance) {
    return { supported: false, reason: "当前浏览器不支持语音朗读，可以看文字继续学习。" };
  }
  return { supported: true };
}

export function pickChineseVoice(voices: any[]): any | null {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  return (
    voices.find((v) => typeof v?.lang === "string" && /^zh[-_]CN/i.test(v.lang)) ??
    voices.find((v) => typeof v?.lang === "string" && /^zh/i.test(v.lang)) ??
    null
  );
}

export interface SpeakOptions extends SpeechEnv {
  lang?: string;
  rate?: number;
}

export interface SpeakResult {
  ok: boolean;
  reason?: "unsupported" | "empty" | "error";
}

/** 朗读一段文字。只应绑定到用户点击事件上调用。 */
export function speakText(text: string, opts: SpeakOptions = {}): SpeakResult {
  const avail = detectSpeechSupport(opts);
  if (!avail.supported) return { ok: false, reason: "unsupported" };
  if (typeof text !== "string" || text.trim().length === 0) return { ok: false, reason: "empty" };
  const win = typeof window !== "undefined" ? (window as any) : undefined;
  const synth = opts.synth ?? win?.speechSynthesis;
  const Utterance = opts.Utterance ?? win?.SpeechSynthesisUtterance;
  try {
    synth.cancel?.();
    const u = new Utterance(text.trim().slice(0, 600));
    u.lang = opts.lang ?? "zh-CN";
    u.rate = opts.rate ?? 0.95;
    const voice = pickChineseVoice(synth.getVoices?.() ?? []);
    if (voice) u.voice = voice;
    synth.speak(u);
    return { ok: true };
  } catch {
    return { ok: false, reason: "error" };
  }
}

export function stopSpeaking(synth?: any): void {
  const win = typeof window !== "undefined" ? (window as any) : undefined;
  const s = synth ?? win?.speechSynthesis;
  try {
    s?.cancel?.();
  } catch {
    /* ignore */
  }
}
