import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  LogOut,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { resolvePostLoginRoute } from '../lib/kaalinkLogic';

type AuthMode = 'login' | 'register' | 'reset' | 'verify';

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err);
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method). You can sign in immediately with Google, or enable Email/Password in Firebase Console.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in or resetting your password.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Email or password did not match an existing account.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before finishing.';
  }
  if (code === 'auth/weak-password') {
    return 'Please choose a stronger password (at least 6 characters).';
  }
  return msg || 'Authentication failed. Please try again.';
}

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    authReady,
    dataLoading,
    user,
    profile,
    effectiveRole,
    activeMembership,
    staffAssignments,
    isPlatformAdmin,
    accountStatus,
    signInGoogle,
    signInEmail,
    registerEmail,
    resendVerification,
    refreshAuthUser,
    resetPassword,
    logout,
  } = useAuth();

  const initialMode = (searchParams.get('mode') as AuthMode) || 'login';
  const requestedNext = searchParams.get('next');
  const [mode, setMode] = useState<AuthMode>(
    ['login', 'register', 'reset', 'verify'].includes(initialMode) ? initialMode : 'login'
  );

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [universityId, setUniversityId] = useState('');
  const [course, setCourse] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || dataLoading) return;
    if (user && !user.emailVerified) {
      setMode('verify');
      return;
    }
    if (user && user.emailVerified) {
      const target = resolvePostLoginRoute({
        effectiveRole,
        membershipStatus: activeMembership?.status,
        accountStatus,
        accountType: profile?.accountType,
        hasActiveStaff: staffAssignments.some((s) => s.active),
        isPlatformAdmin,
        requestedNext,
      });
      navigate(target, { replace: true });
    }
  }, [
    authReady,
    dataLoading,
    user,
    profile,
    effectiveRole,
    activeMembership,
    staffAssignments,
    isPlatformAdmin,
    accountStatus,
    requestedNext,
    navigate,
  ]);

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim() || !password) {
      setError('Enter both email and password.');
      return;
    }
    setBusy(true);
    try {
      await signInEmail(email, password);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (displayName.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim() || password.length < 6) {
      setError('Enter a valid email and a password with at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      await registerEmail({
        displayName,
        email,
        password,
        phone,
        universityId,
        course,
        accountType: requestedNext === '/register-residence' ? 'residence_applicant' : 'student',
      });
      setNotice('Account created. A verification link has been sent to your email.');
      setMode('verify');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim()) {
      setError('Enter your registered email address.');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(email);
      setNotice('Password reset link sent. Check your inbox and spam folder.');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerification = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const verified = await refreshAuthUser();
      if (!verified) {
        setNotice('Email is not verified yet. Open the verification link in your inbox, then click Refresh.');
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B131F] text-[#101B2B] dark:text-[#F4F6F8] flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#101B2B]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 h-16">
          <Link to="/" className="inline-flex items-center gap-3 whitespace-nowrap shrink-0">
            <ArrowLeft className="h-4 w-4 text-[#5B6B7D] dark:text-[#8B9AAA]" />
            <BrandMark />
          </Link>
          <ThemeToggle variant="compact" />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6 sm:p-8">
          {mode === 'verify' && user ? (
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#35D6B0]/15 text-[#0D8A6D] dark:text-[#35D6B0]">
                <MailCheck className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-display text-2xl font-bold">Verify your email address</h1>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
                We sent a verification link to <strong className="text-[#101B2B] dark:text-[#F4F6F8]">{user.email}</strong>.
                Verified accounts are required by KaaLink security rules before accessing residence records.
              </p>

              {error && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              {notice && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3 text-xs text-[#0D8A6D] dark:text-[#35D6B0]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCheckVerification()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] py-3 text-sm font-semibold text-white dark:text-[#101B2B] hover:opacity-90 disabled:opacity-50 min-h-[44px]"
                >
                  <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
                  <span>I have verified — Continue</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      await resendVerification();
                      setNotice('Verification email resent.');
                    } catch (err) {
                      setError(mapAuthError(err));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800/60 min-h-[44px]"
                >
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA] hover:text-[#101B2B] dark:hover:text-[#F4F6F8]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out and switch account
                </button>
              </div>
            </div>
          ) : (
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">
                {mode === 'login'
                  ? 'Sign in to KaaLink'
                  : mode === 'register'
                  ? 'Create your student account'
                  : 'Reset your password'}
              </h1>
              <p className="mt-1.5 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                {mode === 'login'
                  ? 'Access your residence dashboard, FixIt requests, or management console.'
                  : mode === 'register'
                  ? 'Register with your student or personal email before joining your residence.'
                  : 'Enter your account email to receive a password reset link.'}
              </p>

              {/* Auth Mode Tabs */}
              <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-[#0B131F] p-1">
                {(
                  [
                    { id: 'login', label: 'Sign In' },
                    { id: 'register', label: 'Register' },
                    { id: 'reset', label: 'Reset' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setMode(tab.id);
                      setError(null);
                      setNotice(null);
                    }}
                    className={`rounded-lg py-2 text-xs font-semibold transition whitespace-nowrap ${
                      mode === tab.id
                        ? 'bg-white dark:bg-[#162336] text-[#101B2B] dark:text-[#F4F6F8] shadow-xs'
                        : 'text-[#5B6B7D] dark:text-[#8B9AAA] hover:text-[#101B2B] dark:hover:text-[#F4F6F8]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs leading-relaxed text-rose-700 dark:text-rose-300"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#35D6B0]/40 bg-[#35D6B0]/10 p-3 text-xs leading-relaxed text-[#0D8A6D] dark:text-[#35D6B0]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              {mode !== 'reset' && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGoogle()}
                    className="mt-5 w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#162336] px-4 py-2.5 text-sm font-semibold text-[#101B2B] dark:text-[#F4F6F8] hover:bg-slate-50 dark:hover:bg-slate-800 transition min-h-[44px]"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </button>

                  <div className="my-5 flex items-center gap-3 text-xs text-[#8B9AAA]">
                    <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                    <span>or with email</span>
                    <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  </div>
                </>
              )}

              {mode === 'login' && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                      Email Address
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@university.edu"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                    />
                  </div>
                  <div>
                    <label htmlFor="login-password" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                      Password
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] py-3 text-sm font-semibold text-white dark:text-[#101B2B] hover:opacity-90 disabled:opacity-50 min-h-[44px]"
                  >
                    {busy ? 'Signing in…' : 'Sign In'}
                  </button>
                </form>
              )}

              {mode === 'register' && (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                      Full Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Amina Wanjiku"
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                      Student or Personal Email
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@institution.edu"
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-phone" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                        Phone Number
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+254 712 345 678"
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-regno" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                        Student / Institution ID
                      </label>
                      <input
                        id="reg-regno"
                        type="text"
                        value={universityId}
                        onChange={(e) => setUniversityId(e.target.value)}
                        placeholder="Student ID number"
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reg-course" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                      Course / Faculty (optional)
                    </label>
                    <input
                      id="reg-course"
                      type="text"
                      value={course}
                      onChange={(e) => setCourse(e.target.value)}
                      placeholder="BSc. Civil Engineering"
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-pass" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                      Password (6+ characters)
                    </label>
                    <input
                      id="reg-pass"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a secure password"
                      className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] py-3 text-sm font-semibold text-white dark:text-[#101B2B] hover:opacity-90 disabled:opacity-50 min-h-[44px]"
                  >
                    {busy ? 'Creating Account…' : 'Create Student Account'}
                  </button>
                </form>
              )}

              {mode === 'reset' && (
                <form onSubmit={handleReset} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="reset-email" className="block text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
                      Registered Email
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@institution.edu"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F6F8] dark:bg-[#0B131F] px-3.5 py-2.5 text-sm outline-none focus:border-[#35D6B0]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] py-3 text-sm font-semibold text-white dark:text-[#101B2B] hover:opacity-90 disabled:opacity-50 min-h-[44px]"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>{busy ? 'Sending…' : 'Send Password Reset Email'}</span>
                  </button>
                </form>
              )}

              <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                <Link to="/register-residence" className="font-semibold text-[#0D8A6D] dark:text-[#35D6B0] hover:underline">
                  Register a Residence
                </Link>
                <Link to="/demo/student" className="font-medium hover:underline">
                  Open Demo Residence
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
