import { jsonrepair } from "jsonrepair";
import type {
  AnalysisResult,
  InterviewQuestion,
  ResumeSuggestion,
  SuggestionPriority,
} from "@/types/analysis";

const DEFAULT_BASE_URL = "https://api.deepseek.com";
const DEFAULT_MODEL = "deepseek-chat";
const REQUEST_TIMEOUT_MS = 55_000;
const MAX_OUTPUT_TOKENS = 8192;

const SYSTEM_PROMPT = `你是一位资深招聘负责人（Hiring Manager）兼职业规划与简历优化顾问。
请基于用户提供的「个人简历文本」和「目标岗位描述（JD）」，做深入、务实、不空洞的分析，并严格以 JSON 格式输出结果。

要求：
1. 所有内容使用中文（专业术语和工具名可保留英文）。
2. 分析必须紧密结合简历中的真实经历与 JD 的具体要求，严禁编造候选人不存在的履历或虚假数据；改写示例中若需补充指标，可用 [X%] 或具体占位方式提示用户补充。
3. 必须严格返回合法 JSON，不要包含 Markdown 代码块标记或多余解释文字；中文正文内部引用请使用「」或“”，避免出现未转义的英文双引号 "。
4. 内容务实精炼、干货密集（不要过度冗长）：resumeSuggestions 输出 4 到 6 条高价值建议；coverLetter 控制在 350-550 字；interviewQuestions 必须严格包含 10 个高质量面试问题（id 为 1 到 10），每道题的 referenceAnswer 控制在 120-220 字左右，覆盖：项目/履历深挖、核心专业技能、场景与行为面试（STAR）、岗位匹配与职业动机。
5. JSON 结构必须严格符合以下 Schema：
{
  "jobMeta": {
    "companyName": "从 JD 中提取的公司名称（如未提及请返回空字符串）",
    "jobTitle": "从 JD 中提取的目标岗位名称（如未提及请概括一个简短岗位名）"
  },
  "matchAnalysis": {
    "score": 0到100的整数,
    "summary": "100-200字的总体匹配度评估与投递策略建议",
    "strengths": ["3到5条具体匹配亮点"],
    "gaps": ["3到5条具体能力差距、缺失点或风险项"]
  },
  "resumeSuggestions": [
    {
      "section": "对应模块名称（如：个人简介 / 工作经历 / 项目经历 / 专业技能）",
      "priority": "高" | "中" | "低",
      "issue": "当前简历存在的问题",
      "suggestion": "具体可落地的修改建议",
      "example": "参考改写示例（可选，尽量提供）"
    }
  ],
  "recommendedKeywords": ["5到12个建议自然融入简历的 JD 核心关键词"],
  "coverLetter": "一封完整、诚恳、针对该岗位的求职信正文，分段清晰（使用 \\n\\n 分段）",
  "interviewQuestions": [
    {
      "id": 1,
      "category": "题型分类（如：项目深挖 / 专业技能 / 行为面试 / 求职动机）",
      "question": "具体的面试问题",
      "intent": "面试官考察的核心意图",
      "referenceAnswer": "结合候选人真实简历经历的参考回答思路与话术"
    }
  ]
}`;

function clampScore(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

function normalizePriority(value: unknown): SuggestionPriority {
  if (value === "高" || value === "中" || value === "低") {
    return value;
  }
  return "中";
}

function normalizeSuggestions(value: unknown): ResumeSuggestion[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): ResumeSuggestion | null => {
      if (typeof item !== "object" || item === null) return null;
      const obj = item as Record<string, unknown>;
      const issue = typeof obj.issue === "string" ? obj.issue.trim() : "";
      const suggestion =
        typeof obj.suggestion === "string" ? obj.suggestion.trim() : "";
      if (!issue && !suggestion) return null;
      return {
        section:
          typeof obj.section === "string" && obj.section.trim()
            ? obj.section.trim()
            : "综合建议",
        priority: normalizePriority(obj.priority),
        issue: issue || "需进一步优化表达",
        suggestion: suggestion || issue,
        example:
          typeof obj.example === "string" && obj.example.trim()
            ? obj.example.trim()
            : undefined,
      };
    })
    .filter((item): item is ResumeSuggestion => item !== null);
}

function normalizeInterviewQuestions(value: unknown): InterviewQuestion[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item, index): InterviewQuestion | null => {
      if (typeof item !== "object" || item === null) return null;
      const obj = item as Record<string, unknown>;
      const question =
        typeof obj.question === "string" ? obj.question.trim() : "";
      if (!question) return null;
      return {
        id: index + 1,
        category:
          typeof obj.category === "string" && obj.category.trim()
            ? obj.category.trim()
            : "综合考察",
        question,
        intent:
          typeof obj.intent === "string" && obj.intent.trim()
            ? obj.intent.trim()
            : "考察候选人与目标岗位的匹配度及实战深度",
        referenceAnswer:
          typeof obj.referenceAnswer === "string" && obj.referenceAnswer.trim()
            ? obj.referenceAnswer.trim()
            : "建议结合简历中的具体项目，按照 STAR 法则（背景-任务-行动-结果）作答。",
      };
    })
    .filter((item): item is InterviewQuestion => item !== null)
    .slice(0, 10);
}

function parseJsonContent(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const tryParseObject = (text: string): Record<string, unknown> | null => {
    try {
      const parsed: unknown = JSON.parse(text);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return null;
    } catch {
      return null;
    }
  };

  // 1. 直接解析
  const direct = tryParseObject(cleaned);
  if (direct) return direct;

  // 2. 截取首尾大括号再解析
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const sliced =
    start !== -1 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  const fromSlice = tryParseObject(sliced);
  if (fromSlice) return fromSlice;

  // 3. 使用 jsonrepair 自动修复偶发的漏逗号、未转义引号或尾部截断
  try {
    const candidate = start !== -1 ? cleaned.slice(start) : cleaned;
    const repaired = jsonrepair(candidate);
    const fromRepair = tryParseObject(repaired);
    if (fromRepair) return fromRepair;
  } catch {
    // ignore repair failure and throw friendly error below
  }

  throw new Error("模型返回的数据格式异常，请重试。");
}

export function normalizeAnalysisResult(
  rawObj: Record<string, unknown>
): AnalysisResult {
  const matchRaw =
    typeof rawObj.matchAnalysis === "object" && rawObj.matchAnalysis !== null
      ? (rawObj.matchAnalysis as Record<string, unknown>)
      : {};

  const result: AnalysisResult = {
    matchAnalysis: {
      score: clampScore(matchRaw.score),
      summary:
        typeof matchRaw.summary === "string" && matchRaw.summary.trim()
          ? matchRaw.summary.trim()
          : "已完成简历与目标岗位的综合匹配度分析。",
      strengths: toStringArray(matchRaw.strengths),
      gaps: toStringArray(matchRaw.gaps),
    },
    resumeSuggestions: normalizeSuggestions(rawObj.resumeSuggestions),
    recommendedKeywords: toStringArray(rawObj.recommendedKeywords),
    coverLetter:
      typeof rawObj.coverLetter === "string" && rawObj.coverLetter.trim()
        ? rawObj.coverLetter.trim()
        : "",
    interviewQuestions: normalizeInterviewQuestions(rawObj.interviewQuestions),
  };

  if (
    !result.coverLetter &&
    result.resumeSuggestions.length === 0 &&
    result.interviewQuestions.length === 0
  ) {
    throw new Error("AI 返回的分析结果不完整，请稍后重试。");
  }

  return result;
}

export class DeepSeekConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DeepSeekConfigError";
  }
}

export class DeepSeekApiError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "DeepSeekApiError";
    this.status = status;
  }
}

export interface DeepSeekUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface DeepSeekJobMeta {
  companyName: string | null;
  jobTitle: string | null;
}

export interface DeepSeekDetailedResult {
  result: AnalysisResult;
  jobMeta: DeepSeekJobMeta;
  model: string;
  usage: DeepSeekUsage;
  durationMs: number;
}

function normalizeJobMeta(rawObj: Record<string, unknown>): DeepSeekJobMeta {
  const metaRaw =
    typeof rawObj.jobMeta === "object" && rawObj.jobMeta !== null
      ? (rawObj.jobMeta as Record<string, unknown>)
      : {};
  const companyName =
    typeof metaRaw.companyName === "string" && metaRaw.companyName.trim()
      ? metaRaw.companyName.trim().slice(0, 100)
      : null;
  const jobTitle =
    typeof metaRaw.jobTitle === "string" && metaRaw.jobTitle.trim()
      ? metaRaw.jobTitle.trim().slice(0, 100)
      : null;

  return { companyName, jobTitle };
}

export async function analyzeWithDeepSeekDetailed(
  resumeText: string,
  jobDescription: string
): Promise<DeepSeekDetailedResult> {
  const startedAt = Date.now();
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey || apiKey === "your_deepseek_api_key_here") {
    throw new DeepSeekConfigError(
      "服务端尚未配置有效的 DEEPSEEK_API_KEY。请在项目根目录的 .env.local 中设置 DEEPSEEK_API_KEY 后重启服务。"
    );
  }

  const baseUrl = (process.env.DEEPSEEK_BASE_URL || DEFAULT_BASE_URL)
    .trim()
    .replace(/\/+$/, "");
  const model = (process.env.DEEPSEEK_MODEL || DEFAULT_MODEL).trim();

  const userPrompt = `【候选人简历内容】
${resumeText}

【目标岗位描述（JD）】
${jobDescription}

请根据以上简历与目标岗位描述，生成完整的 JSON 分析结果（包含岗位元信息、岗位匹配度分析、简历优化建议、推荐关键词、一封求职信、以及 10 个可能的面试问题和参考回答）。`;

  const executeOnce = async (): Promise<DeepSeekDetailedResult> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          max_tokens: MAX_OUTPUT_TOKENS,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let detail = "";
        try {
          const errData = (await response.json()) as {
            error?: { message?: string };
          };
          detail = errData?.error?.message || "";
        } catch {
          // ignore body parse failure
        }

        if (response.status === 401) {
          throw new DeepSeekApiError(
            "DeepSeek API Key 无效或已过期，请检查 .env.local 中的 DEEPSEEK_API_KEY 配置。",
            401
          );
        }
        if (response.status === 402) {
          throw new DeepSeekApiError(
            "DeepSeek 账户余额不足，请充值后再试。",
            402
          );
        }
        if (response.status === 429) {
          throw new DeepSeekApiError(
            "DeepSeek API 请求过于频繁或触发限流，请稍后再试。",
            429
          );
        }

        throw new DeepSeekApiError(
          `DeepSeek 服务调用失败（HTTP ${response.status}）${detail ? `：${detail}` : ""}`,
          502
        );
      }

      const data = (await response.json()) as {
        model?: string;
        choices?: Array<{
          finish_reason?: string;
          message?: { content?: string };
        }>;
        usage?: {
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
        };
      };

      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        throw new DeepSeekApiError("DeepSeek 返回内容为空，请重试。", 502);
      }

      const parsed = parseJsonContent(content);
      const result = normalizeAnalysisResult(parsed);
      const jobMeta = normalizeJobMeta(parsed);
      const usage: DeepSeekUsage = {
        promptTokens: Math.max(0, Number(data.usage?.prompt_tokens ?? 0) || 0),
        completionTokens: Math.max(
          0,
          Number(data.usage?.completion_tokens ?? 0) || 0
        ),
        totalTokens: Math.max(0, Number(data.usage?.total_tokens ?? 0) || 0),
      };

      return {
        result,
        jobMeta,
        model: data.model || model,
        usage,
        durationMs: Math.max(0, Date.now() - startedAt),
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new DeepSeekApiError(
          "AI 分析请求超时，请稍后重试。",
          504
        );
      }
      if (
        error instanceof DeepSeekConfigError ||
        error instanceof DeepSeekApiError
      ) {
        throw error;
      }
      throw new DeepSeekApiError(
        error instanceof Error
          ? `调用 DeepSeek 失败：${error.message}`
          : "调用 DeepSeek 服务时发生未知错误。",
        502
      );
    } finally {
      clearTimeout(timeoutId);
    }
  };

  try {
    return await executeOnce();
  } catch (firstError) {
    // 仅在格式解析异常且仍有充足时间窗口时自动静默重试 1 次
    const elapsedMs = Date.now() - startedAt;
    const isRecoverableFormatError =
      firstError instanceof DeepSeekApiError &&
      firstError.status === 502 &&
      elapsedMs < 30_000;

    if (isRecoverableFormatError) {
      return await executeOnce();
    }
    throw firstError;
  }
}

export async function analyzeWithDeepSeek(
  resumeText: string,
  jobDescription: string
): Promise<AnalysisResult> {
  const detailed = await analyzeWithDeepSeekDetailed(
    resumeText,
    jobDescription
  );
  return detailed.result;
}
