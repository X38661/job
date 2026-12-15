"use client";

import { useState } from "react";
import {
  Briefcase,
  Calendar,
  ExternalLink,
  History,
  Star,
  Trash2,
} from "lucide-react";
import type { AnalysisRow, ApplicationStatus } from "@/types/database";

const STATUS_OPTIONS: Array<{
  value: ApplicationStatus;
  label: string;
  badge: string;
}> = [
  {
    value: "saved",
    label: "已保存",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
  },
  {
    value: "applied",
    label: "已投递",
    badge: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    value: "interviewing",
    label: "面试中",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  {
    value: "offer",
    label: "已拿 Offer",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "rejected",
    label: "已结束",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
  },
];

function getScoreBadge(score: number) {
  if (score >= 80) return "bg-emerald-100 text-emerald-800";
  if (score >= 60) return "bg-amber-100 text-amber-800";
  return "bg-rose-100 text-rose-800";
}

function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

interface HistoryPanelProps {
  analyses: AnalysisRow[];
  activeAnalysisId: string | null;
  onSelect: (analysis: AnalysisRow) => void;
  onToggleStar: (analysis: AnalysisRow) => void;
  onStatusChange: (analysisId: string, status: ApplicationStatus) => void;
  onDelete: (analysisId: string) => void;
}

export function HistoryPanel({
  analyses,
  activeAnalysisId,
  onSelect,
  onToggleStar,
  onStatusChange,
  onDelete,
}: HistoryPanelProps) {
  const [filter, setFilter] = useState<"all" | "starred" | ApplicationStatus>(
    "all"
  );

  const filtered = analyses.filter((item) => {
    if (filter === "all") return true;
    if (filter === "starred") return item.is_starred;
    return item.application_status === filter;
  });

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              历史分析与投递记录
            </h2>
            <p className="text-xs text-slate-500">
              共保存 {analyses.length} 份岗位诊断报告，可随时回看、标星与追踪投递进度
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-lg px-3 py-1.5 font-medium transition ${
              filter === "all"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            全部 ({analyses.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("starred")}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium transition ${
              filter === "starred"
                ? "bg-amber-500 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Star className="h-3.5 w-3.5" />
            重点收藏
          </button>
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                filter === opt.value
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Briefcase className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-700">
            {analyses.length === 0
              ? "还没有保存的分析记录"
              : "当前筛选条件下暂无记录"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            在「AI 分析工作台」完成一次简历与 JD 诊断后，报告会自动存入这里。
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => {
            const isActive = activeAnalysisId === item.id;
            const titleText =
              item.job_title ||
              item.job_description.split("\n")[0]?.slice(0, 28) ||
              "未命名岗位分析";

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition ${
                  isActive
                    ? "border-indigo-500 ring-2 ring-indigo-500/15"
                    : "border-slate-200 hover:border-indigo-300"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${getScoreBadge(
                            item.match_score
                          )}`}
                        >
                          匹配 {item.match_score} 分
                        </span>
                        {item.company_name && (
                          <span className="truncate rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            {item.company_name}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 truncate text-sm font-bold text-slate-900">
                        {titleText}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleStar(item)}
                      title={item.is_starred ? "取消收藏" : "收藏岗位"}
                      className={`rounded-lg p-1.5 transition ${
                        item.is_starred
                          ? "text-amber-500 hover:bg-amber-50"
                          : "text-slate-300 hover:bg-slate-100 hover:text-amber-500"
                      }`}
                    >
                      <Star
                        className="h-4 w-4"
                        fill={item.is_starred ? "currentColor" : "none"}
                      />
                    </button>
                  </div>

                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {item.match_summary || item.job_description}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDate(item.created_at)}
                    </span>
                    {item.resume_title && (
                      <span className="truncate">
                        简历：{item.resume_title}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                  <select
                    value={item.application_status}
                    onChange={(e) =>
                      onStatusChange(
                        item.id,
                        e.target.value as ApplicationStatus
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      title="删除记录"
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700"
                    >
                      <span>查看报告</span>
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
