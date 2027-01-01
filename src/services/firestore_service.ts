import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { requireFirebase } from '../firebase';

export type UserDataCollection =
  | 'budgetTransactions'
  | 'plannedPurchases'
  | 'budgetSettings'
  | 'meals'
  | 'foods'
  | 'weightEntries'
  | 'courses'
  | 'studySessions'
  | 'tasks'
  | 'goals'
  | 'notifications';

function userCollection(collectionName: UserDataCollection) {
  const { auth, db } = requireFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('auth/not-signed-in');
  return collection(db, 'users', user.uid, collectionName);
}

export async function saveUserProfile(profile: { uid: string; displayName: string; email: string | null }) {
  const { auth, db } = requireFirebase();
  const user = auth.currentUser;
  if (!user || user.uid !== profile.uid) throw new Error('auth/not-signed-in');
  await setDoc(doc(db, 'users', user.uid), { ...profile, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }, { merge: true });
}

export async function createUserRecord<T extends Record<string, unknown>>(collectionName: UserDataCollection, data: T) {
  const ref = await addDoc(userCollection(collectionName), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getUserRecord<T extends Record<string, unknown>>(collectionName: UserDataCollection, recordId: string): Promise<(T & { id: string }) | null> {
  const snapshot = await getDoc(doc(userCollection(collectionName), recordId));
  return snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as T & { id: string }) : null;
}

export async function saveUserRecord(collectionName: UserDataCollection, recordId: string, data: Record<string, unknown>) {
  await setDoc(doc(userCollection(collectionName), recordId), { ...data, updatedAt: serverTimestamp() }, { merge: true });
}

export async function readUserRecords<T extends Record<string, unknown>>(collectionName: UserDataCollection): Promise<Array<T & { id: string }>> {
  const snapshot = await getDocs(userCollection(collectionName));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as T & { id: string });
}

export async function updateUserRecord(collectionName: UserDataCollection, recordId: string, changes: Record<string, unknown>) {
  const ref = doc(userCollection(collectionName), recordId);
  await updateDoc(ref, { ...changes, updatedAt: serverTimestamp() });
}

export async function deleteUserRecord(collectionName: UserDataCollection, recordId: string) {
  await deleteDoc(doc(userCollection(collectionName), recordId));
}

export function subscribeToUserRecords<T extends Record<string, unknown>>(
  collectionName: UserDataCollection,
  onRecords: (records: Array<T & { id: string }>) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(userCollection(collectionName), (snapshot) => {
    onRecords(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as T & { id: string }));
  }, (error) => onError?.(error));
}
