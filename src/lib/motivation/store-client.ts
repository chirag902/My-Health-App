
"use client";

import { auth, db } from "@/lib/firebase";
import { getIndiaDateKey } from "@/lib/date-utils";

import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";

export interface MotivationRecord {
  message: string;
  theme: string;
  date: string;
  source: "ai" | "fallback";
}

const LOCAL_HISTORY_KEY = "motivation_history_v1";
const HISTORY_LIMIT = 20;

function todayStr(): string {
  return getIndiaDateKey();
}

function localHistory(): MotivationRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);

    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed as MotivationRecord[];
  } catch {
    return [];
  }
}

function saveLocalHistory(
  records: MotivationRecord[]
): void {
  try {
    localStorage.setItem(
      LOCAL_HISTORY_KEY,
      JSON.stringify(records.slice(0, HISTORY_LIMIT))
    );
  } catch {
    // Local storage may be unavailable or full.
  }
}

export async function getTodayAndHistory(): Promise<{
  today: MotivationRecord | null;
  history: MotivationRecord[];
  uid: string | null;
}> {
  const uid = auth.currentUser?.uid ?? null;
  const date = todayStr();

  if (!uid) {
    const history = localHistory();

    const today =
      history.find((record) => record.date === date) ?? null;

    return {
      today,
      history,
      uid: null,
    };
  }

  const todayRef = doc(
    db,
    "users",
    uid,
    "motivation",
    date
  );

  const todaySnap = await getDoc(todayRef);

  const today = todaySnap.exists()
    ? (todaySnap.data() as MotivationRecord)
    : null;

  const historyQuery = query(
    collection(db, "users", uid, "motivation"),
    orderBy("date", "desc"),
    limit(HISTORY_LIMIT)
  );

  const historySnapshot = await getDocs(historyQuery);

  const history = historySnapshot.docs.map(
    (document) => document.data() as MotivationRecord
  );

  return {
    today,
    history,
    uid,
  };
}

export async function saveToday(
  record: MotivationRecord,
  uid: string | null
): Promise<void> {
  if (!uid) {
    const history = localHistory().filter(
      (item) => item.date !== record.date
    );

    saveLocalHistory([record, ...history]);

    return;
  }

  const recordRef = doc(
    db,
    "users",
    uid,
    "motivation",
    record.date
  );

  await setDoc(recordRef, {
    ...record,
    createdAt: serverTimestamp(),
  });
}
