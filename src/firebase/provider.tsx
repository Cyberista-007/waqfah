'use client';

import React, { createContext, useContext, ReactNode, useState, useEffect, useMemo } from 'react';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Firestore, getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { Auth, User, onAuthStateChanged, getAuth } from 'firebase/auth';
import { Functions, getFunctions } from 'firebase/functions';
import { FirebaseStorage, getStorage } from 'firebase/storage';

import { FirebaseErrorListener } from '@/components/FirebaseErrorListener';
import { HomePageSkeleton } from '@/components/skeletons';
import type { UserProfile } from '@/lib/types';
import { firebaseConfig } from './config';
import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';
import { CinematicAppLoader } from '@/components/skeletons';


interface FirebaseServices {
    app: FirebaseApp;
    auth: Auth;
    firestore: Firestore;
    functions: Functions;
    storage: FirebaseStorage;
}

export interface FirebaseContextState {
  services: FirebaseServices | null;
  user: User | null;
  isUserLoading: boolean;
  userError: Error | null;
}

export const FirebaseContext = createContext<FirebaseContextState | undefined>(undefined);

interface FirebaseProviderProps {
  children: ReactNode;
}

export const FirebaseProvider: React.FC<FirebaseProviderProps> = ({ children }) => {
    const [services, setServices] = useState<FirebaseServices | null>(null);
    const [authState, setAuthState] = useState<{
        user: User | null;
        isUserLoading: boolean;
        userError: Error | null;
    }>({
        user: null,
        isUserLoading: true,
        userError: null,
    });

    useEffect(() => {
        try {
            const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
            const auth = getAuth(app);
            
            let firestore: Firestore;
            try {
                const isNativeMobile =
                    typeof window !== 'undefined' &&
                    Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
                firestore = initializeFirestore(app, {
                    localCache: isNativeMobile
                        ? persistentLocalCache()
                        : persistentLocalCache({
                              tabManager: persistentMultipleTabManager(),
                          }),
                });
            } catch (err) {
                firestore = getFirestore(app);
            }
            const functions = getFunctions(app);
            const storage = getStorage(app);

            const loadedServices = { app, auth, firestore, functions, storage };
            setServices(loadedServices);

            const unsubscribe = onAuthStateChanged(
                auth,
                (firebaseUser) => {
                    // Unblock UI immediately instead of waiting on a Firestore getDoc roundtrip
                    setAuthState({ user: firebaseUser, isUserLoading: false, userError: null });

                    if (firebaseUser) {
                        const checkedKey = `waqfah_profile_checked_${firebaseUser.uid}`;
                        const alreadyChecked =
                            typeof sessionStorage !== 'undefined' && sessionStorage.getItem(checkedKey) === '1';

                        if (!alreadyChecked) {
                            const userRef = doc(firestore, "users", firebaseUser.uid);
                            getDoc(userRef)
                                .then(async (userSnap) => {
                                    if (!userSnap.exists()) {
                                        const newUserProfile: Omit<UserProfile, 'id' | 'role'> = {
                                            name: firebaseUser.displayName || "مستخدم جديد",
                                            email: firebaseUser.email!,
                                            photoURL: firebaseUser.photoURL || '',
                                            createdAt: Timestamp.now().toDate().toISOString() as any,
                                            minutesListened: 0,
                                            lecturesCompleted: 0,
                                        };
                                        await setDoc(userRef, {
                                            ...newUserProfile,
                                            role: 'user',
                                        });
                                    }
                                    if (typeof sessionStorage !== 'undefined') {
                                        sessionStorage.setItem(checkedKey, '1');
                                    }
                                })
                                .catch((e: any) => {
                                    console.error("FirebaseProvider profile check error:", e?.message);
                                });
                        }
                    }
                },
                (error) => {
                    console.error("FirebaseProvider: onAuthStateChanged callback error:", error.message);
                    setAuthState({ user: null, isUserLoading: false, userError: error });
                }
            );
            return () => unsubscribe();
        } catch (e: any) {
            console.error("FirebaseProvider outer error:", e.message, e.stack);
        }
    }, []);

    const contextValue = useMemo(() => ({
        services,
        ...authState,
    }), [services, authState]);

    return (
        <FirebaseContext.Provider value={contextValue}>
            {services && <FirebaseErrorListener />}
            {children}
        </FirebaseContext.Provider>
    );
};

export const useAuth = (): Auth => {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within a FirebaseProvider');
  }
  return (context.services?.auth ?? null) as unknown as Auth;
};

export const useFirestore = (): Firestore => {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirestore must be used within a FirebaseProvider');
  }
  return (context.services?.firestore ?? null) as unknown as Firestore;
};

export const useFirebaseApp = (): FirebaseApp => {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirebaseApp must be used within a FirebaseProvider');
  }
  return (context.services?.app ?? null) as unknown as FirebaseApp;
};

export const useFunctions = (): Functions => {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFunctions must be used within a FirebaseProvider');
  }
  return (context.services?.functions ?? null) as unknown as Functions;
};

export const useStorage = (): FirebaseStorage => {
    const context = useContext(FirebaseContext);
    if (context === undefined) {
        throw new Error('useStorage must be used within a FirebaseProvider');
    }
    return (context.services?.storage ?? null) as unknown as FirebaseStorage;
};

export function useMemoFirebase<T>(factory: () => T, deps: React.DependencyList): T | null {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(factory, deps);
}
