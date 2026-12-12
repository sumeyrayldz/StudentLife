import { getAuth } from 'firebase/auth';
import { firebaseApp } from './firebase_app';

export const auth = firebaseApp ? getAuth(firebaseApp) : null;

export function requireFirebaseAuth() {
  if (!auth) throw new Error('firebase/not-configured');
  return auth;
}
