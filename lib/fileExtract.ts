import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { sanitizeText } from '@/lib/textSanitize';

export const SUPPORTED_FILE_EXTENSIONS = ['.txt', '.md', '.pdf', '.docx'] as const;

export class UnsupportedFileTypeError extends Error {
  constructor() {
    super('このファイル形式は今のところ非対応です（txt / md / pdf / docx のみ）');
    this.name = 'UnsupportedFileTypeError';
  }
}

function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot === -1 ? '' : fileName.slice(dot).toLowerCase();
}

async function extractPdfText(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: buffer });
  try {
    // ページ区切りマーカー（デフォルトで挿入される "-- page_number of total_number --"）は不要なので消す
    const result = await parser.getText({ pageJoiner: '\n' });
    return result.text;
  } finally {
    await parser.destroy();
  }
}

async function extractDocxText(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer });
  return result.value;
}

// アップロードされたファイルからプレーンテキストを抽出する。
// 対応形式外は UnsupportedFileTypeError を投げ、呼び出し側で明示的にエラー表示させる（サイレント失敗させない）。
export async function extractTextFromFile(buffer: Buffer, fileName: string): Promise<string> {
  const ext = extensionOf(fileName);
  switch (ext) {
    case '.txt':
    case '.md':
      return sanitizeText(buffer.toString('utf-8'));
    case '.pdf':
      return sanitizeText(await extractPdfText(buffer));
    case '.docx':
      return sanitizeText(await extractDocxText(buffer));
    default:
      throw new UnsupportedFileTypeError();
  }
}

// 文字数上限で切り詰める際、サロゲートペアの真ん中で切って壊れた文字列を作らないようにする。
export function truncateSafely(text: string, maxChars: number): { text: string; truncated: boolean } {
  if (text.length <= maxChars) return { text, truncated: false };
  let end = maxChars;
  const code = text.charCodeAt(end - 1);
  if (code >= 0xd800 && code <= 0xdbff) end -= 1;
  return { text: text.slice(0, end), truncated: true };
}
