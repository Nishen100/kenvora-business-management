import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { generateSafeBusinessId } from '../lib/validation';
import type { Business, BusinessFormInput, UserProfile } from '../types/kenvora';

interface AuthContextValue {
  user: User | null;
  userProfile: UserProfile | null;
  businesses: Business[];
  activeBusiness: Business | null;
  authReady: boolean;
  loadingWorkspace: boolean;
  workspaceError: string | null;
  registerWithEmail: (fullName: string, email: string, password: string) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  createBusinessWorkspace: (input: BusinessFormInput) => Promise<Business>;
  updateBusinessWorkspace: (businessId: string, input: BusinessFormInput) => Promise<void>;
  switchActiveBusiness: (businessId: string) => Promise<void>;
  updateUserProfileInfo: (input: { fullName: string; phone: string }) => Promise<void>;
  reloadWorkspaces: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 8 characters with letters and numbers.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email address or password. Please verify your details and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts detected. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet connection and retry.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Authentication. Enable the Email/Password provider in Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact your workspace administrator.';
    default:
      if (error instanceof Error && error.message) {
        if (error.message.startsWith('{') && error.message.includes('operationType')) {
          return 'Unable to complete workspace profile setup due to Firestore permissions. Please verify your rules or try signing in again.';
        }
        return error.message;
      }
      return 'Authentication could not be completed. Please try again.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const registeringRef = useRef(false);

  const loadUserAndBusinesses = useCallback(async (firebaseUser: User) => {
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    const uid = firebaseUser.uid;
    const userDocPath = `users/${uid}`;

    try {
      let profileData: UserProfile | null = null;
      const userRef = doc(db, 'users', uid);

      try {
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          profileData = userSnap.data() as UserProfile;
        } else {
          const rawName = (firebaseUser.displayName || '').trim();
          const safeName = rawName.length >= 2 ? rawName.slice(0, 100) : 'Business Owner';
          const rawEmail = (firebaseUser.email || '').trim().toLowerCase();
          const safeEmail = rawEmail.length >= 5 ? rawEmail.slice(0, 120) : 'owner@business.com';
          const fallbackProfile = {
            uid,
            fullName: safeName,
            email: safeEmail,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, fallbackProfile);
          const createdSnap = await getDoc(userRef);
          profileData = createdSnap.exists()
            ? (createdSnap.data() as UserProfile)
            : (fallbackProfile as UserProfile);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, userDocPath);
      }

      setUserProfile(profileData);

      const businessesPath = 'businesses';
      let loadedBusinesses: Business[] = [];
      try {
        const q = query(
          collection(db, businessesPath),
          where('ownerId', '==', uid),
          limit(20)
        );
        const snap = await getDocs(q);
        loadedBusinesses = snap.docs.map((d) => d.data() as Business);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, businessesPath);
      }

      setBusinesses(loadedBusinesses);

      const preferredId = profileData?.activeBusinessId;
      const matchingPreferred = loadedBusinesses.find((b) => b.businessId === preferredId);
      if (matchingPreferred) {
        setSelectedBusinessId(matchingPreferred.businessId);
      } else if (loadedBusinesses.length > 0) {
        setSelectedBusinessId(loadedBusinesses[0].businessId);
      } else {
        setSelectedBusinessId(null);
      }
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to load your workspace data.'
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        if (!registeringRef.current) {
          void loadUserAndBusinesses(firebaseUser);
        }
      } else {
        setUserProfile(null);
        setBusinesses([]);
        setSelectedBusinessId(null);
        setLoadingWorkspace(false);
        setWorkspaceError(null);
      }
    });

    return unsubscribe;
  }, [loadUserAndBusinesses]);

  const reloadWorkspaces = useCallback(async () => {
    if (!auth.currentUser) return;
    await loadUserAndBusinesses(auth.currentUser);
  }, [loadUserAndBusinesses]);

  const registerWithEmail = useCallback(
    async (fullName: string, email: string, password: string) => {
      const trimmedName = fullName.trim();
      const cleanName = (trimmedName.length >= 2 ? trimmedName : 'Business Owner').slice(0, 100);
      const cleanEmail = email.trim().toLowerCase().slice(0, 120);

      registeringRef.current = true;
      try {
        const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const createdUser = credential.user;

        await updateProfile(createdUser, { displayName: cleanName });

        try {
          await sendEmailVerification(createdUser);
        } catch {
          // Non-fatal if verification email rate-limit or template isn't configured yet
        }

        const userPath = `users/${createdUser.uid}`;
        const userRef = doc(db, 'users', createdUser.uid);
        try {
          const existingUserSnap = await getDoc(userRef);
          if (!existingUserSnap.exists()) {
            await setDoc(userRef, {
              uid: createdUser.uid,
              fullName: cleanName,
              email: cleanEmail,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(userRef, {
              fullName: cleanName,
              email: cleanEmail,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, userPath);
        }

        await loadUserAndBusinesses(createdUser);
      } finally {
        registeringRef.current = false;
      }
    },
    [loadUserAndBusinesses]
  );

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    await signInWithEmailAndPassword(auth, cleanEmail, password);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim().toLowerCase());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) {
      throw new Error('You must be signed in to request a verification email.');
    }
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshAuthUser = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
    return Boolean(auth.currentUser.emailVerified);
  }, []);

  const createBusinessWorkspace = useCallback(
    async (input: BusinessFormInput): Promise<Business> => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('Authentication required to create a business workspace.');
      }

      const businessId = generateSafeBusinessId();
      const batch = writeBatch(db);
      const businessRef = doc(db, 'businesses', businessId);
      const memberRef = doc(db, 'businesses', businessId, 'members', currentUser.uid);
      const userRef = doc(db, 'users', currentUser.uid);

      const businessPayload: Record<string, unknown> = {
        businessId,
        ownerId: currentUser.uid,
        name: input.name.trim().slice(0, 120),
        industry: input.industry.trim().slice(0, 80),
        vatRegistered: Boolean(input.vatRegistered),
        email: input.email.trim().toLowerCase().slice(0, 120),
        currency: 'ZAR',
        subscriptionTier: 'free_trial',
        subscriptionStatus: 'trial',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (input.registrationNumber.trim()) {
        businessPayload.registrationNumber = input.registrationNumber.trim().slice(0, 40);
      }
      if (input.vatNumber.trim()) {
        businessPayload.vatNumber = input.vatNumber.trim().slice(0, 20);
      }
      if (input.phone.trim()) {
        businessPayload.phone = input.phone.trim().slice(0, 30);
      }
      if (input.address.trim()) {
        businessPayload.address = input.address.trim().slice(0, 250);
      }
      if (input.city.trim()) {
        businessPayload.city = input.city.trim().slice(0, 80);
      }
      if (input.province.trim()) {
        businessPayload.province = input.province.trim().slice(0, 60);
      }

      batch.set(businessRef, businessPayload);
      batch.set(memberRef, {
        memberId: currentUser.uid,
        businessId,
        userId: currentUser.uid,
        role: 'owner',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(userRef, {
        activeBusinessId: businessId,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `businesses/${businessId}`);
      }

      const createdSnap = await getDoc(businessRef);
      const createdBusiness = createdSnap.exists()
        ? (createdSnap.data() as Business)
        : (businessPayload as unknown as Business);

      setBusinesses((prev) => [createdBusiness, ...prev]);
      setSelectedBusinessId(createdBusiness.businessId);
      setUserProfile((prev) =>
        prev ? { ...prev, activeBusinessId: createdBusiness.businessId } : prev
      );

      return createdBusiness;
    },
    []
  );

  const updateBusinessWorkspace = useCallback(
    async (businessId: string, input: BusinessFormInput) => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('Authentication required to update business settings.');
      }

      const businessRef = doc(db, 'businesses', businessId);
      const updatePayload: Record<string, unknown> = {
        name: input.name.trim().slice(0, 120),
        industry: input.industry.trim().slice(0, 80),
        registrationNumber: input.registrationNumber.trim().slice(0, 40),
        vatRegistered: Boolean(input.vatRegistered),
        vatNumber: input.vatRegistered ? input.vatNumber.trim().slice(0, 20) : '',
        email: input.email.trim().toLowerCase().slice(0, 120),
        phone: input.phone.trim().slice(0, 30),
        address: input.address.trim().slice(0, 250),
        city: input.city.trim().slice(0, 80),
        province: input.province.trim().slice(0, 60),
        updatedAt: serverTimestamp(),
      };

      try {
        await updateDoc(businessRef, updatePayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `businesses/${businessId}`);
      }

      setBusinesses((prev) =>
        prev.map((biz) =>
          biz.businessId === businessId
            ? {
                ...biz,
                name: String(updatePayload.name),
                industry: String(updatePayload.industry),
                registrationNumber: String(updatePayload.registrationNumber),
                vatRegistered: Boolean(updatePayload.vatRegistered),
                vatNumber: String(updatePayload.vatNumber),
                email: String(updatePayload.email),
                phone: String(updatePayload.phone),
                address: String(updatePayload.address),
                city: String(updatePayload.city),
                province: String(updatePayload.province),
              }
            : biz
        )
      );
    },
    []
  );

  const switchActiveBusiness = useCallback(async (businessId: string) => {
    const currentUser = auth.currentUser;
    setSelectedBusinessId(businessId);
    if (!currentUser) return;

    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        activeBusinessId: businessId,
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) => (prev ? { ...prev, activeBusinessId: businessId } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  }, []);

  const updateUserProfileInfo = useCallback(
    async (input: { fullName: string; phone: string }) => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('Authentication required to update your profile.');
      }

      const cleanName = input.fullName.trim().slice(0, 100);
      const cleanPhone = input.phone.trim().slice(0, 30);

      await updateProfile(currentUser, { displayName: cleanName });

      try {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          fullName: cleanName,
          phone: cleanPhone,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
      }

      setUserProfile((prev) =>
        prev ? { ...prev, fullName: cleanName, phone: cleanPhone } : prev
      );
    },
    []
  );

  const activeBusiness = useMemo(() => {
    if (businesses.length === 0) return null;
    if (selectedBusinessId) {
      const match = businesses.find((b) => b.businessId === selectedBusinessId);
      if (match) return match;
    }
    return businesses[0];
  }, [businesses, selectedBusinessId]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      userProfile,
      businesses,
      activeBusiness,
      authReady,
      loadingWorkspace,
      workspaceError,
      registerWithEmail,
      loginWithEmail,
      logout,
      sendPasswordReset,
      resendVerificationEmail,
      refreshAuthUser,
      createBusinessWorkspace,
      updateBusinessWorkspace,
      switchActiveBusiness,
      updateUserProfileInfo,
      reloadWorkspaces,
    }),
    [
      user,
      userProfile,
      businesses,
      activeBusiness,
      authReady,
      loadingWorkspace,
      workspaceError,
      registerWithEmail,
      loginWithEmail,
      logout,
      sendPasswordReset,
      resendVerificationEmail,
      refreshAuthUser,
      createBusinessWorkspace,
      updateBusinessWorkspace,
      switchActiveBusiness,
      updateUserProfileInfo,
      reloadWorkspaces,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
