// AI 服务：MockAIProvider（离线演示）与 OpenAICompatibleProvider（服务端配置）
export interface QuestionDraft {
  island: string;
  type: string;
  prompt: string;
  payload: Record<string, any>;
  answer: any;
  explanation: string;
  status: "draft";
  sourceType: "ai_generated";
}

export interface HintInput {
  prompt: string;
  step: string;
  island?: string;
}

export interface ReportInput {
  nickname: string;
  grade: number;
  levelsCompleted: number;
  questions: number;
  firstAccuracy: number;
  minutes: number;
  weakPoints: string[];
}

export interface CreativeInput {
  template: string;
  role?: string;
  scene?: string;
  goal?: string;
  age?: number;
}

export interface CreativeDraft {
  suggestions: string[];
  declaration: string;
  source: "mock" | "model";
}

export interface AIService {
  provider: string;
  generateQuestions(input: { island: string; topic?: string; count?: number }): Promise<QuestionDraft[]>;
  generateHint(input: HintInput): Promise<string>;
  generateParentSummary(input: ReportInput): Promise<string>;
  generateCreativeDraft(input: CreativeInput): Promise<CreativeDraft>;
}

const ISLAND_TEMPLATES: Record<string, { prompt: string; options: string[]; answer: string; explanation: string }[]> = {
  know: [
    { prompt: "下面哪一项是人工智能的本领？", options: ["听懂你说话并回答问题", "把桌子刷成蓝色", "把纸折起来", "拧开瓶盖"], answer: "听懂你说话并回答问题", explanation: "听懂这句话并回答，用到了语音识别和内容生成。" },
    { prompt: "AI 要通过什么才能学会一件事？", options: ["很多带标签的数据", "一次机会", "更多的电池", "更大的屏幕"], answer: "很多带标签的数据", explanation: "AI 从大量数据里找规律，数据就是它的粮食。" },
  ],
  data: [
    { prompt: "下面哪一张照片是「脏数据」？", options: ["糊掉看不清的照片", "清楚的照片", "标签正确的照片", "亮度合适的照片"], answer: "糊掉看不清的照片", explanation: "看不清的照片会干扰学习，需要清理。" },
    { prompt: "为什么给 AI 的数据要均衡？", options: ["不然它会偏向看得多的那种", "因为数字要整齐", "因为照片会占地方", "因为老师喜欢"], answer: "不然它会偏向看得多的那种", explanation: "数据不均衡，AI 会对某一种情况特别熟悉。" },
  ],
  train: [
    { prompt: "小芽学习的正确顺序是什么？", options: ["输入 → 处理 → 输出", "输出 → 输入 → 处理", "处理 → 输出 → 输入", "输入 → 输出 → 输入"], answer: "输入 → 处理 → 输出", explanation: "先给数据，再找规律，最后给出判断。" },
    { prompt: "测试 AI 时，为什么要用没见过的图片？", options: ["才能知道它是不是真的学会了", "因为图片不够用", "因为它喜欢新图片", "因为新的比较好看"], answer: "才能知道它是不是真的学会了", explanation: "见过的图片可能只是被记住了。" },
  ],
  talk: [
    { prompt: "下面哪一句话能让 AI 更明白你的要求？", options: ["画一只戴着红围巾的白色小猫，在雪地里", "画个东西", "快画", "小猫"], answer: "画一只戴着红围巾的白色小猫，在雪地里", explanation: "有颜色、有细节、有地点，要求就清楚了。" },
    { prompt: "提示词的四个要素是什么？", options: ["角色、任务、细节、格式", "颜色、形状、大小、位置", "一二三四", "图片、声音、视频、文字"], answer: "角色、任务、细节、格式", explanation: "四块积木拼成一条完整的魔法指令。" },
  ],
  detect: [
    { prompt: "下面哪一项是 AI 生成图片常见的破绽？", options: ["手指脚趾的数量不对", "画面特别清楚", "颜色特别好看", "照片很大"], answer: "手指脚趾的数量不对", explanation: "AI 画手的时候常常把指头画多或画少。" },
    { prompt: "听到「熟人」在电话里要钱，应该怎么做？", options: ["先挂断，用平时的号码回拨确认", "马上转账", "继续聊一会儿", "发个红包"], answer: "先挂断，用平时的号码回拨确认", explanation: "声音可以被模仿，核实最重要。" },
  ],
  create: [
    { prompt: "用 AI 创作时，作品最后的决定由谁来做？", options: ["我自己", "AI", "随机决定", "不用决定"], answer: "我自己", explanation: "AI 给建议，我做选择和修改。" },
    { prompt: "「AI 协作声明」是用来做什么的？", options: ["说明哪些是 AI 帮的、哪些是我自己想的", "给作品打分", "让作品更好看", "用来评奖"], answer: "说明哪些是 AI 帮的、哪些是我自己想的", explanation: "诚实说明分工，是对作品的负责。" },
  ],
};

class MockAIProvider implements AIService {
  provider = "mock";

  async generateQuestions(input: { island: string; topic?: string; count?: number }): Promise<QuestionDraft[]> {
    const tpl = ISLAND_TEMPLATES[input.island] ?? ISLAND_TEMPLATES.know;
    const count = Math.max(1, Math.min(5, input.count ?? 2));
    const out: QuestionDraft[] = [];
    for (let i = 0; i < count; i++) {
      const t = tpl[i % tpl.length];
      out.push({
        island: input.island,
        type: "single_choice",
        prompt: input.topic ? `【${input.topic}】${t.prompt}` : t.prompt,
        payload: { options: t.options.map((text, idx) => ({ id: "abcdefgh"[idx], text })) },
        answer: t.answer,
        explanation: t.explanation,
        status: "draft",
        sourceType: "ai_generated",
      });
    }
    return out;
  }

  async generateHint(input: HintInput): Promise<string> {
    const map: Record<string, string> = {
      observe: "先慢慢看一遍题目里的图片或文字，把注意力放在细节上。",
      predict: "先猜一猜，不管对错都没关系，等会儿动手验证一下。",
      try: "动手试一试，做错了可以重来，观察结果有什么变化。",
      explain: "想一想：刚才为什么会这样？把理由说清楚。",
    };
    return map[input.step] ?? "再读一遍题目，把关键词圈出来。";
  }

  async generateParentSummary(input: ReportInput): Promise<string> {
    const acc = Math.round(input.firstAccuracy);
    const weak = input.weakPoints.length ? `下一步可以重点关注：${input.weakPoints.slice(0, 2).join("、")}。` : "目前各知识点掌握得比较均衡。";
    return `${input.nickname}（${input.grade} 年级）共完成 ${input.levelsCompleted} 个关卡、${input.questions} 道题，首次正确率 ${acc}%，有效学习 ${input.minutes} 分钟。${weak}建议保持每次 10–15 分钟的短时探索，先预测再验证。`;
  }

  async generateCreativeDraft(input: CreativeInput): Promise<CreativeDraft> {
    const goal = input.goal || "完成一个小故事";
    let suggestions: string[];
    if (input.template === "storybook") {
      suggestions = [
        `主角遇到一个小难题，然后用一个聪明的办法解决了它，目标：${goal}。`,
        "主角请来一位意想不到的朋友帮忙，在关键时刻一起完成目标。",
        "故事发生在一个特别的地方（月球、海底或云朵上），把目标变成一场小小的冒险。",
      ];
    } else if (input.template === "mathgame") {
      suggestions = [
        "做一个「凑十」小游戏：点击两张数字卡片，加起来等于 10 就得分。",
        "做一个「图形分类」小游戏：把圆形、三角形和正方形放进正确的盒子里。",
        "做一个「猜数」小游戏：AI 报出一个数，你猜它比 10 大还是小。",
      ];
    } else {
      suggestions = [
        "在学校里向同学介绍你的 AI 小助手，说说它帮了你什么。",
        "在科技馆里和机器人一起完成任务，遇到问题一起想办法。",
        "在家里请 AI 帮你挑选一本好书，并说说你喜不喜欢它的推荐。",
      ];
    }
    return {
      suggestions,
      declaration: "小芽提供了三个建议，我选择了其中一个并进行了修改。",
      source: "mock",
    };
  }
}

class OpenAICompatibleProvider implements AIService {
  provider = "openai-compatible";
  private baseUrl: string;
  private model: string;
  private apiKey: string;
  private timeoutMs: number;
  private maxRetries: number;
  private fallback = new MockAIProvider();

  constructor() {
    this.baseUrl = (process.env.AI_BASE_URL ?? "").replace(/\/$/, "");
    this.model = process.env.AI_MODEL ?? "";
    this.apiKey = process.env.AI_API_KEY ?? "";
    this.timeoutMs = Number(process.env.AI_TIMEOUT_MS ?? 15000);
    this.maxRetries = Math.min(2, Math.max(0, Number(process.env.AI_MAX_RETRIES ?? 1)));
  }

  private configured(): boolean {
    return Boolean(this.baseUrl && this.model && this.apiKey);
  }

  private async chat(system: string, user: string): Promise<string> {
    if (!this.configured()) throw new Error("AI_NOT_CONFIGURED");
    let lastErr: unknown;
    for (let i = 0; i <= this.maxRetries; i++) {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), this.timeoutMs);
      try {
        const res = await fetch(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
          body: JSON.stringify({
            model: this.model,
            temperature: 0.4,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
          }),
          signal: ac.signal,
        });
        if (!res.ok) throw new Error(`AI_HTTP_${res.status}`);
        const data: any = await res.json();
        return String(data?.choices?.[0]?.message?.content ?? "");
      } catch (e) {
        lastErr = e;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error("AI_FAILED");
  }

  async generateQuestions(input: { island: string; topic?: string; count?: number }): Promise<QuestionDraft[]> {
    try {
      const count = Math.max(1, Math.min(5, input.count ?? 2));
      const text = await this.chat(
        "你是小学 AI 素养课程编辑，只输出 JSON 数组，不要输出其他文字。每项包含 prompt、options（4 个字符串）、answer（与某个选项完全一致）、explanation。内容必须适龄、原创、无暴力无广告。",
        `请为「${input.island}」主题围绕「${input.topic ?? "AI 基础常识"}」生成 ${count} 道小学三年级单选题。`,
      );
      const cleaned = text.replace(/```json|```/g, "").trim();
      const arr = JSON.parse(cleaned);
      if (!Array.isArray(arr)) throw new Error("AI_BAD_FORMAT");
      return arr.map((q: any) => ({
        island: input.island,
        type: "single_choice",
        prompt: String(q.prompt),
        payload: { options: (q.options ?? []).map((t: string, i: number) => ({ id: "abcdefgh"[i], text: String(t) })) },
        answer: String(q.answer),
        explanation: String(q.explanation ?? ""),
        status: "draft" as const,
        sourceType: "ai_generated" as const,
      }));
    } catch (e) {
      if ((e as Error).message === "AI_NOT_CONFIGURED") throw e;
      throw e;
    }
  }

  async generateHint(input: HintInput): Promise<string> {
    try {
      return await this.chat("你是小学 AI 素养老师，用一句话给出适度提示，不直接给答案，20 字以内。", `${input.step}: ${input.prompt}`);
    } catch {
      return this.fallback.generateHint(input);
    }
  }

  async generateParentSummary(input: ReportInput): Promise<string> {
    try {
      const text = await this.chat(
        "你是家长报告助手，用 80 字以内、温和具体的中文总结学习情况，只使用给出的脱敏统计，不编造数据，不做排名比较。",
        JSON.stringify(input),
      );
      return text.trim() || this.fallback.generateParentSummary(input);
    } catch {
      return this.fallback.generateParentSummary(input);
    }
  }

  async generateCreativeDraft(input: CreativeInput): Promise<CreativeDraft> {
    try {
      const text = await this.chat(
        "你是小学创作课老师，只输出 JSON：{\"suggestions\":[三条不超过30字的建议],\"declaration\":\"一句协作声明\"}。内容必须适龄、原创。",
        `模板：${input.template}；角色：${input.role ?? "小芽"}；场景：${input.scene ?? "月球"}；目标：${input.goal ?? "完成作品"}。`,
      );
      const cleaned = text.replace(/```json|```/g, "").trim();
      const obj = JSON.parse(cleaned);
      if (!Array.isArray(obj.suggestions) || obj.suggestions.length === 0) throw new Error("AI_BAD_FORMAT");
      return { suggestions: obj.suggestions.slice(0, 3).map(String), declaration: String(obj.declaration ?? "小芽提供了建议，我做了修改。"), source: "model" };
    } catch {
      return this.fallback.generateCreativeDraft(input);
    }
  }
}

export function createAIService(): AIService {
  const mode = (process.env.AI_PROVIDER ?? "mock").toLowerCase();
  if (mode === "openai-compatible" || mode === "openai") return new OpenAICompatibleProvider();
  return new MockAIProvider();
}

/** 适龄与安全审核（内容后台机检的一部分） */
export function screenContent(text: string): { ok: boolean; reasons: string[] } {
  const banned = ["暴力", "自杀", "赌博", "毒品", "色情", "诈骗", "转账", "密码", "住址", "手机号", "学校名称"];
  const reasons: string[] = [];
  for (const w of banned) if (text.includes(w)) reasons.push(`包含敏感词「${w}」`);
  if (text.length > 600) reasons.push("内容过长");
  return { ok: reasons.length === 0, reasons };
}
