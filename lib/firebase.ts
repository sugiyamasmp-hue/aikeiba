import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  addDoc,
  query,
  where,
  orderBy,
  limit as fsLimit,
  type Firestore,
} from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged, type Auth } from 'firebase/auth';
import type { DebateTurn, RelatedSummary, ResearchSession } from '@/lib/types';
import { sanitizeDeep } from '@/lib/textSanitize';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

function getFirebaseApp(): FirebaseApp {
  const apps = getApps();
  return apps.length ? apps[0] : initializeApp(firebaseConfig);
}

export function getDb(): Firestore {
  return getFirestore(getFirebaseApp());
}

export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}

let authReady: Promise<string> | null = null;

// 個人利用前提の簡易認証（匿名認証）。UIDが確定するまで待つ。
export function ensureAnonymousAuth(): Promise<string> {
  if (!authReady) {
    const auth = getFirebaseAuth();
    authReady = new Promise((resolve, reject) => {
      const unsubscribe = onAuthStateChanged(
        auth,
        (user) => {
          if (user) {
            unsubscribe();
            resolve(user.uid);
          }
        },
        reject,
      );
      signInAnonymously(auth).catch(reject);
    });
  }
  return authReady;
}

const SESSIONS_COLLECTION = 'researchSessions';
const FULL_LOG_SUBCOLLECTION = 'fullLog';

export async function saveResearchSession(session: ResearchSession): Promise<void> {
  const uid = await ensureAnonymousAuth();
  // ownerUid はFirestoreセキュリティルールでの本人判定用に付与する（ResearchSession型には含めない）。
  // 人間の発言など未検証の文字列が混じるため、書き込み直前にsanitizeDeepを必ず通す。
  await setDoc(doc(getDb(), SESSIONS_COLLECTION, session.id), sanitizeDeep({ ...session, ownerUid: uid }));
}

export async function listResearchSessions(max = 50): Promise<ResearchSession[]> {
  const uid = await ensureAnonymousAuth();
  const q = query(
    collection(getDb(), SESSIONS_COLLECTION),
    where('ownerUid', '==', uid),
    orderBy('updatedAt', 'desc'),
    fsLimit(max),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as ResearchSession);
}

export async function getResearchSession(id: string): Promise<ResearchSession | null> {
  await ensureAnonymousAuth();
  const snap = await getDoc(doc(getDb(), SESSIONS_COLLECTION, id));
  return snap.exists() ? (snap.data() as ResearchSession) : null;
}

// 圧縮前の生ログは、画面には出さないが失わないよう常にサブコレクションへ退避して残す。
export async function appendFullLogTurn(sessionId: string, turn: DebateTurn): Promise<void> {
  await ensureAnonymousAuth();
  await addDoc(collection(getDb(), SESSIONS_COLLECTION, sessionId, FULL_LOG_SUBCOLLECTION), sanitizeDeep(turn));
}

// 新しい研究会の議題からタグで絞り込み、過去のクローズ済みセッションの「要約のみ」を取得する。
// 全文transcriptは決して取得しない（トークン節約設計の核）。
export async function findRelatedClosedSessions(tags: string[], max = 5): Promise<RelatedSummary[]> {
  if (tags.length === 0) return [];
  const uid = await ensureAnonymousAuth();
  const q = query(
    collection(getDb(), SESSIONS_COLLECTION),
    where('ownerUid', '==', uid),
    where('status', '==', 'closed'),
    where('tags', 'array-contains-any', tags.slice(0, 10)),
    fsLimit(max),
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => d.data() as ResearchSession)
    .filter((s) => !!s.sessionSummary)
    .map((s) => ({
      sessionId: s.id,
      topic: s.topic,
      tags: s.tags,
      summary: s.sessionSummary!,
      createdAt: s.createdAt,
    }));
}
