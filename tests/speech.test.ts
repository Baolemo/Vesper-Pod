import { test } from "node:test";
import assert from "node:assert/strict";
import { detectSpeechSupport, pickChineseVoice, speakText } from "../web/src/lib/speech.ts";

function fakeEnv() {
  const spoken: any[] = [];
  const synth = {
    cancel: () => undefined,
    speak: (u: any) => spoken.push(u),
    getVoices: () => [
      { name: "English", lang: "en-US" },
      { name: "Tingting", lang: "zh-CN" },
    ],
  };
  class FakeUtterance {
    text: string;
    lang = "";
    rate = 1;
    voice: any = null;
    constructor(text: string) {
      this.text = text;
    }
  }
  return { synth, Utterance: FakeUtterance, spoken };
}

test("不支持语音的浏览器：返回可理解的降级提示", () => {
  const a = detectSpeechSupport({ synth: undefined, Utterance: undefined });
  assert.equal(a.supported, false);
  assert.match(a.reason ?? "", /不支持语音朗读/);
  const r = speakText("你好", { synth: undefined, Utterance: undefined });
  assert.equal(r.ok, false);
  assert.equal(r.reason, "unsupported");
});

test("支持语音：朗读中文并选择中文语音，只调用一次 speak", () => {
  const env = fakeEnv();
  assert.equal(detectSpeechSupport({ synth: env.synth, Utterance: env.Utterance }).supported, true);
  const r = speakText("小芽爱学习。", { synth: env.synth, Utterance: env.Utterance });
  assert.equal(r.ok, true);
  assert.equal(env.spoken.length, 1);
  assert.equal(env.spoken[0].text, "小芽爱学习。");
  assert.equal(env.spoken[0].lang, "zh-CN");
  assert.equal(env.spoken[0].voice.name, "Tingting");
});

test("空文本不朗读，给出 empty 原因", () => {
  const env = fakeEnv();
  const r = speakText("   ", { synth: env.synth, Utterance: env.Utterance });
  assert.equal(r.ok, false);
  assert.equal(r.reason, "empty");
  assert.equal(env.spoken.length, 0);
});

test("speak 抛错时不阻塞页面，返回 error", () => {
  const synth = { cancel: () => undefined, speak: () => { throw new Error("boom"); }, getVoices: () => [] };
  class U {
    text: string;
    lang = "";
    rate = 1;
    voice: any = null;
    constructor(t: string) { this.text = t; }
  }
  const r = speakText("测试", { synth, Utterance: U });
  assert.equal(r.ok, false);
  assert.equal(r.reason, "error");
});

test("优先选择中文语音，没有则返回 null", () => {
  assert.equal(pickChineseVoice([{ name: "A", lang: "en-US" }]), null);
  assert.equal(pickChineseVoice([{ name: "A", lang: "en-US" }, { name: "B", lang: "zh-TW" }]).name, "B");
  assert.equal(pickChineseVoice([{ name: "A", lang: "en-US" }, { name: "B", lang: "zh-CN" }]).name, "B");
});
