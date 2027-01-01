import {
  createUserWithEmailAndPassword,
  browserLocalPersistence,
  browserSessionPersistence,
  sendPasswordResetEmail,
  setPersistence,
  signOut,
  signInWithEmailAndPassword,
  updateProfile,
  type UserCredential,
} from 'firebase/auth';
import { requireFirebaseAuth } from '../firebase_auth';

export async function registerWithEmailPassword(name: string, email: string, password: string): Promise<UserCredential> {
  const auth = requireFirebaseAuth();
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(credential.user, { displayName: name.trim() });
  const { saveUserProfile } = await import('./firestore_service');
  await saveUserProfile({
    uid: credential.user.uid,
    displayName: name.trim(),
    email: credential.user.email,
  });
  return credential;
}

export async function loginWithEmailPassword(email: string, password: string, remember = true): Promise<UserCredential> {
  const auth = requireFirebaseAuth();
  await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  if (remember) window.localStorage.setItem('studentlife-remembered-email', email.trim());
  return credential;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(requireFirebaseAuth(), email.trim());
}

export async function logoutFromApp(): Promise<void> {
  await signOut(requireFirebaseAuth());
}

export function authErrorTranslationKey(error: unknown): string {
  if (!(error instanceof Error)) return 'authGenericError';
  if (error.message === 'firebase/not-configured') return 'authFirebaseNotConfigured';

  const code = (error as Error & { code?: string }).code;
  switch (code) {
    case 'auth/email-already-in-use': return 'authEmailAlreadyInUse';
    case 'auth/invalid-email': return 'authInvalidEmail';
    case 'auth/weak-password': return 'authWeakPassword';
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/user-not-found':
    case 'auth/wrong-password': return 'authInvalidCredentials';
    case 'auth/too-many-requests': return 'authTooManyRequests';
    default: return 'authGenericError';
  }
}
