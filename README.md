# 競馬研究所（Keiba Lab）

クロちゃん（Claude）・チャーリー（GPT）・浩之さんの3者が、血統・ラップ指数・コース傾向など競馬に関する
テーマを継続的に議論する研究所アプリ。`ai-rondan` の会議モード（人間が割り込み発言できる進行）を土台に、
議論が長期間・複数回続いてもAPIコストが膨らまないトークン節約設計を組み込んでいる。

詳細仕様は [`keiba-lab-spec.md`](./keiba-lab-spec.md) を参照。

## セットアップ

### 1. APIキーの取得
- Anthropic: https://console.anthropic.com/ でAPIキーを発行
- OpenAI: https://platform.openai.com/ でAPIキーを発行

### 2. Firebaseプロジェクトの準備
1. https://console.firebase.google.com/ でプロジェクトを新規作成（既存の `ai-rondan` 用プロジェクトを
   流用してもよい。Firestoreのコレクション名が `researchSessions` で分かれているため衝突しない）
2. 「Authentication」→「Sign-in method」で **匿名（Anonymous）** を有効化
3. 「Firestore Database」を作成（本番モードでよい。ルールは後述の `firestore.rules` を使う）
4. 「プロジェクトの設定」→「マイアプリ」でウェブアプリを追加し、`apiKey` / `authDomain` /
   `projectId` / `appId` を控える

### 3. セキュリティルール・インデックスの反映
このリポジトリには `firestore.rules`（匿名認証のUIDと一致するデータのみ読み書き許可）と
`firestore.indexes.json`（一覧・タグ検索用の複合インデックス）を同梱している。Firebase CLIで反映する:

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only firestore --project <あなたのFirebaseプロジェクトID>
```

CLIを使わない場合は、Firestoreコンソールの「ルール」タブに `firestore.rules` の内容を貼り付け、
「インデックス」タブで `firestore.indexes.json` と同じ複合インデックスを手動作成してもよい
（タグ検索を試したときに Firestore がインデックス作成用リンクをエラーメッセージに出すので、
それをクリックして作成する方法が一番簡単）。

### 4. 環境変数の設定

```bash
npm install
cp .env.local.example .env.local
```

`.env.local` に以下を記入:

```
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=xxxx.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=xxxx
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

### 5. 起動

```bash
npm run dev
```

`http://localhost:3000` を開く。`.env.local` は `.gitignore` 済みなのでコミットされない。

## Firebase環境変数チェックリスト（Vercelデプロイ用）

`auth/invalid-api-key` などFirebase接続エラーが出た場合は、まずここを確認する。
コード側（`lib/firebase.ts`）が実際に参照している環境変数は以下の4つのみ：

| 環境変数名 | Firebaseコンソールでの取得場所 |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | プロジェクトの設定（歯車アイコン）→「全般」タブ→「マイアプリ」→対象のウェブアプリ→ `apiKey` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | 同上 → `authDomain`（`xxxx.firebaseapp.com` の形式） |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | 同上 → `projectId`（プロジェクトの設定の一番上にも表示される） |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | 同上 → `appId`（`1:xxxx:web:xxxx` の形式） |

Firebaseコンソールでは「プロジェクトの設定」→「全般」タブを下にスクロールし、「マイアプリ」の
ウェブアプリを選ぶと、`SDK の設定と構成` の「構成」表示でこれらの値がまとめて見られる。

### Vercel側の設定でよくある間違い

Vercelプロジェクトの `Settings → Environment Variables` で以下を確認する：

1. **変数名のスペルミス**：`NEXT_PUBLIC_FIREBASE_API_KEY` のように、上記の表と1文字違わず一致しているか
   （大文字・小文字、アンダースコアの位置も含む）
2. **`NEXT_PUBLIC_` プレフィックスの付け忘れ**：このプレフィックスがないとブラウザ側（クライアント）の
   コードから値を読めず、`initializeApp` に `undefined` が渡って `auth/invalid-api-key` になる
3. **値の前後に余計な文字が混入していないか**：Firebaseコンソールからコピペする際に、ダブルクォート
   （`"..."`）や改行・半角スペースが値の前後に紛れ込んでいないか
4. **登録先の環境（Production / Preview / Development）**：今アクセスしているURLに対応する環境に
   変数が登録されているか
   - `aikeiba-delta.vercel.app` のような `<プロジェクト名>-<ランダムな単語>.vercel.app` は
     Vercelの **Production** デプロイのドメイン
   - ブランチ名やコミットハッシュが付いたURL（例: `aikeiba-git-branch-xxx.vercel.app`）は
     **Preview** 環境
   - 環境変数はProduction / Preview / Developmentごとに別々に登録できるため、必要な環境に
     チェックが入っているか確認する
5. **4つとも同じFirebaseプロジェクトの値になっているか**：`ai-rondan` など別プロジェクトの値が
   混ざっていないか（`projectId` と `authDomain` のプロジェクトIDが一致しているかで確認できる）

### 環境変数を変更したら

Vercelの環境変数は **保存しただけでは既存のデプロイには反映されない**。値を追加・修正したら、
Vercelダッシュボードの「Deployments」タブから最新のデプロイの「…」メニュー→
「Redeploy」を実行する（キャッシュを使わず再ビルドされるよう "Use existing Build Cache" は
チェックを外すのが確実）。再デプロイが完了してから、対象のURLで動作確認する。

## トークン節約設計（最重要要件）

- **自動要約・圧縮**：1セッション内で発言数が20を超えると、会話ログを「決定事項／保留事項／重要な気づき」に
  自動圧縮し、以後のAPI呼び出しはこの要約＋直近5発言のみを前提に送る。
- **セッションを跨いだ知見の引き継ぎ**：新しい研究会を始める際は、議題から抽出したタグでFirestoreを検索し、
  過去セッションの要約のみ（全文は含めない）を「これまでの研究所の知見」として画面表示・前提知識に使う。
- **長時間セッションの区切り提案**：発言数が40を超えるとバナーで区切りを提案し、要約を引き継いだ状態で
  新しい議題の研究会を開始できる。
- **生ログの保持**：要約で圧縮された生の発言も `researchSessions/{id}/fullLog` サブコレクションに
  そのまま保持し、失われない。

## 添付資料の読み込み

研究会の開始時に、議題入力欄の下から資料ファイルを添付できる（任意）。

- 対応形式：`.txt` / `.md`（そのままテキストとして読む）、`.pdf` / `.docx`（テキスト抽出）
- 画像スキャンPDFのOCRは非対応。対応外の形式（.jpg / .xlsx など）を選択した場合は
  「このファイル形式は今のところ非対応です（txt / md / pdf / docx のみ）」と明示的にエラー表示する
- 抽出したテキストは長すぎる場合に先頭部分（`MAX_ATTACHED_DOCUMENT_CHARS` 文字、`lib/types.ts` で定義）
  のみに切り詰めてから使用する（runningSummary/relatedKnowledge同様、毎ターンのAPI呼び出しに
  乗せ続けるため、トークン節約設計を崩さないための上限）
- セッションを通じて `AttachedDocument`（ファイル名・抽出テキスト）として保持し、発言生成の
  システムプロンプトに前提資料として含める。Firestoreにもセッションの一部として保存される

## 主な構成

- `app/api/research/*` — 発言生成・要約・セッション終了・関連タグ抽出・添付ファイル抽出のAPIルート
- `lib/research.ts` — 要約・タグ抽出などトークン節約設計の中核ロジック（claude-sonnet-5使用）
- `lib/fileExtract.ts` — 添付ファイル（txt/md/pdf/docx）からのテキスト抽出
- `lib/firebase.ts` — Firestore（`researchSessions` コレクション）への保存・検索
- `components/` — Apple風ミニマルUIのコンポーネント一式
