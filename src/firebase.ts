import { getFirestore } from 'firebase/firestore';
import { auth } from './firebase_auth';
import { firebaseApp } from './firebase_app';

export { auth };
export const db = firebaseApp ? getFirestore(firebaseApp) : null;

export function requireFirebase() {
  if (!auth || !db) throw new Error('firebase/not-configured');
  return { auth, db };
}
