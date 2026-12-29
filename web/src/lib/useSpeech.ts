import { useCallback, useEffect, useState } from "react";
import { detectSpeechSupport, speakText, stopSpeaking } from "./speech";

export function useSpeech(enabled: boolean) {
  const [supported, setSupported] = useState(true);
  const [notice, setNotice] = useState("");
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    const a = detectSpeechSupport();
    setSupported(a.supported);
    if (!a.supported) setNotice(a.reason ?? "");
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!enabled) {
        setNotice("家长已在「成长档案」关闭朗读，可以看文字继续学习。");
        return false;
      }
      const r = speakText(text);
      if (!r.ok) {
        setSupported(false);
        setNotice(r.reason === "unsupported" ? "当前浏览器不支持语音朗读，可以看文字继续学习。" : "朗读暂时不可用，可以看文字继续学习。");
        return false;
      }
      setSpeaking(true);
      setNotice("");
      return true;
    },
    [enabled],
  );

  const stop = useCallback(() => {
    stopSpeaking();
    setSpeaking(false);
  }, []);

  return { supported, speaking, notice, speak, stop };
}
