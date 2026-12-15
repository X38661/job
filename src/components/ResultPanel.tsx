"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileEdit,
  HelpCircle,
  Loader2,
  Mail,
  Save,
  Sparkles,
  Tag,
} from "lucide-react";
import type { AnalysisResult, SuggestionPriority } from "@/types/analysis";

type ResultTab = "match" | "suggestions" | "coverLetter" | "interview";

interface ResultPanelProps {
  result: AnalysisResult;
  companyName?: string | null;
  jobTitle?: string | null;
  onSaveCoverLetter?: (nextCoverLetter: string) => Promise<void>;
}

function CopyButton({
  text,
  label = "复制",
  copiedLabel = "已复制",
  className = "",
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600" />
          <span className="text-emerald-700">{copiedLabel}</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

function getScoreTheme(score: number) {
  if (score >= 80) {
    return {
      badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
      bar: "bg-emerald-500",
      text: "text-emerald-700",
      label: "高度匹配",
    };
  }
  if (score >= 60) {
    return {
      badge: "bg-amber-100 text-amber-800 border-amber-200",
      bar: "bg-amber-500",
      text: "text-amber-700",
      label: "较为匹配",
    };
  }
  return {
    badge: "bg-rose-100 text-rose-800 border-rose-200",
    bar: "bg-rose-500",
    text: "text-rose-700",
    label: "需重点补齐",
  };
}

function getPriorityStyle(priority: SuggestionPriority) {
  switch (priority) {
    case "高":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "中":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "低":
      return "border-slate-200 bg-slate-100 text-slate-600";
  }
}

export function ResultPanel({
  result,
  companyName,
  jobTitle,
  onSaveCoverLetter,
}: ResultPanelProps) {
  const [activeTab, setActiveTab] = useState<ResultTab>("match");
  const [openQuestionIds, setOpenQuestionIds] = useState<number[]>(
    result.interviewQuestions.slice(0, 2).map((q) => q.id)
  );
  const [coverLetterDraft, setCoverLetterDraft] = useState(result.coverLetter);
  const [isEditingCoverLetter, setIsEditingCoverLetter] = useState(false);
  const [isSavingCoverLetter, setIsSavingCoverLetter] = useState(false);
  const [coverLetterSaved, setCoverLetterSaved] = useState(false);

  const handleSaveCoverLetter = async () => {
    if (!onSaveCoverLetter) return;
    setIsSavingCoverLetter(true);
    try {
      await onSaveCoverLetter(coverLetterDraft);
      setIsEditingCoverLetter(false);
      setCoverLetterSaved(true);
      setTimeout(() => setCoverLetterSaved(false), 2500);
    } finally {
      setIsSavingCoverLetter(false);
    }
  };

  const scoreTheme = getScoreTheme(result.matchAnalysis.score);

  const toggleQuestion = (id: number) => {
    setOpenQuestionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const expandAllQuestions = () => {
    setOpenQuestionIds(result.interviewQuestions.map((q) => q.id));
  };

  const collapseAllQuestions = () => {
    setOpenQuestionIds([]);
  };

  const allQuestionsText = result.interviewQuestions
    .map(
      (q) =>
        `Q${q.id}（${q.category}）：${q.question}\n考察意图：${q.intent}\n参考回答：${q.referenceAnswer}`
    )
    .join("\n\n---\n\n");

  const tabs: Array<{
    id: ResultTab;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    {
      id: "match",
      label: "岗位匹配度分析",
      icon: <Award className="h-4 w-4" />,
      badge: `${result.matchAnalysis.score}分`,
    },
    {
      id: "suggestions",
      label: "简历优化建议",
      icon: <FileEdit className="h-4 w-4" />,
      badge: `${result.resumeSuggestions.length}条`,
    },
    {
      id: "coverLetter",
      label: "岗位求职信",
      icon: <Mail className="h-4 w-4" />,
    },
    {
      id: "interview",
      label: "面试问题与参考回答",
      icon: <HelpCircle className="h-4 w-4" />,
      badge: `${result.interviewQuestions.length}题`,
    },
  ];

  return (
    <section className="space-y-6">
      {/* Top Match Overview Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
              <span className="text-2xl font-bold leading-none">
                {result.matchAnalysis.score}
              </span>
              <span className="mt-1 text-[11px] text-slate-300">匹配指数</span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                  {jobTitle || "AI 求职材料分析报告"}
                </h2>
                {companyName && (
                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {companyName}
                  </span>
                )}
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${scoreTheme.badge}`}
                >
                  {scoreTheme.label}
                </span>
              </div>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
                {result.matchAnalysis.summary}
              </p>
            </div>
          </div>

          <div className="w-full md:w-48">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-slate-500">综合岗位契合度</span>
              <span className={`font-semibold ${scoreTheme.text}`}>
                {result.matchAnalysis.score}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${scoreTheme.bar}`}
                style={{ width: `${result.matchAnalysis.score}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-1 min-w-[150px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Match Analysis */}
      {activeTab === "match" && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200/80 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
              <h3 className="text-base font-semibold text-slate-900">
                核心匹配亮点
              </h3>
            </div>
            {result.matchAnalysis.strengths.length > 0 ? (
              <ul className="space-y-3">
                {result.matchAnalysis.strengths.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl bg-emerald-50/60 p-3.5 text-sm leading-relaxed text-slate-700"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-semibold text-white">
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">暂无亮点条目</p>
            )}
          </div>

          <div className="rounded-2xl border border-amber-200/80 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="text-base font-semibold text-slate-900">
                能力差距与潜在风险
              </h3>
            </div>
            {result.matchAnalysis.gaps.length > 0 ? (
              <ul className="space-y-3">
                {result.matchAnalysis.gaps.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl bg-amber-50/60 p-3.5 text-sm leading-relaxed text-slate-700"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-xs font-semibold text-white">
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">暂无明显短板提示</p>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Resume Suggestions */}
      {activeTab === "suggestions" && (
        <div className="space-y-5">
          {result.recommendedKeywords.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    建议自然融入简历的 JD 核心关键词
                  </h3>
                </div>
                <CopyButton
                  text={result.recommendedKeywords.join("、")}
                  label="复制关键词"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {result.recommendedKeywords.map((keyword, idx) => (
                  <span
                    key={idx}
                    className="rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-xs font-medium text-indigo-700"
                  >
                    {keyword}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-4">
            {result.resumeSuggestions.map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                      {item.section}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${getPriorityStyle(
                        item.priority
                      )}`}
                    >
                      优先级：{item.priority}
                    </span>
                  </div>
                  {item.example && (
                    <CopyButton text={item.example} label="复制参考示例" />
                  )}
                </div>

                <div className="space-y-3 text-sm leading-relaxed">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      当前问题
                    </p>
                    <p className="mt-1 text-slate-800">{item.issue}</p>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                      修改建议
                    </p>
                    <p className="mt-1 text-slate-800">{item.suggestion}</p>
                  </div>

                  {item.example && (
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                      <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                        <Sparkles className="h-3.5 w-3.5" />
                        参考改写示例
                      </p>
                      <p className="whitespace-pre-wrap text-slate-800">
                        {item.example}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Cover Letter */}
      {activeTab === "coverLetter" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                定制求职信（Cover Letter）
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                可直接复制并按实际公司名、称呼做微调后用于邮件投递或 Boss/拉勾打招呼
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onSaveCoverLetter && !isEditingCoverLetter && (
                <button
                  type="button"
                  onClick={() => {
                    setCoverLetterDraft(result.coverLetter);
                    setIsEditingCoverLetter(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
                >
                  <FileEdit className="h-3.5 w-3.5" />
                  <span>编辑保存</span>
                </button>
              )}
              {coverLetterSaved && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                  <Check className="h-3.5 w-3.5" />
                  已保存到云端
                </span>
              )}
              <CopyButton
                text={isEditingCoverLetter ? coverLetterDraft : result.coverLetter}
                label="一键复制全文"
              />
            </div>
          </div>

          {isEditingCoverLetter ? (
            <div className="space-y-3">
              <textarea
                value={coverLetterDraft}
                onChange={(e) => setCoverLetterDraft(e.target.value)}
                rows={12}
                className="w-full rounded-xl border border-indigo-200 bg-white p-4 text-sm leading-7 text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSavingCoverLetter}
                  onClick={() => {
                    setCoverLetterDraft(result.coverLetter);
                    setIsEditingCoverLetter(false);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={isSavingCoverLetter}
                  onClick={() => void handleSaveCoverLetter()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {isSavingCoverLetter ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>保存修改</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-5 text-sm leading-8 whitespace-pre-wrap text-slate-800 md:p-7">
              {result.coverLetter}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: 10 Interview Questions */}
      {activeTab === "interview" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                高频预测面试题与参考回答（共 {result.interviewQuestions.length} 题）
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                点击题目可展开或收起考察意图与参考回答思路
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={expandAllQuestions}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                全部展开
              </button>
              <button
                type="button"
                onClick={collapseAllQuestions}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                全部收起
              </button>
              <CopyButton text={allQuestionsText} label="复制全部题目" />
            </div>
          </div>

          <div className="space-y-3">
            {result.interviewQuestions.map((item) => {
              const isOpen = openQuestionIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition"
                >
                  <button
                    type="button"
                    onClick={() => toggleQuestion(item.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-slate-50/80"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                        {item.id}
                      </span>
                      <div>
                        <span className="mb-1 inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {item.category}
                        </span>
                        <p className="text-sm font-semibold text-slate-900">
                          {item.question}
                        </p>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-100 bg-slate-50/40 px-5 py-4 space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <p className="text-xs font-semibold text-slate-500">
                            面试官考察意图
                          </p>
                          <p className="mt-1 text-sm text-slate-700">
                            {item.intent}
                          </p>
                        </div>
                        <CopyButton
                          text={`问题：${item.question}\n参考回答：${item.referenceAnswer}`}
                          label="复制本题"
                        />
                      </div>

                      <div className="rounded-xl border border-indigo-100 bg-white p-4">
                        <p className="mb-1.5 text-xs font-semibold text-indigo-600">
                          参考回答思路与话术
                        </p>
                        <p className="text-sm leading-7 whitespace-pre-wrap text-slate-800">
                          {item.referenceAnswer}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
