import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase_auth';
import { subscribeToUserRecords, type UserDataCollection } from '../services/firestore_service';

export function useUserRecords<T extends Record<string, unknown>>(collectionName: UserDataCollection) {
  const [records, setRecords] = useState<Array<T & { id: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!auth) {
      setError('authFirebaseNotConfigured');
      setLoading(false);
      return;
    }

    let stopListening: (() => void) | undefined;
    const stopAuthListener = onAuthStateChanged(auth, (user) => {
      stopListening?.();
      setRecords([]);
      setError('');
      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);
      stopListening = subscribeToUserRecords<T>(collectionName, (nextRecords) => {
        setRecords(nextRecords);
        setLoading(false);
      }, () => {
        setError('firestoreLoadError');
        setLoading(false);
      });
    });

    return () => {
      stopListening?.();
      stopAuthListener();
    };
  }, [collectionName]);

  return { records, loading, error };
}
