import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  signOut 
} from 'firebase/auth';
import { auth, db } from '../firebase';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const normalizedEmail = (firebaseUser.email || '').trim().toLowerCase();

          // Fetch user doc by UID
          const userDoc = await getDoc(doc(db, 'teachers', firebaseUser.uid));

          // Also scan teachers collection to catch any legacy/duplicate doc IDs with the same email
          let matchingDocs = [];
          try {
            const teachersSnap = await getDocs(collection(db, 'teachers'));
            matchingDocs = teachersSnap.docs.filter(d => {
              if (d.id === firebaseUser.uid) return true;
              const docEmail = (d.data()?.email || '').trim().toLowerCase();
              return normalizedEmail && docEmail === normalizedEmail;
            });
          } catch (scanErr) {
            console.warn("Teachers collection scan skipped:", scanErr);
          }

          const uidData = userDoc.exists() ? userDoc.data() : null;
          const fallbackEmailDoc = matchingDocs.find(d => d.id !== firebaseUser.uid);
          const profileData = uidData || fallbackEmailDoc?.data() || null;

          const teacherDocIds = Array.from(new Set([
            firebaseUser.uid,
            ...matchingDocs.map(d => d.id),
            firebaseUser.email,
            normalizedEmail
          ].filter(Boolean)));

          if (profileData) {
            setRole(profileData.role || 'teacher');
            setUser({
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName,
              ...profileData,
              teacherDocIds
            });
          } else {
            setRole('teacher');
            setUser({
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName,
              teacherDocIds
            });
          }
        } catch (error) {
          console.error("AuthContext Firestore Error:", error);
          setRole('teacher');
          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName,
            teacherDocIds: [firebaseUser.uid, firebaseUser.email].filter(Boolean)
          });
        }
      } else {
        setUser(null);
        setRole(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const login = (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  const logout = () => {
    return signOut(auth);
  };

  const value = {
    user,
    role,
    loading,
    login,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
