import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User
} from "firebase/auth";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "firebase/firestore";
import type { StoredAppState } from "@/lib/types";

const cfg = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

export const firebaseEnabled = Object.values(cfg).every(Boolean);

const app = firebaseEnabled ? (getApps()[0] ?? initializeApp(cfg as Record<string, string>)) : null;

export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

export async function signInGoogle() {
  if (!auth) return;
  await signInWithPopup(auth, new GoogleAuthProvider());
}

export async function signOutGoogle() {
  if (!auth) return;
  await signOut(auth);
}

export function onUserChange(cb: (user: User | null) => void) {
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}

export async function loadCloudState(uid: string): Promise<StoredAppState | null> {
  if (!db) return null;
  const ref = doc(db, "lifemax-users", uid);
  const snap = await getDoc(ref);
  return snap.exists() ? (snap.data().state as StoredAppState) : null;
}

export async function saveCloudState(uid: string, state: StoredAppState) {
  if (!db) return;
  const ref = doc(db, "lifemax-users", uid);
  await setDoc(ref, { state, updatedAt: serverTimestamp() }, { merge: true });
}
