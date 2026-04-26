import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  User, 
  signInWithPopup, 
  GoogleAuthProvider, 
  browserLocalPersistence, 
  setPersistence,
  signInAnonymously,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile as firebaseUpdateProfile
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, getDocFromServer, updateDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { UserProfile } from '../types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signingIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signInAsGuest: () => Promise<void>;
  registerWithEmail: (email: string, pass: string, name: string) => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  updateUserProfile: (data: Partial<UserProfile>) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    setPersistence(auth, browserLocalPersistence).catch(console.error);

    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    };
    testConnection();

    return onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        const userDoc = doc(db, 'users', user.uid);
        try {
          const snapshot = await getDoc(userDoc);
          
          if (!snapshot.exists()) {
            const newProfile: UserProfile = {
              uid: user.uid,
              displayName: user.displayName || 'Guest User',
              photoURL: user.photoURL || undefined,
              email: user.email || 'guest@anonymous.com',
              lastSeen: serverTimestamp(),
            };
            await setDoc(userDoc, {
              ...newProfile,
              createdAt: serverTimestamp()
            });
            setProfile(newProfile);
          } else {
            setProfile(snapshot.data() as UserProfile);
            await setDoc(userDoc, { lastSeen: serverTimestamp() }, { merge: true });
          }
        } catch (error) {
          console.error("Error fetching/syncing profile:", error);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
  }, []);

  const signInWithGoogle = async () => {
    if (signingIn) return;
    setSigningIn(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      if (error.code !== 'auth/cancelled-popup-request' && error.code !== 'auth/popup-closed-by-user') {
        console.error('Sign in error:', error);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const signInAsGuest = async () => {
    setSigningIn(true);
    try {
      await signInAnonymously(auth);
    } catch (e) {
      console.error(e);
    } finally {
      setSigningIn(false);
    }
  };

  const registerWithEmail = async (email: string, pass: string, name: string) => {
    setSigningIn(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, pass);
      await firebaseUpdateProfile(cred.user, { displayName: name });
      // Firestore profile is handled by useEffect listener
    } finally {
      setSigningIn(false);
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    setSigningIn(true);
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } finally {
      setSigningIn(false);
    }
  };

  const updateUserProfile = async (data: Partial<UserProfile>) => {
    if (!user) return;
    try {
      const userDoc = doc(db, 'users', user.uid);
      await updateDoc(userDoc, { ...data, updatedAt: serverTimestamp() });
      setProfile(prev => prev ? { ...prev, ...data } : null);
      if (data.displayName) {
        await firebaseUpdateProfile(user, { displayName: data.displayName });
      }
    } catch (e) {
      console.error("Update profile error", e);
    }
  };

  const signOut = () => auth.signOut();

  return (
    <AuthContext.Provider value={{ 
      user, profile, loading, signingIn, 
      signInWithGoogle, signInAsGuest, registerWithEmail, loginWithEmail,
      updateUserProfile, signOut 
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
