"use client";

import { useEffect } from "react";
import { Download, ExternalLink, FileText, Loader2, X } from "lucide-react";

interface PdfPreviewModalProps {
  open: boolean;
  fileName: string;
  pdfUrl: string | null;
  isLoading?: boolean;
  error?: string | null;
  onClose: () => void;
}

export function PdfPreviewModal({
  open,
  fileName,
  pdfUrl,
  isLoading = false,
  error = null,
  onClose,
}: PdfPreviewModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-slate-900">
                {fileName}
              </h3>
              <p className="text-[11px] text-slate-500">
                原始 PDF 高清预览（仅本人可见）
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {pdfUrl && (
              <>
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">新窗口打开</span>
                </a>
                <a
                  href={pdfUrl}
                  download={fileName}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">下载</span>
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭预览"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Viewer body */}
        <div className="relative flex-1 bg-slate-100">
          {isLoading ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="text-sm">正在安全加载原始 PDF…</p>
            </div>
          ) : error ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <p className="text-sm font-medium text-rose-600">{error}</p>
              <p className="mt-1.5 text-xs text-slate-500">
                你可以关闭弹窗查看「提取文字」，或重新上传该 PDF 文件。
              </p>
            </div>
          ) : pdfUrl ? (
            <iframe
              src={pdfUrl}
              title={fileName}
              className="h-full w-full border-0"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              暂无可预览的 PDF 原件
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
