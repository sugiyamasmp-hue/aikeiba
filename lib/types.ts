export type ModelId = 'claude' | 'gpt' | 'human';

export interface Participant {
  name: string;
  model: ModelId;
  role: string;
  colorSeed: string;
}

export interface DebateTurn {
  speaker: string; // participant.name
  replyTo: string | null;
  text: string;
  round: number;
}

export interface SessionSummary {
  decisions: string[]; // 決定事項
  pending: string[]; // 保留事項
  insights: string[]; // 重要な気づき・今後の研究テーマ
}

export interface RelatedSummary {
  sessionId: string;
  topic: string;
  tags: string[];
  summary: SessionSummary;
  createdAt: string;
}

export interface AttachedDocument {
  fileName: string;
  text: string; // 抽出済みテキスト（MAX_ATTACHED_DOCUMENT_CHARSで切り詰め済み）
  truncated: boolean;
}

export type SessionStatus = 'active' | 'closed';

export interface ResearchSession {
  id: string;
  topic: string;
  tags: string[]; // 自動抽出タグ（例：['ダート','短距離','ラップ指数']）
  participants: Participant[];
  transcript: DebateTurn[]; // 直近分のみ保持（要約後は圧縮される）
  turnCountSinceSummary: number; // 前回要約からの発言数カウンタ（要約のたびに5へリセット）
  totalTurnCount: number; // セッション全体を通した累計発言数（長時間セッションのバナー判定用。要約でリセットしない）
  runningSummary: string; // 圧縮された「これまでの要点」（要約のたびに更新）
  sessionSummary?: SessionSummary; // セッション終了時の最終まとめ
  linkedPastSummaries?: string[]; // このセッション開始時に参照した過去セッションID
  attachedDocument?: AttachedDocument; // セッション開始時に添付した資料（txt/md/pdf/docxから抽出したテキスト）
  status: SessionStatus;
  createdAt: string;
  updatedAt: string;
}

export const RESEARCH_PARTICIPANTS: Participant[] = [
  { name: 'クロちゃん', model: 'claude', role: 'データ・堅実重視の分析派', colorSeed: '0' },
  { name: 'チャーリー', model: 'gpt', role: '直感・仮説重視の分析派', colorSeed: '1' },
  { name: '浩之さん', model: 'human', role: '', colorSeed: 'you' },
];

export const MODEL_LABELS: Record<ModelId, string> = {
  claude: 'Claude',
  gpt: 'GPT',
  human: '人間',
};

// 自動要約・長時間セッション区切りの閾値（トークン節約設計の根幹）
export const SUMMARY_TRIGGER_TURN_COUNT = 20;
export const RECENT_TURNS_KEPT_AFTER_SUMMARY = 5;
export const LONG_SESSION_BANNER_TURN_COUNT = 40;

// 添付資料から前提知識として使う本文の上限文字数。runningSummary/relatedKnowledgeと同様、
// 毎ターンのAPI呼び出しに乗せ続けるため、トークン節約設計を崩さないようここで上限を切る。
export const MAX_ATTACHED_DOCUMENT_CHARS = 6000;

// 添付ファイルのアップロード上限（バイト）。VercelのServerless Functionsはリクエストボディが
// 4.5MBを超えると、アプリのコードに到達する前にプラットフォーム側が413を返す（変更不可のハード上限）。
// multipart/form-dataのオーバーヘッド分を差し引いて余裕を持たせている。
export const MAX_ATTACHED_FILE_BYTES = 4 * 1024 * 1024; // 4MB
