"use client";

import { Sparkles, Trash2 } from "lucide-react";

const SAMPLE_JD = `岗位名称：高级前端工程师（AI 产品方向）

岗位职责：
1. 负责公司核心 AI Web 应用的前端架构设计与开发，使用 Next.js、React、TypeScript 构建高性能、易用的交互界面。
2. 与产品经理、设计师及后端工程师紧密协作，推动流式对话、文档解析、可视化分析等核心功能落地。
3. 持续优化首屏加载速度、渲染性能与工程化规范，提升团队开发效率与代码质量。

任职要求：
1. 3 年及以上前端开发经验，熟练掌握 React、Next.js、TypeScript 与 Tailwind CSS。
2. 具备良好的组件抽象能力与状态管理经验，有复杂中后台或 SaaS / AI 工具产品经验优先。
3. 熟悉前后端接口协作与常见 Web 安全规范，具备独立排查性能瓶颈的能力。
4. 良好的沟通协作能力与产品思维，能够以结果为导向推动需求高质量交付。`;

interface JobDescriptionCardProps {
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

export function JobDescriptionCard({
  value,
  disabled = false,
  onChange,
}: JobDescriptionCardProps) {
  const charCount = value.trim().length;

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-600">
            2
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              粘贴目标岗位描述（JD）
            </h2>
            <p className="text-xs text-slate-500">
              建议包含岗位职责与任职要求，分析会更精准
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {!value.trim() && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(SAMPLE_JD)}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              填入示例 JD
            </button>
          )}
          {value.length > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange("")}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-rose-600 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              清空
            </button>
          )}
        </div>
      </div>

      <textarea
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder="请粘贴招聘网站上的目标岗位职责、任职要求、加分项等内容（至少 20 字）…"
        rows={8}
        maxLength={15000}
        className="min-h-[210px] w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
      />

      <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
        <span>
          {charCount > 0 && charCount < 20
            ? `还需至少输入 ${20 - charCount} 字`
            : "内容越完整，优化建议与面试预测越贴合"}
        </span>
        <span>{charCount} / 15000 字</span>
      </div>
    </div>
  );
}
