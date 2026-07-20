import { NextRequest, NextResponse } from 'next/server';
import { extractTextFromFile, UnsupportedFileTypeError } from '@/lib/fileExtract';
import { MAX_ATTACHED_DOCUMENT_CHARS, MAX_ATTACHED_FILE_BYTES } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'ファイルが見つかりません' }, { status: 400 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: 'ファイルが空です' }, { status: 400 });
    }
    if (file.size > MAX_ATTACHED_FILE_BYTES) {
      const limitMb = Math.floor(MAX_ATTACHED_FILE_BYTES / (1024 * 1024));
      return NextResponse.json(
        { error: `ファイルサイズが大きすぎます（${limitMb}MBまで対応）` },
        { status: 413 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const text = await extractTextFromFile(buffer, file.name);
    const trimmed = text.trim();
    if (!trimmed) {
      return NextResponse.json(
        { error: 'ファイルからテキストを抽出できませんでした（画像スキャンPDFなどは今回は非対応です）' },
        { status: 400 },
      );
    }

    // runningSummary/relatedKnowledge同様、毎ターンAPIに乗せ続けるため上限で切り詰める。
    const truncated = trimmed.length > MAX_ATTACHED_DOCUMENT_CHARS;
    const finalText = truncated ? trimmed.slice(0, MAX_ATTACHED_DOCUMENT_CHARS) : trimmed;

    return NextResponse.json({
      fileName: file.name,
      text: finalText,
      truncated,
      charCount: trimmed.length,
    });
  } catch (err) {
    if (err instanceof UnsupportedFileTypeError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : '不明なエラー';
    return NextResponse.json({ error: `ファイルの読み込みに失敗しました: ${message}` }, { status: 500 });
  }
}
