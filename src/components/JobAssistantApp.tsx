"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  Coins,
  Database,
  History,
  Loader2,
  LogIn,
  LogOut,
  RotateCcw,
  Sparkles,
  UserCircle2,
} from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { HistoryPanel } from "@/components/HistoryPanel";
import { JobDescriptionCard } from "@/components/JobDescriptionCard";
import { PdfPreviewModal } from "@/components/PdfPreviewModal";
import { ResultPanel } from "@/components/ResultPanel";
import { ResumeLibraryBar } from "@/components/ResumeLibraryBar";
import { ResumeUploadCard } from "@/components/ResumeUploadCard";
import { createClient } from "@/lib/supabase/client";
import type {
  AnalysisResult,
  AnalyzeApiResponse,
  PdfExtractionResult,
} from "@/types/analysis";
import type {
  AnalysisRow,
  ApplicationStatus,
  ProfileRow,
  ResumeRow,
} from "@/types/database";

interface AuthUserSummary {
  id: string;
  email: string | null;
}

interface JobAssistantAppProps {
  initialUser: AuthUserSummary | null;
  initialProfile: ProfileRow | null;
  initialResumes: ResumeRow[];
  initialAnalyses: AnalysisRow[];
  dbNotInitialized?: boolean;
}

function analysisRowToResult(row: AnalysisRow): AnalysisResult {
  return {
    matchAnalysis: {
      score: row.match_score,
      summary: row.match_summary || row.match_analysis?.summary || "",
      strengths: row.match_analysis?.strengths ?? [],
      gaps: row.match_analysis?.gaps ?? [],
    },
    resumeSuggestions: row.resume_suggestions ?? [],
    recommendedKeywords: row.recommended_keywords ?? [],
    coverLetter: row.cover_letter ?? "",
    interviewQuestions: row.interview_questions ?? [],
  };
}

export function JobAssistantApp({
  initialUser,
  initialProfile,
  initialResumes,
  initialAnalyses,
  dbNotInitialized: initialDbNotInitialized = false,
}: JobAssistantAppProps) {
  const [user, setUser] = useState<AuthUserSummary | null>(initialUser);
  const [profile, setProfile] = useState<ProfileRow | null>(initialProfile);
  const [resumes, setResumes] = useState<ResumeRow[]>(initialResumes);
  const [analyses, setAnalyses] = useState<AnalysisRow[]>(initialAnalyses);
  const [dbNotInitialized, setDbNotInitialized] = useState(
    initialDbNotInitialized
  );

  const [activeView, setActiveView] = useState<"workspace" | "history">(
    "workspace"
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"login" | "signup">(
    "login"
  );

  const defaultInitialResume =
    initialResumes.find((r) => r.is_default) ?? initialResumes[0] ?? null;

  const [selectedResumeId, setSelectedResumeId] = useState<string | null>(
    defaultInitialResume?.id ?? null
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPdfUrl, setLocalPdfUrl] = useState<string | null>(null);
  const [activeStoragePath, setActiveStoragePath] = useState<string | null>(
    defaultInitialResume?.storage_path ?? null
  );
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfPreviewLoading, setPdfPreviewLoading] = useState(false);
  const [pdfPreviewError, setPdfPreviewError] = useState<string | null>(null);

  const [fileName, setFileName] = useState<string | null>(
    defaultInitialResume?.file_name ?? null
  );
  const [fileSize, setFileSize] = useState<number | null>(
    defaultInitialResume?.file_size ?? null
  );
  const [extraction, setExtraction] = useState<PdfExtractionResult | null>(
    defaultInitialResume
      ? {
          text: defaultInitialResume.extracted_text,
          pageCount: defaultInitialResume.page_count,
          characterCount: defaultInitialResume.character_count,
        }
      : null
  );
  const [jobDescription, setJobDescription] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSavingResume, setIsSavingResume] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [authContextHint, setAuthContextHint] = useState<string | null>(null);

  const [activeAnalysisId, setActiveAnalysisId] = useState<string | null>(null);
  const [activeCompanyName, setActiveCompanyName] = useState<string | null>(
    null
  );
  const [activeJobTitle, setActiveJobTitle] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const resultSectionRef = useRef<HTMLDivElement | null>(null);
  const pendingAutoAnalyzeRef = useRef(false);

  const replaceLocalPdfFile = useCallback((file: File | null) => {
    setSelectedFile(file);
    setLocalPdfUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (localPdfUrl) {
        URL.revokeObjectURL(localPdfUrl);
      }
    };
  }, [localPdfUrl]);

  const uploadResumePdfToStorage = useCallback(
    async (userId: string, file: File): Promise<string | null> => {
      try {
        const supabase = createClient();
        const storagePath = `${userId}/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.pdf`;

        const { error: uploadError } = await supabase.storage
          .from("resumes")
          .upload(storagePath, file, {
            contentType: "application/pdf",
            upsert: false,
          });

        if (uploadError) {
          console.error("[Resume PDF Upload Error]", uploadError);
          return null;
        }
        return storagePath;
      } catch (err) {
        console.error("[Resume PDF Upload Error]", err);
        return null;
      }
    },
    []
  );

  const handleOpenPdfPreview = async () => {
    setPdfPreviewError(null);

    if (localPdfUrl) {
      setPdfPreviewUrl(localPdfUrl);
      setPdfPreviewLoading(false);
      setPdfPreviewOpen(true);
      return;
    }

    if (!activeStoragePath) return;

    setPdfPreviewUrl(null);
    setPdfPreviewLoading(true);
    setPdfPreviewOpen(true);

    try {
      const supabase = createClient();
      const { data, error: signError } = await supabase.storage
        .from("resumes")
        .createSignedUrl(activeStoragePath, 3600);

      if (signError || !data?.signedUrl) {
        setPdfPreviewError(
          signError?.message || "获取 PDF 预览链接失败，请稍后重试。"
        );
        return;
      }
      setPdfPreviewUrl(data.signedUrl);
    } catch (err) {
      setPdfPreviewError(
        err instanceof Error ? err.message : "加载 PDF 预览失败，请稍后重试。"
      );
    } finally {
      setPdfPreviewLoading(false);
    }
  };

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  }, []);

  const refreshUserData = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user: freshUser },
    } = await supabase.auth.getUser();

    if (!freshUser) {
      setUser(null);
      setProfile(null);
      setResumes([]);
      setAnalyses([]);
      return null;
    }

    const summary: AuthUserSummary = {
      id: freshUser.id,
      email: freshUser.email ?? null,
    };
    setUser(summary);

    const [profileRes, resumesRes, analysesRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .eq("id", freshUser.id)
        .maybeSingle(),
      supabase
        .from("resumes")
        .select("*")
        .order("updated_at", { ascending: false }),
      supabase
        .from("analyses")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (
      profileRes.error?.code === "PGRST205" ||
      resumesRes.error?.code === "PGRST205" ||
      analysesRes.error?.code === "PGRST205"
    ) {
      setDbNotInitialized(true);
      return { user: summary, resumes: [] as ResumeRow[] };
    }

    setDbNotInitialized(false);
    if (profileRes.data) setProfile(profileRes.data as ProfileRow);
    const loadedResumes = (resumesRes.data as ResumeRow[] | null) ?? [];
    setResumes(loadedResumes);
    if (analysesRes.data) setAnalyses(analysesRes.data as AnalysisRow[]);

    return { user: summary, resumes: loadedResumes };
  }, []);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setResumes([]);
    setAnalyses([]);
    setSelectedResumeId(null);
    replaceLocalPdfFile(null);
    setActiveStoragePath(null);
    setActiveAnalysisId(null);
    setActiveCompanyName(null);
    setActiveJobTitle(null);
    setResult(null);
    setActiveView("workspace");
    showToast("已退出登录");
  };

  const canAnalyze =
    Boolean(extraction && extraction.text.trim().length >= 20) &&
    jobDescription.trim().length >= 20 &&
    !isAnalyzing;

  const handleSelectSavedResume = (resume: ResumeRow) => {
    setSelectedResumeId(resume.id);
    replaceLocalPdfFile(null);
    setActiveStoragePath(resume.storage_path ?? null);
    setFileName(resume.file_name);
    setFileSize(resume.file_size);
    setExtraction({
      text: resume.extracted_text,
      pageCount: resume.page_count,
      characterCount: resume.character_count,
    });
    setError(null);
    showToast(`已加载简历：${resume.title}`);
  };

  const handleSaveCurrentResume = async () => {
    if (!user || !extraction || !fileName) return;
    setIsSavingResume(true);
    setError(null);

    try {
      const supabase = createClient();
      const title = fileName.replace(/\.pdf$/i, "").trim() || "我的简历";
      const storagePath = selectedFile
        ? await uploadResumePdfToStorage(user.id, selectedFile)
        : activeStoragePath;

      const { data, error: insertError } = await supabase
        .from("resumes")
        .insert({
          user_id: user.id,
          title,
          file_name: fileName,
          file_size: fileSize ?? 0,
          page_count: extraction.pageCount,
          character_count: extraction.characterCount,
          extracted_text: extraction.text,
          storage_path: storagePath,
          is_default: resumes.length === 0,
        })
        .select("*")
        .single();

      if (insertError) {
        if (insertError.code === "PGRST205") {
          setDbNotInitialized(true);
          setError(
            "数据库表尚未初始化，请先在 Supabase SQL Editor 运行建表脚本。"
          );
          return;
        }
        throw new Error(insertError.message);
      }

      const saved = data as ResumeRow;
      setResumes((prev) => [saved, ...prev]);
      setSelectedResumeId(saved.id);
      setActiveStoragePath(saved.storage_path ?? null);
      showToast(
        saved.storage_path
          ? "简历文字与原 PDF 已保存到云端简历库"
          : "简历已保存到云端简历库"
      );
    } catch (err) {
      setError(
        err instanceof Error ? `保存简历失败：${err.message}` : "保存简历失败"
      );
    } finally {
      setIsSavingResume(false);
    }
  };

  const handleDeleteResume = async (resumeId: string) => {
    const targetResume = resumes.find((item) => item.id === resumeId);
    const supabase = createClient();
    const { error: deleteError } = await supabase
      .from("resumes")
      .delete()
      .eq("id", resumeId);

    if (deleteError) {
      setError(`删除简历失败：${deleteError.message}`);
      return;
    }

    // 同步删除 Supabase Storage 中的原 PDF，立即释放云端存储空间
    if (targetResume?.storage_path) {
      await supabase.storage
        .from("resumes")
        .remove([targetResume.storage_path])
        .catch(() => undefined);
    }

    setResumes((prev) => prev.filter((item) => item.id !== resumeId));
    if (selectedResumeId === resumeId) {
      setSelectedResumeId(null);
      setActiveStoragePath(null);
    }
    showToast(
      targetResume?.storage_path
        ? "已删除简历并释放云端 PDF 存储空间"
        : "已从简历库移除"
    );
  };

  const runAnalyze = async (activeUserId: string) => {
    if (!extraction || jobDescription.trim().length < 20) return;

    setIsAnalyzing(true);
    setError(null);

    try {
      let resolvedResumeId = selectedResumeId;
      const resumeTitle = fileName
        ? fileName.replace(/\.pdf$/i, "").trim()
        : "我的简历";

      // 新上传的简历在分析时自动归档到简历库（含原 PDF 存储），方便下次直接复用
      if (!resolvedResumeId && fileName && !dbNotInitialized) {
        try {
          const supabase = createClient();
          const storagePath = selectedFile
            ? await uploadResumePdfToStorage(activeUserId, selectedFile)
            : activeStoragePath;

          const { data: savedResume } = await supabase
            .from("resumes")
            .insert({
              user_id: activeUserId,
              title: resumeTitle || "我的简历",
              file_name: fileName,
              file_size: fileSize ?? 0,
              page_count: extraction.pageCount,
              character_count: extraction.characterCount,
              extracted_text: extraction.text,
              storage_path: storagePath,
              is_default: resumes.length === 0,
            })
            .select("*")
            .single();

          if (savedResume) {
            const row = savedResume as ResumeRow;
            resolvedResumeId = row.id;
            setSelectedResumeId(row.id);
            setActiveStoragePath(row.storage_path ?? null);
            setResumes((prev) => [row, ...prev]);
          }
        } catch {
          // 简历入库失败不阻塞主分析流程
        }
      }

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText: extraction.text,
          jobDescription: jobDescription.trim(),
          resumeId: resolvedResumeId,
          resumeTitle,
        }),
      });

      const data = (await response.json()) as AnalyzeApiResponse & {
        error?: string;
      };

      if (response.status === 401) {
        pendingAutoAnalyzeRef.current = true;
        setAuthContextHint(
          "你的简历与目标岗位已保留，登录/注册后将自动为你开始分析并保存报告。"
        );
        setAuthModalMode("login");
        setAuthModalOpen(true);
        throw new Error(data.error || "请先登录后再发起分析。");
      }

      if (!response.ok) {
        throw new Error(data.error || "分析失败，请稍后重试。");
      }

      setResult({
        matchAnalysis: data.matchAnalysis,
        resumeSuggestions: data.resumeSuggestions,
        recommendedKeywords: data.recommendedKeywords,
        coverLetter: data.coverLetter,
        interviewQuestions: data.interviewQuestions,
      });
      setActiveAnalysisId(data.analysisId || null);
      setActiveCompanyName(data.companyName ?? null);
      setActiveJobTitle(data.jobTitle ?? null);

      if (typeof data.creditsRemaining === "number") {
        setProfile((prev) =>
          prev ? { ...prev, credits_remaining: data.creditsRemaining! } : prev
        );
      }

      // 同步拉取最新历史记录
      void refreshUserData();
      showToast("分析完成，简历与报告已自动保存到云端");

      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "网络请求失败，请检查网络连接后重试。"
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAnalyze = async () => {
    if (!canAnalyze) return;

    if (!user) {
      pendingAutoAnalyzeRef.current = true;
      setAuthContextHint(
        "你的简历与目标岗位已就绪！注册或登录后将自动为你开始 AI 分析，并把简历与报告保存到云端。"
      );
      setAuthModalMode("signup");
      setAuthModalOpen(true);
      return;
    }

    await runAnalyze(user.id);
  };

  const handleSelectHistoryAnalysis = (row: AnalysisRow) => {
    setActiveAnalysisId(row.id);
    setActiveCompanyName(row.company_name);
    setActiveJobTitle(row.job_title);
    setJobDescription(row.job_description);
    setResult(analysisRowToResult(row));
    setActiveView("workspace");
    setError(null);

    setTimeout(() => {
      resultSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  };

  const handleToggleStar = async (row: AnalysisRow) => {
    const nextValue = !row.is_starred;
    setAnalyses((prev) =>
      prev.map((item) =>
        item.id === row.id ? { ...item, is_starred: nextValue } : item
      )
    );

    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("analyses")
      .update({ is_starred: nextValue })
      .eq("id", row.id);

    if (updateError) {
      setAnalyses((prev) =>
        prev.map((item) =>
          item.id === row.id ? { ...item, is_starred: row.is_starred } : item
        )
      );
      setError(`更新收藏状态失败：${updateError.message}`);
    }
  };

  const handleStatusChange = async (
    analysisId: string,
    status: ApplicationStatus
  ) => {
    const prevList = analyses;
    setAnalyses((prev) =>
      prev.map((item) =>
        item.id === analysisId ? { ...item, application_status: status } : item
      )
    );

    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("analyses")
      .update({ application_status: status })
      .eq("id", analysisId);

    if (updateError) {
      setAnalyses(prevList);
      setError(`更新投递状态失败：${updateError.message}`);
    }
  };

  const handleDeleteAnalysis = async (analysisId: string) => {
    const supabase = createClient();
    const { error: deleteError } = await supabase
      .from("analyses")
      .delete()
      .eq("id", analysisId);

    if (deleteError) {
      setError(`删除记录失败：${deleteError.message}`);
      return;
    }

    setAnalyses((prev) => prev.filter((item) => item.id !== analysisId));
    if (activeAnalysisId === analysisId) {
      setActiveAnalysisId(null);
      setResult(null);
    }
    showToast("已删除该分析记录");
  };

  const handleSaveCoverLetter = async (nextCoverLetter: string) => {
    if (!activeAnalysisId) return;
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("analyses")
      .update({ cover_letter: nextCoverLetter })
      .eq("id", activeAnalysisId);

    if (updateError) {
      setError(`保存求职信失败：${updateError.message}`);
      throw updateError;
    }

    setResult((prev) =>
      prev ? { ...prev, coverLetter: nextCoverLetter } : prev
    );
    setAnalyses((prev) =>
      prev.map((item) =>
        item.id === activeAnalysisId
          ? { ...item, cover_letter: nextCoverLetter }
          : item
      )
    );
  };

  const handleResetAll = () => {
    setSelectedResumeId(null);
    replaceLocalPdfFile(null);
    setActiveStoragePath(null);
    setFileName(null);
    setFileSize(null);
    setExtraction(null);
    setJobDescription("");
    setActiveAnalysisId(null);
    setActiveCompanyName(null);
    setActiveJobTitle(null);
    setResult(null);
    setError(null);
  };

  const displayName =
    profile?.full_name || user?.email?.split("@")[0] || "已登录用户";

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                <Briefcase className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight text-slate-900">
                  AI 求职助手
                </h1>
                <p className="text-xs text-slate-500">
                  简历诊断 · 简历库 · 投递历史云端同步
                </p>
              </div>
            </div>

            {user && (
              <nav className="hidden items-center gap-1 rounded-xl bg-slate-100 p-1 text-xs font-medium sm:flex">
                <button
                  type="button"
                  onClick={() => setActiveView("workspace")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                    activeView === "workspace"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  分析工作台
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView("history")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                    activeView === "history"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <History className="h-3.5 w-3.5" />
                  历史记录 ({analyses.length})
                </button>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                {profile && (
                  <span
                    title="当前剩余 AI 分析次数"
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800"
                  >
                    <Coins className="h-3.5 w-3.5 text-amber-600" />
                    剩余 {profile.credits_remaining} 次
                  </span>
                )}

                <span className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 md:inline-flex">
                  <UserCircle2 className="h-3.5 w-3.5 text-indigo-600" />
                  <span className="max-w-[140px] truncate">{displayName}</span>
                </span>

                {(result || extraction || jobDescription) &&
                  activeView === "workspace" && (
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={handleResetAll}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      重置
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">退出</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    pendingAutoAnalyzeRef.current = false;
                    setAuthContextHint(null);
                    setAuthModalMode("login");
                    setAuthModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  登录
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pendingAutoAnalyzeRef.current = false;
                    setAuthContextHint(null);
                    setAuthModalMode("signup");
                    setAuthModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                >
                  免费注册
                </button>
              </>
            )}
          </div>
        </div>

        {/* Mobile view switch */}
        {user && (
          <div className="flex border-t border-slate-100 px-4 py-2 sm:hidden">
            <div className="grid w-full grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveView("workspace")}
                className={`rounded-lg py-1.5 ${
                  activeView === "workspace"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                分析工作台
              </button>
              <button
                type="button"
                onClick={() => setActiveView("history")}
                className={`rounded-lg py-1.5 ${
                  activeView === "history"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                历史记录 ({analyses.length})
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed right-5 bottom-5 z-40 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {/* DB initialization helper banner */}
        {dbNotInitialized && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="space-y-1">
              <p className="font-semibold">
                Supabase 数据库表尚未初始化
              </p>
              <p className="leading-relaxed text-amber-800">
                请打开 Supabase Dashboard → <strong>SQL Editor</strong>，复制运行项目中的{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">
                  supabase/migrations/001_init_schema.sql
                </code>{" "}
                后刷新本页面即可启用用户档案、简历库与历史记录。
              </p>
            </div>
          </div>
        )}

        {activeView === "history" && user ? (
          <HistoryPanel
            analyses={analyses}
            activeAnalysisId={activeAnalysisId}
            onSelect={handleSelectHistoryAnalysis}
            onToggleStar={(row) => void handleToggleStar(row)}
            onStatusChange={(id, status) => void handleStatusChange(id, status)}
            onDelete={(id) => void handleDeleteAnalysis(id)}
          />
        ) : (
          <>
            {/* Hero */}
            <section className="mb-8 text-center">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-medium text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                {user
                  ? "简历库复用 + 分析结果自动云端保存"
                  : "注册即赠 10 次免费分析 · 简历与报告云端保存"}
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                针对目标岗位，快速优化你的求职竞争力
              </h2>
              <p className="mx-auto mt-2.5 max-w-3xl text-sm text-slate-600">
                一站式生成岗位匹配度评分、简历改写建议、定制求职信与 10 道高频预测面试题。
              </p>
            </section>

            {/* Saved Resume Library (Logged-in users) */}
            {user && !dbNotInitialized && (
              <div className="mb-6">
                <ResumeLibraryBar
                  resumes={resumes}
                  selectedResumeId={selectedResumeId}
                  canSaveCurrent={Boolean(
                    extraction && fileName && !selectedResumeId
                  )}
                  isSaving={isSavingResume}
                  disabled={isAnalyzing}
                  onSelect={handleSelectSavedResume}
                  onSaveCurrent={() => void handleSaveCurrentResume()}
                  onDelete={(id) => void handleDeleteResume(id)}
                />
              </div>
            )}

            {/* Input Grid */}
            <section className="grid gap-6 lg:grid-cols-2">
              <ResumeUploadCard
                fileName={fileName}
                fileSize={fileSize}
                extraction={extraction}
                disabled={isAnalyzing}
                canPreviewPdf={Boolean(localPdfUrl || activeStoragePath)}
                onPreviewPdf={() => void handleOpenPdfPreview()}
                onExtracted={(file, extracted) => {
                  setSelectedResumeId(null);
                  replaceLocalPdfFile(file);
                  setActiveStoragePath(null);
                  setFileName(file.name);
                  setFileSize(file.size);
                  setExtraction(extracted);
                  setError(null);
                }}
                onUseSample={(sampleFileName, sampleExtracted) => {
                  setSelectedResumeId(null);
                  replaceLocalPdfFile(null);
                  setActiveStoragePath(null);
                  setFileName(sampleFileName);
                  setFileSize(null);
                  setExtraction(sampleExtracted);
                  setError(null);
                }}
                onClear={() => {
                  setSelectedResumeId(null);
                  replaceLocalPdfFile(null);
                  setActiveStoragePath(null);
                  setFileName(null);
                  setFileSize(null);
                  setExtraction(null);
                }}
              />

              <JobDescriptionCard
                value={jobDescription}
                disabled={isAnalyzing}
                onChange={(val) => {
                  setJobDescription(val);
                  if (error) setError(null);
                }}
              />
            </section>

            {/* Submit Action */}
            <div className="mt-6 flex flex-col items-center">
              <button
                type="button"
                disabled={!canAnalyze}
                onClick={() => void handleAnalyze()}
                className="inline-flex min-w-[240px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-7 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-500/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>DeepSeek 正在深度分析中…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>
                      {result ? "重新生成 AI 分析" : "开始 AI 求职分析"}
                    </span>
                  </>
                )}
              </button>

              {!isAnalyzing && (
                <p className="mt-2.5 text-xs text-slate-500">
                  {!extraction
                    ? "第 1 步：请先上传 PDF 简历（或点右上角「填入示例简历」）"
                    : jobDescription.trim().length < 20
                      ? "第 2 步：请粘贴至少 20 字的目标岗位描述（或点「填入示例 JD」）"
                      : !user
                        ? "材料已就绪！点击后快速登录/注册（赠 10 次免费分析），内容自动保留并立即开始"
                        : "分析完成后将自动保存简历与报告到你的云端历史"}
                </p>
              )}

              {error && (
                <div className="mt-4 flex w-full max-w-2xl items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="flex-1">
                    <p className="font-medium">操作未完成</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-rose-600">
                      {error}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Loading Skeleton */}
            {isAnalyzing && (
              <div className="mt-10 rounded-2xl border border-indigo-100 bg-white p-8 shadow-sm">
                <div className="flex flex-col items-center text-center">
                  <Loader2 className="h-9 w-9 animate-spin text-indigo-600" />
                  <h3 className="mt-4 text-base font-semibold text-slate-900">
                    正在比对简历经历与目标岗位要求…
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-500">
                    正在生成匹配度分析、简历改写建议、定制求职信及 10 道面试题，通常需要 15-35 秒
                  </p>
                </div>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
                  <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
                </div>
              </div>
            )}

            {/* Result Section */}
            {result && !isAnalyzing && (
              <div ref={resultSectionRef} className="mt-10 scroll-mt-20">
                <ResultPanel
                  result={result}
                  companyName={activeCompanyName}
                  jobTitle={activeJobTitle}
                  onSaveCoverLetter={
                    activeAnalysisId ? handleSaveCoverLetter : undefined
                  }
                />
              </div>
            )}
          </>
        )}
      </main>

      <PdfPreviewModal
        open={pdfPreviewOpen}
        fileName={fileName || "简历原件.pdf"}
        pdfUrl={pdfPreviewUrl}
        isLoading={pdfPreviewLoading}
        error={pdfPreviewError}
        onClose={() => setPdfPreviewOpen(false)}
      />

      {authModalOpen && (
        <AuthModal
          key={`${authModalMode}-${authContextHint ?? ""}`}
          open={authModalOpen}
          initialMode={authModalMode}
          contextHint={authContextHint}
          onClose={() => {
            pendingAutoAnalyzeRef.current = false;
            setAuthContextHint(null);
            setAuthModalOpen(false);
          }}
          onSuccess={() => {
            const shouldAutoAnalyze = pendingAutoAnalyzeRef.current;
            pendingAutoAnalyzeRef.current = false;
            setAuthContextHint(null);

            void (async () => {
              const refreshed = await refreshUserData();
              if (!refreshed) return;

              if (shouldAutoAnalyze) {
                showToast("登录成功，正在自动为你开始 AI 分析…");
                await runAnalyze(refreshed.user.id);
              } else {
                showToast("登录成功！");
                if (!extraction && refreshed.resumes.length > 0) {
                  const preferred =
                    refreshed.resumes.find((r) => r.is_default) ??
                    refreshed.resumes[0];
                  handleSelectSavedResume(preferred);
                }
              }
            })();
          }}
        />
      )}
    </div>
  );
}
