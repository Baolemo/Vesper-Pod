import { useSpeech } from "../lib/useSpeech";

export function ReadButton({ text, enabled, label = "🔊 朗读", className = "" }: { text: string; enabled: boolean; label?: string; className?: string }) {
  const { supported, notice, speak, stop, speaking } = useSpeech(enabled);
  if (!enabled) return null;
  return (
    <span className={`read-btn ${className}`}>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={!supported}
        onClick={() => speak(text)}
        title={supported ? "点击朗读（只在你点击时播放）" : notice}
      >
        {label}
      </button>
      {speaking && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={stop}>
          停止
        </button>
      )}
      {notice && <span className="read-notice">{notice}</span>}
    </span>
  );
}
