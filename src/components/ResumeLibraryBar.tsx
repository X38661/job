"use client";

import { BookmarkCheck, Check, FileText, Loader2, Save, Trash2 } from "lucide-react";
import type { ResumeRow } from "@/types/database";

interface ResumeLibraryBarProps {
  resumes: ResumeRow[];
  selectedResumeId: string | null;
  canSaveCurrent: boolean;
  isSaving: boolean;
  disabled?: boolean;
  onSelect: (resume: ResumeRow) => void;
  onSaveCurrent: () => void;
  onDelete: (resumeId: string) => void;
}

export function ResumeLibraryBar({
  resumes,
  selectedResumeId,
  canSaveCurrent,
  isSaving,
  disabled = false,
  onSelect,
  onSaveCurrent,
  onDelete,
}: ResumeLibraryBarProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookmarkCheck className="h-4 w-4 text-indigo-600" />
          <h3 className="text-xs font-semibold text-slate-900">
            我的简历库（{resumes.length}）
          </h3>
          <span className="text-xs text-slate-500">
            点击已有简历直接复用，无需每次重传 PDF
          </span>
        </div>

        {canSaveCurrent && (
          <button
            type="button"
            disabled={disabled || isSaving}
            onClick={onSaveCurrent}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>将当前简历存到简历库</span>
          </button>
        )}
      </div>

      {resumes.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {resumes.map((resume) => {
            const isSelected = selectedResumeId === resume.id;
            return (
              <div
                key={resume.id}
                className={`group inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition ${
                  isSelected
                    ? "border-indigo-500 bg-indigo-50 text-indigo-800"
                    : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-indigo-300 hover:bg-white"
                }`}
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(resume)}
                  className="inline-flex items-center gap-1.5 font-medium"
                >
                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 text-indigo-600" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  <span className="max-w-[180px] truncate">{resume.title}</span>
                  <span className="text-[11px] text-slate-400">
                    ({resume.character_count}字)
                  </span>
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onDelete(resume.id)}
                  title="从简历库删除"
                  className="ml-0.5 rounded p-0.5 text-slate-400 opacity-70 transition hover:bg-rose-50 hover:text-rose-600 hover:opacity-100"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-2.5 text-xs text-slate-400">
          暂无已保存简历。在下方上传 PDF 后，可点击右上角保存到简历库长期复用。
        </p>
      )}
    </div>
  );
}
