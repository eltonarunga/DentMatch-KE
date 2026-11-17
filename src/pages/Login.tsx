import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { ApiService, type UserRole } from '../lib/api';

export default function Login() {
  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState('712 345 678');
  const [otpDigits, setOtpDigits] = useState(['7', '7', '8', '8']);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [resendTimer, setResendTimer] = useState(30);

  const inputRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roleParam = searchParams.get('role');
  const role: UserRole = roleParam === 'clinic' ? 'clinic' : 'dentist';

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (step === 2 && resendTimer > 0) {
      interval = setInterval(() => setResendTimer((t) => Math.max(0, t - 1)), 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [step, resendTimer]);

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!phone.trim()) {
      setErrorMsg('Please enter a valid Kenyan phone number (e.g., 712 345 678).');
      return;
    }

    setLoading(true);
    try {
      const res = await ApiService.sendPhoneOtp(phone, role);
      if (res.success) {
        setSuccessMsg(res.message || `Verification code sent to +254 ${phone}`);
        if (res.debugCode && res.debugCode.length === 4) {
          setOtpDigits(res.debugCode.split(''));
        }
        setStep(2);
        setResendTimer(30);
      } else {
        setErrorMsg(res.error || 'Failed to dispatch verification code. Try again.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send verification code. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (index: number, val: string) => {
    const cleaned = val.replace(/\D/g, '');
    const char = cleaned.slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = char;
    setOtpDigits(newDigits);

    if (char && index < 3) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = otpDigits.join('');
    if (code.length < 4) {
      setErrorMsg('Please enter the full 4-digit verification code.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await ApiService.verifyPhoneOtp(phone, code, role);
      if (res.success && res.token && res.user) {
        if (role === 'clinic') {
          navigate('/browse');
        } else if (res.isNewUser) {
          navigate('/onboarding');
        } else {
          navigate('/dashboard');
        }
      } else {
        setErrorMsg(res.error || 'Invalid verification code.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-surface text-ink font-body-md flex flex-col min-h-screen">
      <AppHeader
        homeTo="/"
        backTo="/"
        backLabel="Back to home"
        maxWidthClass="max-w-lg"
        rightSlot={
          <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-md bg-primary-container text-on-primary-container">
            {role === 'clinic' ? 'Clinic Portal' : 'Dentist Portal'}
          </span>
        }
      />

      <main className="flex-grow flex flex-col justify-between px-4 pt-8 pb-8 max-w-lg mx-auto w-full">
        {step === 1 ? (
          <section className="w-full space-y-6" id="phone-entry">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono text-ink-muted">
                <Link
                  to={`/login?role=${role === 'clinic' ? 'dentist' : 'clinic'}`}
                  className="text-primary-ink hover:underline"
                >
                  Switch to {role === 'clinic' ? 'Dentist Sign In' : 'Clinic Sign In'}
                </Link>
              </div>
              <h1 className="text-headline-lg text-ink">
                {role === 'clinic' ? 'Clinic Sign In' : 'Dentist Sign In'}
              </h1>
              <p className="text-body-md text-ink-muted">
                Enter your Kenyan mobile number to receive a one-time SMS & WhatsApp code.
              </p>
            </div>

            <form onSubmit={handleSendOtp} className="space-y-5">
              <div className="space-y-2">
                <label className="text-label-md text-ink block" htmlFor="phone">
                  M-Pesa / Kenyan Mobile Number
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
                    <span className="font-mono text-sm text-primary-ink font-semibold">+254</span>
                  </div>
                  <input
                    className="block w-full pl-16 pr-4 min-h-[48px] bg-surface-subtle border border-outline rounded-xl font-mono tabular-nums text-sm text-ink placeholder:text-ink-subtle focus:bg-surface-card focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                    id="phone"
                    name="phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="700 000 000"
                    type="tel"
                    required
                  />
                </div>
                <p className="text-xs text-ink-muted">
                  Safaricom, Airtel & Telkom supported ·{' '}
                  <span className="font-mono">
                    {role === 'clinic' ? 'Demo clinic: 700 000 000' : 'Demo dentist: 712 345 678'}
                  </span>
                </p>
              </div>

              {errorMsg && (
                <div
                  className="p-3.5 rounded-xl bg-error-container border border-error-border text-on-error-container text-xs font-medium flex items-center gap-2"
                  role="alert"
                >
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary hover:bg-primary-hover text-on-primary min-h-[48px] px-6 rounded-xl font-semibold text-sm active:scale-[0.98] transition-all flex justify-center items-center gap-2 disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
                    <span>Sending code...</span>
                  </>
                ) : (
                  <>
                    <span>Send Verification Code</span>
                    <span className="material-symbols-outlined text-[20px]">chevron_right</span>
                  </>
                )}
              </button>
            </form>

            <div className="p-4 bg-surface-subtle rounded-xl border border-outline-variant space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-secondary">
                <span className="material-symbols-outlined text-[16px]">verified</span>
                <span>KMPDC & Safaricom Verified Infrastructure</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                DentMatch KE authenticates registered practitioners against the Kenya Medical Practitioners and Dentists Council register.
              </p>
            </div>
          </section>
        ) : (
          <section className="w-full space-y-6" id="otp-entry">
            <div className="space-y-2 text-center">
              <div className="w-12 h-12 bg-primary-container text-on-primary-container rounded-xl flex items-center justify-center mx-auto mb-2">
                <span className="material-symbols-outlined text-2xl">sms</span>
              </div>
              <h2 className="text-headline-md text-ink">Verify Identity</h2>
              <p className="text-body-md text-ink-muted">
                Enter the 4-digit code sent to <span className="font-mono font-semibold text-ink">+254 {phone}</span>
              </p>
            </div>

            {successMsg && (
              <div className="p-3 rounded-xl bg-secondary-container border border-secondary-border text-on-secondary-container text-xs text-center font-medium">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-6">
              <div className="flex justify-center gap-3">
                {otpDigits.map((digit, i) => (
                  <input
                    key={i}
                    ref={inputRefs[i]}
                    aria-label={`OTP digit ${i + 1}`}
                    value={digit}
                    onChange={(e) => handleDigitChange(i, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(i, e)}
                    className="w-14 h-16 text-center font-mono tabular-nums text-2xl font-bold bg-surface-subtle border border-outline rounded-xl text-ink focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                    maxLength={1}
                    type="tel"
                    inputMode="numeric"
                  />
                ))}
              </div>

              {errorMsg && (
                <div
                  className="p-3.5 rounded-xl bg-error-container border border-error-border text-on-error-container text-xs font-medium flex items-center gap-2"
                  role="alert"
                >
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary hover:bg-primary-hover text-on-primary min-h-[48px] rounded-xl font-semibold text-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <span>Verify and Continue</span>
                    <span className="material-symbols-outlined text-[20px]">lock_open</span>
                  </>
                )}
              </button>

              <div className="flex flex-col items-center gap-2 pt-2 text-sm">
                <button
                  type="button"
                  disabled={resendTimer > 0}
                  onClick={() => handleSendOtp()}
                  className={`font-semibold text-xs min-h-[44px] px-4 ${
                    resendTimer > 0 ? 'text-ink-subtle cursor-not-allowed font-mono tabular-nums' : 'text-primary-ink hover:underline'
                  }`}
                >
                  {resendTimer > 0 ? `Resend code in ${resendTimer}s` : 'Resend Code via SMS & WhatsApp'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setStep(1);
                  }}
                  className="text-ink-muted hover:text-ink text-xs font-semibold flex items-center gap-1.5 hover:underline min-h-[44px] px-4"
                >
                  <span className="material-symbols-outlined text-[16px]">edit</span>
                  <span>Change Mobile Number</span>
                </button>
              </div>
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
