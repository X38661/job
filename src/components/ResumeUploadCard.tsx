"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Eye,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { extractTextFromPdf } from "@/lib/pdf";
import type { PdfExtractionResult } from "@/types/analysis";

const SAMPLE_RESUME_TEXT = `姓名：林晓明
意向岗位：高级前端工程师（AI 产品方向）
工作年限：4 年 | 学历：计算机科学与技术 本科

【专业技能】
- 熟练掌握 TypeScript、React、Next.js、Tailwind CSS，具备中大型 Web 应用架构与性能优化经验。
- 熟悉 Node.js、RESTful API 设计、Supabase / PostgreSQL 数据建模与常见 Web 安全规范。
- 有 AI 对话界面、流式输出（SSE）、文档解析及 SaaS 工作台产品落地经验。

【工作经历】
2023.04 - 至今 | 星云科技 | 前端开发工程师
- 主导公司企业级知识库与 AI 问答工作台前端开发，使用 Next.js + TypeScript 重构核心模块，首屏加载时间下降 38%。
- 负责流式响应渲染、Markdown/代码高亮展示与多端响应式适配，服务 2 万+ 日活企业用户。
- 搭建前端组件库与 ESLint/CI 规范，将新需求交付周期缩短约 25%。

2022.06 - 2023.03 | 极光互动 | 前端开发工程师
- 参与运营数据中台与可视化报表系统开发，完成 15+ 核心业务页面与权限控制模块。
- 优化大数据表格渲染卡顿问题，通过虚拟列表与缓存策略将交互帧率稳定在 55fps 以上。

【代表项目】
智能文档助手 Web 平台（核心前端负责人）
- 实现浏览器端 PDF/Markdown 文档解析预览与 AI 结构化摘要生成，支持历史记录检索与一键导出。
- 设计断点重试与友好错误兜底机制，使接口异常场景下的用户重试转化率提升 20%。`;

interface ResumeUploadCardProps {
  fileName: string | null;
  fileSize: number | null;
  extraction: PdfExtractionResult | null;
  disabled?: boolean;
  canPreviewPdf?: boolean;
  onPreviewPdf?: () => void;
  onExtracted: (
    file: File,
    result: PdfExtractionResult
  ) => void;
  onUseSample?: (fileName: string, result: PdfExtractionResult) => void;
  onClear: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ResumeUploadCard({
  fileName,
  fileSize,
  extraction,
  disabled = false,
  canPreviewPdf = false,
  onPreviewPdf,
  onExtracted,
  onUseSample,
  onClear,
}: ResumeUploadCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [inputMode, setInputMode] = useState<"pdf" | "paste">("pdf");
  const [manualText, setManualText] = useState("");

  const handleFile = async (file: File | undefined) => {
    if (!file || disabled) return;
    setError(null);
    setIsParsing(true);
    try {
      const result = await extractTextFromPdf(file);
      onExtracted(file, result);
      setShowPreview(false);
    } catch (err) {
      onClear();
      setError(
        err instanceof Error ? err.message : "PDF 解析失败，请重新上传。"
      );
    } finally {
      setIsParsing(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled || isParsing) return;
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-600">
            1
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              上传个人简历（PDF）
            </h2>
            <p className="text-xs text-slate-500">
              本地提取文字，登录后可一键存入简历库复用
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {!extraction && !isParsing && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setError(null);
                setInputMode((prev) => (prev === "pdf" ? "paste" : "pdf"));
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
            >
              {inputMode === "pdf" ? (
                <>
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  粘贴文字
                </>
              ) : (
                <>
                  <UploadCloud className="h-3.5 w-3.5" />
                  上传 PDF
                </>
              )}
            </button>
          )}
          {!extraction && !isParsing && onUseSample && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setError(null);
                setInputMode("pdf");
                onUseSample("示例简历-林晓明-前端工程师.pdf", {
                  text: SAMPLE_RESUME_TEXT,
                  pageCount: 1,
                  characterCount: SAMPLE_RESUME_TEXT.length,
                });
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              填入示例简历
            </button>
          )}
          {fileName && !isParsing && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setError(null);
                setShowPreview(false);
                setManualText("");
                onClear();
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-rose-600 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              清除
            </button>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        disabled={disabled || isParsing}
        onChange={(e) => void handleFile(e.target.files?.[0])}
        className="hidden"
      />

      {!extraction && inputMode === "paste" ? (
        <div className="flex flex-1 flex-col">
          <textarea
            value={manualText}
            disabled={disabled}
            onChange={(e) => {
              setManualText(e.target.value);
              setError(null);
            }}
            placeholder="请直接粘贴你的个人简历文字内容（至少 20 字），适用于扫描版 PDF 或 Word 简历…"
            rows={7}
            maxLength={30000}
            className="min-h-[170px] w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 focus:outline-none disabled:opacity-60"
          />
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              已输入 {manualText.trim().length} 字
            </span>
            <button
              type="button"
              disabled={disabled || manualText.trim().length < 20}
              onClick={() => {
                const cleaned = manualText.trim();
                if (cleaned.length < 20 || !onUseSample) return;
                onUseSample("手动粘贴的个人简历.txt", {
                  text: cleaned,
                  pageCount: 1,
                  characterCount: cleaned.length,
                });
                setInputMode("pdf");
              }}
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              确认使用这段简历
            </button>
          </div>
        </div>
      ) : !extraction ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => !disabled && !isParsing && inputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !disabled && !isParsing) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled && !isParsing) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex min-h-[210px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition ${
            isDragging
              ? "border-indigo-500 bg-indigo-50/70"
              : "border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/30"
          } ${disabled || isParsing ? "pointer-events-none opacity-70" : ""}`}
        >
          {isParsing ? (
            <>
              <Loader2 className="mb-3 h-9 w-9 animate-spin text-indigo-600" />
              <p className="text-sm font-medium text-slate-700">
                正在解析 PDF 并提取简历文字…
              </p>
              <p className="mt-1 text-xs text-slate-500">
                纯前端处理，通常只需 1-2 秒
              </p>
            </>
          ) : (
            <>
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/80">
                <UploadCloud className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium text-slate-800">
                点击上传或拖拽 PDF 简历至此
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                仅支持可选中文字的 PDF 文件，大小不超过 10MB
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <p className="truncate text-sm font-semibold text-slate-900">
                  {fileName}
                </p>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {fileSize !== null ? `${formatFileSize(fileSize)} · ` : ""}
                共 {extraction.pageCount} 页 · 已提取{" "}
                <span className="font-semibold text-emerald-700">
                  {extraction.characterCount}
                </span>{" "}
                字
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {canPreviewPdf && onPreviewPdf && (
              <button
                type="button"
                onClick={onPreviewPdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition hover:bg-indigo-700"
              >
                <Eye className="h-3.5 w-3.5" />
                预览原 PDF
              </button>
            )}
            <button
              type="button"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              重新选择 PDF
            </button>
            <button
              type="button"
              onClick={() => setShowPreview((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
            >
              {showPreview ? (
                <>
                  收起提取文字
                  <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  预览提取文字
                  <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
          {!canPreviewPdf && fileName?.toLowerCase().endsWith(".pdf") && (
            <p className="mt-2 text-[11px] text-slate-500">
              该条为旧版仅文字记录，点击「重新选择 PDF」上传后即可永久开启原件预览。
            </p>
          )}

          {showPreview && (
            <div className="mt-3 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed whitespace-pre-wrap text-slate-700">
              {extraction.text}
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
