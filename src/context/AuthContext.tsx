import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { canUserRegisterResidence, resolveEffectiveRole, sanitizeText } from '../lib/kaalinkLogic';
import type {
  AccountStatus,
  AccountType,
  EffectivePortalRole,
  MembershipRecord,
  ResidenceRegistrationRecord,
  StaffMemberRecord,
  ThemePreference,
  UserPrivateProfile,
  UserProfile,
} from '../types/kaalink';

function tsToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

interface AuthContextValue {
  authReady: boolean;
  dataLoading: boolean;
  user: User | null;
  profile: UserProfile | null;
  privateProfile: UserPrivateProfile | null;
  memberships: MembershipRecord[];
  activeMembership: MembershipRecord | null;
  staffAssignments: StaffMemberRecord[];
  activeStaff: StaffMemberRecord | null;
  myRegistrations: ResidenceRegistrationRecord[];
  isPlatformAdmin: boolean;
  accountStatus: AccountStatus;
  effectiveRole: EffectivePortalRole;
  residenceRegistrationEligibility: { allowed: boolean; reason?: string };
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (params: {
    displayName: string;
    email: string;
    password: string;
    phone?: string;
    universityId?: string;
    course?: string;
    accountType?: AccountType;
  }) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfiles: (updates: {
    displayName?: string;
    course?: string;
    yearOfStudy?: string;
    themePreference?: ThemePreference;
    phone?: string;
    universityId?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    notifyAnnouncements?: boolean;
    notifyMaintenance?: boolean;
    notifyDeliveries?: boolean;
    notifyCommunity?: boolean;
    pushEnabled?: boolean;
    fcmToken?: string;
  }) => Promise<void>;
  deleteOwnAccount: (params: { password?: string }) => Promise<void>;
  reloadUserData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authTick, setAuthTick] = useState(0);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateProfile, setPrivateProfile] = useState<UserPrivateProfile | null>(null);
  const [memberships, setMemberships] = useState<MembershipRecord[]>([]);
  const [staffAssignments, setStaffAssignments] = useState<StaffMemberRecord[]>([]);
  const [myRegistrations, setMyRegistrations] = useState<ResidenceRegistrationRecord[]>([]);
  const [isPlatformAdminDoc, setIsPlatformAdminDoc] = useState(false);
  const [isServerVerifiedAdmin, setIsServerVerifiedAdmin] = useState(false);
  const [sessionAccountStatus, setSessionAccountStatus] = useState<AccountStatus>('active');

  const ensureProfilesExist = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) return;
    const userRef = doc(db, 'users', firebaseUser.uid);
    const privRef = doc(db, 'userPrivate', firebaseUser.uid);
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const displayName = sanitizeText(
          firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'KaaLink User',
          80
        );
        let draftAccountType: AccountType | undefined;
        try {
          const raw = sessionStorage.getItem('kaalink_onboarding_draft');
          if (raw) {
            const parsed = JSON.parse(raw) as { accountType?: AccountType };
            if (parsed.accountType === 'student' || parsed.accountType === 'residence_applicant') {
              draftAccountType = parsed.accountType;
            }
          }
        } catch {
          // ignore
        }
        const inferredAccountType: AccountType | undefined =
          draftAccountType ||
          (typeof window !== 'undefined' && window.location.pathname.startsWith('/register-residence')
            ? 'residence_applicant'
            : undefined);

        await setDoc(userRef, {
          uid: firebaseUser.uid,
          displayName: displayName.length >= 2 ? displayName : 'Resident',
          membershipStatus: 'none',
          accountStatus: 'active',
          ...(inferredAccountType ? { accountType: inferredAccountType } : {}),
          themePreference: 'system',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
    }

    try {
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          uid: firebaseUser.uid,
          email: sanitizeText(firebaseUser.email || 'user@kaalink.app', 160),
          notifyAnnouncements: true,
          notifyMaintenance: true,
          notifyDeliveries: true,
          notifyCommunity: true,
          pushEnabled: false,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `userPrivate/${firebaseUser.uid}`);
    }
  }, []);

  const loadRoleAndMemberships = useCallback(async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    let adminDocActive = false;
    let adminSnapExists = false;

    try {
      const adminSnap = await getDoc(doc(db, 'platformAdmins', uid));
      adminSnapExists = adminSnap.exists();
      if (adminSnapExists) {
        const data = adminSnap.data();
        adminDocActive = data?.active !== false;
      }
      setIsPlatformAdminDoc(adminDocActive);
    } catch {
      setIsPlatformAdminDoc(false);
    }

    // Verify trusted role flags with backend /api/auth/session (no hardcoded emails in client)
    try {
      const token = await firebaseUser.getIdToken();
      const resp = await fetch('/api/auth/session', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        const sessionData = (await resp.json()) as {
          ok?: boolean;
          isPlatformAdmin?: boolean;
          isBootstrapAdmin?: boolean;
          accountStatus?: AccountStatus;
        };
        if (sessionData.accountStatus === 'deleted') {
          setSessionAccountStatus('deleted');
        } else if (sessionData.accountStatus === 'suspended') {
          setSessionAccountStatus('suspended');
        } else {
          setSessionAccountStatus('active');
        }
        setIsServerVerifiedAdmin(Boolean(sessionData.isPlatformAdmin));

        // Materialize or reactivate platformAdmins/{uid} once if server verifies bootstrap admin authority
        if (sessionData.isBootstrapAdmin && !adminDocActive) {
          try {
            const adminRef = doc(db, 'platformAdmins', uid);
            const cleanDisplay = sanitizeText(
              firebaseUser.displayName || 'Platform Administrator',
              80
            );
            if (adminSnapExists) {
              await updateDoc(adminRef, {
                email: sanitizeText(firebaseUser.email || '', 160),
                displayName: cleanDisplay.length >= 2 ? cleanDisplay : 'Platform Administrator',
                active: true,
                assignedBy: uid,
                updatedAt: serverTimestamp(),
              });
            } else {
              await setDoc(adminRef, {
                uid,
                email: sanitizeText(firebaseUser.email || '', 160),
                displayName: cleanDisplay.length >= 2 ? cleanDisplay : 'Platform Administrator',
                active: true,
                assignedBy: uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            setIsPlatformAdminDoc(true);
          } catch {
            // Rules still authorize bootstrap admin transparently
          }
        }
      }
    } catch {
      // Fallback safely to Firestore platformAdmins doc state
    }

    try {
      const staffQ = query(collection(db, 'staff'), where('uid', '==', uid), limit(20));
      const staffSnap = await getDocs(staffQ);
      setStaffAssignments(
        staffSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StaffMemberRecord, 'id'>),
          createdAt: tsToIso(d.data().createdAt),
          updatedAt: tsToIso(d.data().updatedAt),
        }))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'staff');
    }

    try {
      const memQ = query(collection(db, 'memberships'), where('uid', '==', uid), limit(15));
      const memSnap = await getDocs(memQ);
      setMemberships(
        memSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MembershipRecord, 'id'>),
          createdAt: tsToIso(d.data().createdAt),
          updatedAt: tsToIso(d.data().updatedAt),
        }))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'memberships');
    }

    try {
      const regQ = query(
        collection(db, 'residenceRegistrations'),
        where('applicantUid', '==', uid),
        limit(15)
      );
      const regSnap = await getDocs(regQ);
      setMyRegistrations(
        regSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ResidenceRegistrationRecord, 'id'>),
            createdAt: tsToIso(d.data().createdAt),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      );
    } catch {
      setMyRegistrations([]);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setPrivateProfile(null);
        setMemberships([]);
        setStaffAssignments([]);
        setMyRegistrations([]);
        setIsPlatformAdminDoc(false);
        setIsServerVerifiedAdmin(false);
        setSessionAccountStatus('active');
        setAuthReady(true);
        setDataLoading(false);
        return;
      }

      if (nextUser.emailVerified) {
        setDataLoading(true);
        try {
          await ensureProfilesExist(nextUser);
          await loadRoleAndMemberships(nextUser);
        } finally {
          setDataLoading(false);
        }
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [ensureProfilesExist, loadRoleAndMemberships]);

  // Live listeners on user profile, private profile, memberships, and staff assignments when verified
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    const unsubProfile = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      }
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'userPrivate', user.uid),
      (snap) => {
        if (snap.exists()) {
          setPrivateProfile(snap.data() as UserPrivateProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `userPrivate/${user.uid}`);
      }
    );

    const memQ = query(collection(db, 'memberships'), where('uid', '==', user.uid), limit(15));
    const unsubMem = onSnapshot(
      memQ,
      (snap) => {
        setMemberships(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MembershipRecord, 'id'>),
            createdAt: tsToIso(d.data().createdAt),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'memberships');
      }
    );

    const staffQ = query(collection(db, 'staff'), where('uid', '==', user.uid), limit(20));
    const unsubStaff = onSnapshot(
      staffQ,
      (snap) => {
        setStaffAssignments(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StaffMemberRecord, 'id'>),
            createdAt: tsToIso(d.data().createdAt),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'staff');
      }
    );

    const regQ = query(collection(db, 'residenceRegistrations'), where('applicantUid', '==', user.uid), limit(15));
    const unsubReg = onSnapshot(
      regQ,
      (snap) => {
        setMyRegistrations(
          snap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ResidenceRegistrationRecord, 'id'>),
              createdAt: tsToIso(d.data().createdAt),
              updatedAt: tsToIso(d.data().updatedAt),
            }))
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        );
      },
      () => {
        // Ignore read hiccups when offline
      }
    );

    return () => {
      unsubProfile();
      unsubPrivate();
      unsubMem();
      unsubStaff();
      unsubReg();
    };
  }, [authReady, user, authTick]);

  const accountStatus: AccountStatus = useMemo(() => {
    if (profile?.accountStatus === 'deleted' || sessionAccountStatus === 'deleted') {
      return 'deleted';
    }
    if (profile?.accountStatus === 'suspended' || sessionAccountStatus === 'suspended') {
      return 'suspended';
    }
    return 'active';
  }, [profile, sessionAccountStatus]);

  const activeMembership = useMemo(() => {
    const approved = memberships.find((m) => m.status === 'approved');
    if (approved) return approved;
    const pending = memberships.find((m) => m.status === 'pending');
    return pending || memberships[0] || null;
  }, [memberships]);

  const activeStaff = useMemo(() => {
    // Prioritize highest role among active assignments (residence_owner > residence_admin > caretaker)
    const activeOnes = staffAssignments.filter((s) => s.active);
    return (
      activeOnes.find((s) => s.role === 'residence_owner') ||
      activeOnes.find((s) => s.role === 'residence_admin') ||
      activeOnes[0] ||
      null
    );
  }, [staffAssignments]);

  const isPlatformAdmin = useMemo(() => {
    if (!user?.emailVerified || accountStatus === 'suspended' || accountStatus === 'deleted') return false;
    return isPlatformAdminDoc || isServerVerifiedAdmin;
  }, [user, accountStatus, isPlatformAdminDoc, isServerVerifiedAdmin, authTick]);

  const effectiveRole = useMemo(() => {
    return resolveEffectiveRole({
      emailVerified: user?.emailVerified,
      isPlatformAdminDoc,
      isServerVerifiedAdmin,
      accountStatus,
      staffRole: activeStaff?.role ?? null,
      staffActive: activeStaff?.active ?? false,
      membershipStatus: activeMembership?.status ?? profile?.membershipStatus ?? 'none',
    });
  }, [
    user,
    authTick,
    isPlatformAdminDoc,
    isServerVerifiedAdmin,
    accountStatus,
    activeStaff,
    activeMembership,
    profile,
  ]);

  const residenceRegistrationEligibility = useMemo(() => {
    return canUserRegisterResidence({
      emailVerified: user?.emailVerified ?? true,
      accountStatus,
      accountType: profile?.accountType,
      membershipStatus: activeMembership?.status ?? profile?.membershipStatus ?? 'none',
      hasActiveStaff: staffAssignments.some((s) => s.active),
    });
  }, [user, accountStatus, profile, activeMembership, staffAssignments]);

  const signInGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerEmail = async (params: {
    displayName: string;
    email: string;
    password: string;
    phone?: string;
    universityId?: string;
    course?: string;
    accountType?: AccountType;
  }) => {
    const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
    await updateProfile(cred.user, {
      displayName: sanitizeText(params.displayName, 80),
    });
    await sendEmailVerification(cred.user);
    try {
      sessionStorage.setItem(
        'kaalink_onboarding_draft',
        JSON.stringify({
          displayName: sanitizeText(params.displayName, 80),
          phone: params.phone ? sanitizeText(params.phone, 32) : '',
          universityId: params.universityId ? sanitizeText(params.universityId, 48) : '',
          course: params.course ? sanitizeText(params.course, 120) : '',
          accountType: params.accountType === 'residence_applicant' ? 'residence_applicant' : 'student',
        })
      );
    } catch {
      // ignore
    }
  };

  const resendVerification = async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshAuthUser = async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const refreshed = auth.currentUser;
    setUser(refreshed);
    setAuthTick((t) => t + 1);
    if (refreshed.emailVerified) {
      await ensureProfilesExist(refreshed);
      try {
        const draftRaw = sessionStorage.getItem('kaalink_onboarding_draft');
        if (draftRaw) {
          const draft = JSON.parse(draftRaw);
          if (draft.displayName || draft.course) {
            await updateDoc(doc(db, 'users', refreshed.uid), {
              ...(draft.displayName ? { displayName: sanitizeText(draft.displayName, 80) } : {}),
              ...(draft.course ? { course: sanitizeText(draft.course, 120) } : {}),
              updatedAt: serverTimestamp(),
            });
          }
          if (draft.phone || draft.universityId) {
            await updateDoc(doc(db, 'userPrivate', refreshed.uid), {
              ...(draft.phone ? { phone: sanitizeText(draft.phone, 32) } : {}),
              ...(draft.universityId ? { universityId: sanitizeText(draft.universityId, 48) } : {}),
              updatedAt: serverTimestamp(),
            });
          }
          sessionStorage.removeItem('kaalink_onboarding_draft');
        }
      } catch {
        // ignore draft hydration issues
      }
      await loadRoleAndMemberships(refreshed);
    }
    return refreshed.emailVerified;
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    await signOut(auth);
  };

  const updateUserProfiles: AuthContextValue['updateUserProfiles'] = async (updates) => {
    if (!user || !user.emailVerified) throw new Error('Verified account required.');
    const publicPayload: Record<string, unknown> = {};
    if (updates.displayName !== undefined) publicPayload.displayName = sanitizeText(updates.displayName, 80);
    if (updates.course !== undefined) publicPayload.course = sanitizeText(updates.course, 120);
    if (updates.yearOfStudy !== undefined) publicPayload.yearOfStudy = sanitizeText(updates.yearOfStudy, 32);
    if (updates.themePreference !== undefined) publicPayload.themePreference = updates.themePreference;

    if (Object.keys(publicPayload).length > 0) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...publicPayload,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    }

    const privPayload: Record<string, unknown> = {};
    if (updates.phone !== undefined) privPayload.phone = sanitizeText(updates.phone, 32);
    if (updates.universityId !== undefined) privPayload.universityId = sanitizeText(updates.universityId, 48);
    if (updates.emergencyContactName !== undefined) {
      privPayload.emergencyContactName = sanitizeText(updates.emergencyContactName, 80);
    }
    if (updates.emergencyContactPhone !== undefined) {
      privPayload.emergencyContactPhone = sanitizeText(updates.emergencyContactPhone, 32);
    }
    if (updates.notifyAnnouncements !== undefined) privPayload.notifyAnnouncements = updates.notifyAnnouncements;
    if (updates.notifyMaintenance !== undefined) privPayload.notifyMaintenance = updates.notifyMaintenance;
    if (updates.notifyDeliveries !== undefined) privPayload.notifyDeliveries = updates.notifyDeliveries;
    if (updates.notifyCommunity !== undefined) privPayload.notifyCommunity = updates.notifyCommunity;
    if (updates.pushEnabled !== undefined) privPayload.pushEnabled = updates.pushEnabled;
    if (updates.fcmToken !== undefined) privPayload.fcmToken = sanitizeText(updates.fcmToken, 512);

    if (Object.keys(privPayload).length > 0) {
      try {
        await updateDoc(doc(db, 'userPrivate', user.uid), {
          ...privPayload,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `userPrivate/${user.uid}`);
      }
    }
  };

  const deleteOwnAccount: AuthContextValue['deleteOwnAccount'] = async ({ password }) => {
    if (!user || !auth.currentUser) {
      throw new Error('You must be signed in to delete your account.');
    }
    const token = await user.getIdToken();
    const checkResp = await fetch('/api/account/deletion-check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    const checkJson = (await checkResp.json()) as {
      ok?: boolean;
      allowed?: boolean;
      blockingResidences?: Array<{ id: string; name: string }>;
      error?: string;
    };
    if (!checkResp.ok || !checkJson.allowed) {
      throw new Error(
        checkJson.error ||
          'Your account owns an active residence. Transfer residence ownership or permanently close the property first.'
      );
    }

    const usesPassword = auth.currentUser.providerData.some((p) => p.providerId === 'password');
    if (usesPassword && auth.currentUser.email) {
      if (!password || password.length < 1) {
        throw new Error('Enter your current password to confirm account deletion.');
      }
      const cred = EmailAuthProvider.credential(auth.currentUser.email, password);
      await reauthenticateWithCredential(auth.currentUser, cred);
    } else {
      await reauthenticateWithPopup(auth.currentUser, googleProvider);
    }

    const uid = auth.currentUser.uid;
    let anonymisedCount = 0;

    try {
      const [anonSnap, namedPostsSnap, namedCommentsSnap, notifSnap, reactSnap] = await Promise.all([
        getDocs(query(collection(db, 'communityAuthorRecords'), where('authorUid', '==', uid), limit(100))),
        getDocs(query(collection(db, 'communityPosts'), where('authorUid', '==', uid), limit(100))),
        getDocs(query(collection(db, 'comments'), where('authorUid', '==', uid), limit(100))),
        getDocs(query(collection(db, 'notifications'), where('uid', '==', uid), limit(100))),
        getDocs(query(collection(db, 'reactions'), where('uid', '==', uid), limit(100))),
      ]);

      const batch = writeBatch(db);
      let ops = 0;

      for (const d of anonSnap.docs) {
        const data = d.data() as { targetType?: 'post' | 'comment'; targetId?: string };
        if (data.targetId && data.targetType === 'post') {
          batch.update(doc(db, 'communityPosts', data.targetId), {
            authorUid: 'deleted',
            authorName: 'Deleted Member',
            authorType: 'deleted',
            isAnonymous: false,
            authorRoom: deleteField(),
            updatedAt: serverTimestamp(),
          });
          ops += 1;
          anonymisedCount += 1;
        } else if (data.targetId && data.targetType === 'comment') {
          batch.update(doc(db, 'comments', data.targetId), {
            authorUid: 'deleted',
            authorName: 'Deleted Member',
            authorType: 'deleted',
            isAnonymous: false,
            updatedAt: serverTimestamp(),
          });
          ops += 1;
          anonymisedCount += 1;
        }
        batch.delete(d.ref);
        ops += 1;
        if (ops >= 400) break;
      }

      for (const d of namedPostsSnap.docs) {
        if (ops >= 420) break;
        batch.update(d.ref, {
          authorUid: 'deleted',
          authorName: 'Deleted Member',
          authorType: 'deleted',
          isAnonymous: false,
          authorRoom: deleteField(),
          updatedAt: serverTimestamp(),
        });
        ops += 1;
        anonymisedCount += 1;
      }

      for (const d of namedCommentsSnap.docs) {
        if (ops >= 435) break;
        batch.update(d.ref, {
          authorUid: 'deleted',
          authorName: 'Deleted Member',
          authorType: 'deleted',
          isAnonymous: false,
          updatedAt: serverTimestamp(),
        });
        ops += 1;
        anonymisedCount += 1;
      }

      for (const d of notifSnap.docs) {
        if (ops >= 445) break;
        batch.delete(d.ref);
        ops += 1;
      }

      for (const d of reactSnap.docs) {
        if (ops >= 455) break;
        batch.delete(d.ref);
        ops += 1;
      }

      for (const m of memberships) {
        if (ops >= 465) break;
        const mRef = doc(db, 'memberships', m.id);
        if (m.status === 'pending') {
          batch.delete(mRef);
        } else {
          batch.update(mRef, {
            status: 'suspended',
            studentName: 'Deleted Account',
            note: 'Account deleted by user',
            updatedAt: serverTimestamp(),
          });
        }
        ops += 1;
      }

      // Delete private PII doc & tombstone user profile
      batch.delete(doc(db, 'userPrivate', uid));
      batch.update(doc(db, 'users', uid), {
        accountStatus: 'deleted',
        displayName: 'Deleted Account',
        membershipStatus: 'none',
        activeResidenceId: '',
        activeResidenceName: '',
        activeRoomNumber: '',
        course: '',
        yearOfStudy: '',
        deletedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const delReqId = `del_${uid}_${Date.now()}`;
      batch.set(doc(db, 'accountDeletionRequests', delReqId), {
        id: delReqId,
        uid,
        userRoleAtDeletion: effectiveRole,
        status: 'completed',
        anonymisedItemsCount: anonymisedCount,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(collection(db, 'auditLogs')), {
        residenceId: activeMembership?.residenceId || 'platform',
        actorUid: uid,
        actorName: 'Deleted Account',
        action: 'USER_ACCOUNT_DELETED',
        targetCollection: 'accountDeletionRequests',
        targetId: delReqId,
        summary: sanitizeText(
          `User self-deleted account (${effectiveRole}); ${anonymisedCount} community items anonymised.`,
          300
        ),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (err) {
      // Fall back to direct private cleanup if batch hit optional edge docs
      try {
        await deleteDoc(doc(db, 'userPrivate', uid));
      } catch {
        // ignore if already removed
      }
      handleFirestoreError(err, OperationType.WRITE, `accountDeletion/${uid}`);
    }

    await deleteUser(auth.currentUser);
  };

  const reloadUserData = async () => {
    if (!user?.emailVerified) return;
    await loadRoleAndMemberships(user);
  };

  const value: AuthContextValue = {
    authReady,
    dataLoading,
    user,
    profile,
    privateProfile,
    memberships,
    activeMembership,
    staffAssignments,
    activeStaff,
    myRegistrations,
    isPlatformAdmin,
    accountStatus,
    effectiveRole,
    residenceRegistrationEligibility,
    signInGoogle,
    signInEmail,
    registerEmail,
    resendVerification,
    refreshAuthUser,
    resetPassword,
    logout,
    updateUserProfiles,
    deleteOwnAccount,
    reloadUserData,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
