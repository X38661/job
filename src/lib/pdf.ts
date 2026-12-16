import type { PdfExtractionResult } from "@/types/analysis";

const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

interface TextItemLike {
  str: string;
  hasEOL?: boolean;
  transform?: number[];
}

function isTextItem(item: unknown): item is TextItemLike {
  return (
    typeof item === "object" &&
    item !== null &&
    "str" in item &&
    typeof (item as { str: unknown }).str === "string"
  );
}

/**
 * 在浏览器端从 PDF 文件中提取纯文本，不上传文件到服务端。
 */
export async function extractTextFromPdf(
  file: File
): Promise<PdfExtractionResult> {
  const isPdfMime = file.type === "application/pdf";
  const isPdfExt = file.name.toLowerCase().endsWith(".pdf");

  if (!isPdfMime && !isPdfExt) {
    throw new Error("请上传 PDF 格式的简历文件（.pdf）。");
  }

  if (file.size === 0) {
    throw new Error("上传的文件为空，请检查后重新选择。");
  }

  if (file.size > MAX_PDF_SIZE_BYTES) {
    throw new Error("PDF 文件不能超过 10MB，请压缩后再上传。");
  }

  // 使用 pdfjs-dist/legacy 版本，内置 Map.prototype.getOrInsertComputed 等 polyfill，兼容所有主流浏览器
  const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  pdfjsLib.GlobalWorkerOptions.workerSrc = `${origin}/pdf.worker.min.mjs`;

  const arrayBuffer = await file.arrayBuffer();

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    cMapUrl: `${origin}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${origin}/standard_fonts/`,
    useSystemFonts: true,
  });

  let pdfDocument;
  try {
    pdfDocument = await loadingTask.promise;
  } catch (error) {
    console.error("[PDF Parse Error]", error);
    await loadingTask.destroy().catch(() => undefined);
    const message = error instanceof Error ? error.message : "";
    if (message.toLowerCase().includes("password")) {
      throw new Error("该 PDF 文件受密码保护，请先解除加密后再上传。");
    }
    if (message.toLowerCase().includes("invalid pdf")) {
      throw new Error("该文件不是有效的 PDF 结构，请重新导出标准 PDF 或切换为「粘贴简历文字」。");
    }
    throw new Error(
      `PDF 解析失败${message ? `（${message.slice(0, 80)}）` : ""}，你也可以点击「粘贴简历文字」直接使用。`
    );
  }

  const pageCount = pdfDocument.numPages;
  const pageTexts: string[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await pdfDocument.getPage(pageNumber);
      const textContent = await page.getTextContent();

      let lastY: number | null = null;
      const lines: string[] = [];
      let currentLine = "";

      for (const rawItem of textContent.items) {
        if (!isTextItem(rawItem)) continue;

        const text = rawItem.str;
        const currentY =
          Array.isArray(rawItem.transform) && rawItem.transform.length >= 6
            ? rawItem.transform[5]
            : null;

        if (
          lastY !== null &&
          currentY !== null &&
          Math.abs(currentY - lastY) > 4
        ) {
          if (currentLine.trim()) {
            lines.push(currentLine.trim());
          }
          currentLine = text;
        } else {
          if (
            currentLine &&
            text &&
            !currentLine.endsWith(" ") &&
            !text.startsWith(" ") &&
            /[A-Za-z0-9]$/.test(currentLine) &&
            /^[A-Za-z0-9]/.test(text)
          ) {
            currentLine += ` ${text}`;
          } else {
            currentLine += text;
          }
        }

        if (rawItem.hasEOL) {
          if (currentLine.trim()) {
            lines.push(currentLine.trim());
          }
          currentLine = "";
          lastY = null;
        } else if (currentY !== null) {
          lastY = currentY;
        }
      }

      if (currentLine.trim()) {
        lines.push(currentLine.trim());
      }

      if (lines.length > 0) {
        pageTexts.push(lines.join("\n"));
      }
    }
  } finally {
    await pdfDocument.cleanup().catch(() => undefined);
    await loadingTask.destroy().catch(() => undefined);
  }

  const fullText = pageTexts
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (fullText.length < 20) {
    throw new Error(
      "未能从该 PDF 中提取到足够的有效文字，该文件可能是纯图片扫描件。请上传可选中文字的文本型 PDF 简历。"
    );
  }

  return {
    text: fullText,
    pageCount,
    characterCount: fullText.length,
  };
}
