import { NextResponse } from "next/server";
import {
  analyzeWithDeepSeekDetailed,
  DeepSeekApiError,
  DeepSeekConfigError,
} from "@/lib/deepseek";
import { createClient } from "@/lib/supabase/server";
import type { AnalyzeApiResponse, AnalyzeRequest } from "@/types/analysis";

const MAX_RESUME_LENGTH = 30_000;
const MAX_JD_LENGTH = 15_000;

// 避免 Vercel Serverless 默认短超时导致 DeepSeek 长文本分析 504 中断
export const maxDuration = 60;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "请先登录账号后再发起 AI 求职分析。" },
      { status: 401 }
    );
  }

  let body: Partial<AnalyzeRequest>;
  try {
    body = (await request.json()) as Partial<AnalyzeRequest>;
  } catch {
    return NextResponse.json(
      { error: "请求体格式错误，请发送有效的 JSON 数据。" },
      { status: 400 }
    );
  }

  const resumeText =
    typeof body.resumeText === "string" ? body.resumeText.trim() : "";
  const jobDescription =
    typeof body.jobDescription === "string" ? body.jobDescription.trim() : "";

  if (resumeText.length < 20) {
    return NextResponse.json(
      { error: "简历文本过短，请先上传或选择有效的简历。" },
      { status: 400 }
    );
  }

  if (jobDescription.length < 20) {
    return NextResponse.json(
      { error: "目标岗位描述过短（至少 20 字），请粘贴完整的岗位职责与要求。" },
      { status: 400 }
    );
  }

  // 检查数据库初始化状态与用户剩余额度
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("credits_remaining, plan")
    .eq("id", user.id)
    .single();

  if (profileError) {
    if (profileError.code === "PGRST205") {
      return NextResponse.json(
        {
          error:
            "数据库表尚未初始化，请先在 Supabase SQL Editor 运行 supabase/migrations/001_init_schema.sql。",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: `读取用户资料失败：${profileError.message}` },
      { status: 500 }
    );
  }

  if (!profile || profile.credits_remaining <= 0) {
    return NextResponse.json(
      { error: "您的可用分析次数已用完（剩余 0 次），请联系管理员或升级套餐后继续使用。" },
      { status: 402 }
    );
  }

  const safeResumeText = resumeText.slice(0, MAX_RESUME_LENGTH);
  const safeJobDescription = jobDescription.slice(0, MAX_JD_LENGTH);
  const resumeId =
    typeof body.resumeId === "string" && body.resumeId.trim()
      ? body.resumeId.trim()
      : null;
  const resumeTitle =
    typeof body.resumeTitle === "string" && body.resumeTitle.trim()
      ? body.resumeTitle.trim().slice(0, 120)
      : null;
  const inputCompanyName =
    typeof body.companyName === "string" && body.companyName.trim()
      ? body.companyName.trim().slice(0, 100)
      : null;
  const inputJobTitle =
    typeof body.jobTitle === "string" && body.jobTitle.trim()
      ? body.jobTitle.trim().slice(0, 100)
      : null;

  const requestStart = Date.now();
  const configuredModel = (
    process.env.DEEPSEEK_MODEL || "deepseek-chat"
  ).trim();

  try {
    const detailed = await analyzeWithDeepSeekDetailed(
      safeResumeText,
      safeJobDescription
    );

    // 原子扣减 1 次分析额度
    const { data: remainingAfterConsume, error: creditError } =
      await supabase.rpc("consume_analysis_credit");

    if (creditError) {
      if (creditError.message.includes("INSUFFICIENT_CREDITS")) {
        return NextResponse.json(
          { error: "您的可用分析次数已用完（剩余 0 次）。" },
          { status: 402 }
        );
      }
      return NextResponse.json(
        { error: `扣减分析额度失败：${creditError.message}` },
        { status: 500 }
      );
    }

    const companyName = inputCompanyName ?? detailed.jobMeta.companyName;
    const jobTitle = inputJobTitle ?? detailed.jobMeta.jobTitle;

    // 持久化分析记录到 public.analyses
    const { data: savedAnalysis, error: saveError } = await supabase
      .from("analyses")
      .insert({
        user_id: user.id,
        resume_id: resumeId,
        resume_title: resumeTitle,
        resume_snapshot: safeResumeText,
        company_name: companyName,
        job_title: jobTitle,
        job_description: safeJobDescription,
        match_score: detailed.result.matchAnalysis.score,
        match_summary: detailed.result.matchAnalysis.summary,
        match_analysis: detailed.result.matchAnalysis,
        resume_suggestions: detailed.result.resumeSuggestions,
        recommended_keywords: detailed.result.recommendedKeywords,
        cover_letter: detailed.result.coverLetter,
        interview_questions: detailed.result.interviewQuestions,
        status: "completed",
        model_used: detailed.model,
      })
      .select("id, created_at")
      .single();

    if (saveError) {
      console.error("Failed to save analysis:", saveError);
    }

    // 写入调用日志 public.usage_logs
    await supabase.from("usage_logs").insert({
      user_id: user.id,
      analysis_id: savedAnalysis?.id ?? null,
      model: detailed.model,
      prompt_tokens: detailed.usage.promptTokens,
      completion_tokens: detailed.usage.completionTokens,
      total_tokens: detailed.usage.totalTokens,
      duration_ms: detailed.durationMs,
      status: "success",
    });

    const payload: AnalyzeApiResponse = {
      ...detailed.result,
      analysisId: savedAnalysis?.id ?? "",
      companyName,
      jobTitle,
      creditsRemaining:
        typeof remainingAfterConsume === "number"
          ? remainingAfterConsume
          : Math.max(0, profile.credits_remaining - 1),
      createdAt: savedAnalysis?.created_at ?? new Date().toISOString(),
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    const durationMs = Math.max(0, Date.now() - requestStart);
    const errMsg =
      error instanceof Error
        ? error.message
        : "服务器处理分析请求时出现异常，请稍后重试。";

    // 失败不扣额度，但记录失败日志便于排查
    await supabase.from("usage_logs").insert({
      user_id: user.id,
      analysis_id: null,
      model: configuredModel,
      prompt_tokens: 0,
      completion_tokens: 0,
      total_tokens: 0,
      duration_ms: durationMs,
      status: "error",
      error_message: errMsg.slice(0, 500),
    });

    if (error instanceof DeepSeekConfigError) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (error instanceof DeepSeekApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    return NextResponse.json(
      { error: "服务器处理分析请求时出现异常，请稍后重试。" },
      { status: 500 }
    );
  }
}
