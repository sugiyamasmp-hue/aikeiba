import { NextRequest, NextResponse } from 'next/server';
import { extractTags } from '@/lib/research';

// 議題文からタグを抽出するだけのルート。Firestore検索自体は匿名認証済みのクライアントSDK側
// （lib/firebase.ts の findRelatedClosedSessions）で行い、要約のみを取得する（全文は取得しない）。
export async function GET(req: NextRequest) {
  try {
    const topic = req.nextUrl.searchParams.get('topic');
    if (!topic || !topic.trim()) {
      return NextResponse.json({ error: 'topic は必須です' }, { status: 400 });
    }
    const tags = await extractTags(topic);
    return NextResponse.json({ tags });
  } catch (err) {
    const message = err instanceof Error ? err.message : '不明なエラー';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
