import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import StatusBanner from '../components/StatusBanner';
import { useAuth } from '../lib/authContext';
import { isFirebaseConfigured } from '../lib/firebase';
import type { UserRole } from '../lib/types';

export default function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roleParam = searchParams.get('role');
  const preferredRole: UserRole = roleParam === 'clinic' ? 'clinic' : 'dentist';

  const { firebaseUser, user, loading: authLoading, error: authError, signIn, registerRole, logout } = useAuth();

  const [selectedRole, setSelectedRole] = useState<UserRole>(preferredRole);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setSelectedRole(preferredRole);
  }, [preferredRole]);

  useEffect(() => {
    if (firebaseUser?.displayName && !displayName) {
      setDisplayName(firebaseUser.displayName);
    }
  }, [firebaseUser, displayName]);

  useEffect(() => {
    if (authLoading) return;
    if (firebaseUser && user && !user.needsRoleSelection && user.role) {
      navigate(user.role === 'clinic' ? '/browse' : '/dashboard', { replace: true });
    }
  }, [authLoading, firebaseUser, user, navigate]);

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      const synced = await signIn();
      if (synced && !synced.needsRoleSelection && synced.role) {
        navigate(synced.role === 'clinic' ? '/browse' : '/dashboard', { replace: true });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = displayName.trim();
    if (trimmedName.length < 2) {
      setErrorMsg(
        selectedRole === 'clinic'
          ? 'Please enter your clinic name.'
          : 'Please enter your full professional name.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const registered = await registerRole({
        role: selectedRole,
        name: trimmedName,
        phone: phone.trim() || undefined,
      });
      if (registered.role === 'clinic') {
        navigate('/browse', { replace: true });
      } else {
        navigate('/onboarding', { replace: true });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not complete account setup.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchAccount = async () => {
    setErrorMsg('');
    await logout();
  };

  const needsRoleSetup = Boolean(firebaseUser && user?.needsRoleSelection);
  const combinedError = errorMsg || authError;

  return (
    <div className="bg-surface text-ink flex flex-col min-h-screen">
      <AppHeader
        homeTo="/"
        backTo="/"
        backLabel="Back to home"
        maxWidthClass="max-w-lg"
        rightSlot={
          <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md bg-primary-container text-on-primary-container">
            {selectedRole === 'clinic' ? 'Clinic Portal' : 'Dentist Portal'}
          </span>
        }
      />

      <main className="flex-grow flex flex-col justify-between px-4 pt-8 pb-8 max-w-lg mx-auto w-full">
        {authLoading ? (
          <div className="py-20 text-center space-y-2 text-ink-muted">
            <span className="material-symbols-outlined animate-spin text-4xl text-primary-ink">
              progress_activity
            </span>
            <p className="text-sm">Preparing secure sign-in...</p>
          </div>
        ) : !needsRoleSetup ? (
          <section className="w-full space-y-6" id="google-signin">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono text-ink-muted">
                <Link
                  to={`/login?role=${selectedRole === 'clinic' ? 'dentist' : 'clinic'}`}
                  className="text-primary-ink hover:underline"
                >
                  Switch to {selectedRole === 'clinic' ? 'Dentist Sign In' : 'Clinic Sign In'}
                </Link>
              </div>
              <h1 className="text-headline-lg text-ink">
                {selectedRole === 'clinic' ? 'Clinic Sign In' : 'Dentist Sign In'}
              </h1>
              <p className="text-body-md text-ink-muted">
                Sign in securely with your Google account to access your DentMatch KE workspace. New accounts choose their role right after sign-in.
              </p>
            </div>

            <div className="bg-surface-card border border-outline-variant rounded-2xl p-6 space-y-5">
              <div className="grid grid-cols-2 gap-2 p-1 bg-surface-subtle rounded-xl border border-outline-variant">
                <Link
                  to="/login?role=dentist"
                  className={`min-h-[44px] rounded-lg flex items-center justify-center text-xs font-semibold transition-colors ${
                    selectedRole === 'dentist'
                      ? 'bg-surface-card text-ink border border-outline-variant'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Dentist
                </Link>
                <Link
                  to="/login?role=clinic"
                  className={`min-h-[44px] rounded-lg flex items-center justify-center text-xs font-semibold transition-colors ${
                    selectedRole === 'clinic'
                      ? 'bg-surface-card text-ink border border-outline-variant'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Dental Clinic
                </Link>
              </div>

              <StatusBanner variant="error" message={combinedError} />

              <button
                type="button"
                disabled={submitting || !isFirebaseConfigured()}
                onClick={handleGoogleSignIn}
                className="w-full bg-primary hover:bg-primary-hover text-on-primary min-h-[48px] px-6 rounded-xl font-semibold text-sm active:scale-[0.98] transition-all flex justify-center items-center gap-2.5 disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-[20px]">
                      progress_activity
                    </span>
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[20px]">login</span>
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-ink-muted text-center leading-relaxed">
                Sessions are protected with verified server-side tokens and never stored in browser local storage.
              </p>
            </div>

            <div className="p-4 bg-surface-subtle rounded-xl border border-outline-variant space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-secondary">
                <span className="material-symbols-outlined text-[16px]">verified</span>
                <span>KMPDC & Kenya Data Protection Act Compliant</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                Practitioner phone numbers stay masked until an offer is formally accepted by both sides.
              </p>
            </div>
          </section>
        ) : (
          <section className="w-full space-y-6" id="role-registration">
            <div className="space-y-2">
              <span className="font-mono text-xs font-semibold text-primary-ink uppercase tracking-wider">
                Step 2 of 2 · Complete Account
              </span>
              <h1 className="text-headline-lg text-ink">Choose Your Account Type</h1>
              <p className="text-body-md text-ink-muted">
                Signed in as <strong className="text-ink">{firebaseUser?.email}</strong>. Select your permanent role on DentMatch KE.
              </p>
            </div>

            <form
              onSubmit={handleCompleteRegistration}
              className="bg-surface-card border border-outline-variant rounded-2xl p-6 space-y-5"
            >
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedRole('dentist')}
                  className={`p-4 min-h-[84px] rounded-xl border text-left transition-all space-y-1 ${
                    selectedRole === 'dentist'
                      ? 'border-primary bg-primary-container text-on-primary-container'
                      : 'border-outline-variant bg-surface-subtle hover:bg-surface-muted text-ink'
                  }`}
                >
                  <span className="material-symbols-outlined text-xl block">medical_services</span>
                  <span className="text-xs font-bold block">Dentist</span>
                  <span className="text-[11px] opacity-80 block">Receive clinic offers</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRole('clinic')}
                  className={`p-4 min-h-[84px] rounded-xl border text-left transition-all space-y-1 ${
                    selectedRole === 'clinic'
                      ? 'border-primary bg-primary-container text-on-primary-container'
                      : 'border-outline-variant bg-surface-subtle hover:bg-surface-muted text-ink'
                  }`}
                >
                  <span className="material-symbols-outlined text-xl block">domain</span>
                  <span className="text-xs font-bold block">Dental Clinic</span>
                  <span className="text-[11px] opacity-80 block">Hire verified dentists</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="displayName" className="text-xs font-semibold text-ink block">
                  {selectedRole === 'clinic' ? 'Clinic / Practice Name' : 'Full Name (As per KMPDC)'}
                </label>
                <input
                  id="displayName"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={selectedRole === 'clinic' ? 'e.g. Smilecare Dental Westlands' : 'e.g. Dr. David Omondi'}
                  className="w-full px-4 min-h-[48px] bg-surface-subtle border border-outline rounded-xl text-sm text-ink placeholder:text-ink-subtle outline-none focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="phone" className="text-xs font-semibold text-ink block">
                  Kenyan Mobile / M-Pesa Number <span className="text-ink-subtle font-normal">(Optional)</span>
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 712 345 678"
                  className="w-full px-4 min-h-[48px] bg-surface-subtle border border-outline rounded-xl font-mono text-sm text-ink placeholder:text-ink-subtle outline-none focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
                <p className="text-[11px] text-ink-muted">
                  Used for WhatsApp coordination and M-Pesa escrow only after an offer is accepted.
                </p>
              </div>

              <StatusBanner variant="error" message={combinedError} />

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-primary hover:bg-primary-hover text-on-primary min-h-[48px] px-6 rounded-xl font-semibold text-sm active:scale-[0.98] transition-all flex justify-center items-center gap-2 disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-[20px]">
                      progress_activity
                    </span>
                    <span>Creating workspace...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {selectedRole === 'clinic' ? 'Continue to Directory' : 'Continue to Onboarding'}
                    </span>
                    <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSwitchAccount}
                className="w-full min-h-[44px] text-xs font-semibold text-ink-muted hover:text-ink hover:bg-surface-muted rounded-xl transition-colors"
              >
                Use a different Google account
              </button>
            </form>
          </section>
        )}

        <div className="mt-8 pt-4 border-t border-outline-variant flex items-center justify-between text-xs text-ink-muted">
          <span>Kenya Medical Council Compliant</span>
          <Link to="/terms" className="hover:underline text-primary-ink font-medium">
            Terms & Privacy
          </Link>
        </div>
      </main>
    </div>
  );
}
