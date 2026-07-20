// 制御文字（改行・タブ以外）と、対になっていないサロゲート単体（不正なUTF-16）を取り除く。
// ユーザーの直接入力・貼り付けやWord/PDF抽出結果にこうした不正な文字が紛れ込むと、
// 一部ブラウザ（Safari等）ではFirestoreへの保存時に文字列検証エラー
// （例："The string did not match the expected pattern."）が発生しうるため、
// テキストが生成・入力された時点、およびFirestoreへ書き込む直前の両方でこれを通す。
export function sanitizeText(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/g, '')
    .replace(/(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
}

// オブジェクト・配列を再帰的にたどり、中の文字列すべてにsanitizeTextを適用する。
// Firestoreへ渡す直前の最終防衛ラインとして使う（データの形が将来変わっても個別対応が不要になる）。
export function sanitizeDeep<T>(value: T): T {
  if (typeof value === 'string') {
    return sanitizeText(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      result[key] = sanitizeDeep(val);
    }
    return result as T;
  }
  return value;
}
