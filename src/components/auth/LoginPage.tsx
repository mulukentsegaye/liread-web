import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  User,
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useNoticeStore } from '../../stores/noticeStore';
import { useFeedStore } from '../../stores/feedStore';
import { describeAuthError } from '../../lib/authErrors';
import { emailValidationService, EmailTypoSuggestion } from '../../services/emailValidationService';
import { GoogleIcon } from './GoogleIcon';
import authSanctuaryBg from '../../assets/images/auth-sanctuary-bg.jpg';

interface LoginPageProps {
  onSuccess: () => void;
  onGoBack: () => void;
  onGuest?: () => void;
}

type AuthViewMode = 'signin' | 'signup' | 'forgot';

const CREAM_INPUT_WRAPPER =
  'bg-white rounded-[11px] px-3.5 h-[46px] flex items-center gap-2.5 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.04)] border border-[#EFE4D8] focus-within:border-[#D6C8B8] transition-colors';

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess, onGoBack, onGuest }) => {
  const {
    signIn,
    signInWithGoogle,
    signUp,
    signInAsGuest,
    pendingConfirmationEmail,
    clearPendingConfirmation,
    resendConfirmationEmail,
    resetPasswordForEmail,
  } = useAuthStore();
  const { openInfoModal, showToast } = useNoticeStore();

  const [mode, setMode] = useState<AuthViewMode>('signin');

  // Form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Status feedback
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [typoSuggestion, setTypoSuggestion] = useState<EmailTypoSuggestion | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Password recovery state
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [isSubmittingReset, setIsSubmittingReset] = useState(false);

  const switchMode = (nextMode: AuthViewMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setSuccessMsg(null);
    setTypoSuggestion(null);
    if (nextMode !== 'forgot') {
      setResetSent(false);
    } else {
      setResetEmail(email);
      setResetSent(false);
    }
    if (nextMode !== 'signup') {
      clearPendingConfirmation();
    }
  };

  const handleResendConfirmation = async (targetEmail: string) => {
    if (!targetEmail.trim()) {
      setErrorMsg('Please enter your email address so we can send the confirmation link.');
      return;
    }
    setIsResending(true);
    setErrorMsg(null);
    try {
      await resendConfirmationEmail(targetEmail.trim());
      setSuccessMsg(
        `Confirmation email sent to ${targetEmail}! Please check your inbox and spam folder.`
      );
      showToast({
        type: 'success',
        title: 'Confirmation Email Sent',
        message: `A fresh activation link was sent to ${targetEmail}.`,
      });
    } catch (err: any) {
      const msg = describeAuthError(err);
      setErrorMsg(msg);
      showToast({
        type: 'error',
        title: 'Unable to Send Email',
        message: msg,
      });
    } finally {
      setIsResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!email || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    if (mode === 'signup' && (!fullName.trim() || !username.trim())) {
      setErrorMsg('Please provide your full name and a unique username.');
      return;
    }

    setLoading(true);

    try {
      if (mode === 'signup') {
        const typo = emailValidationService.detectTypo(email);
        if (typo.hasTypo && typo.suggestedEmail) {
          setTypoSuggestion(typo);
          setErrorMsg(
            `Did you mean "${typo.suggestedEmail}"? Please verify your email before submitting.`
          );
          setLoading(false);
          return;
        }

        await signUp(email, password, username, fullName);
        if (useAuthStore.getState().pendingConfirmationEmail) {
          setSuccessMsg(null);
          showToast({
            type: 'info',
            title: 'Confirmation Link Dispatched',
            message: `Check your inbox at ${email} to activate your reader account.`,
            duration: 8000,
          });
          return;
        }
        useFeedStore.getState().setFeedTab('for_you');
        setSuccessMsg('Account created successfully! Welcome to Liread.');
        showToast({
          type: 'success',
          title: 'Welcome to Liread',
          message: 'Your account was created successfully!',
        });
        setTimeout(() => onSuccess(), 800);
      } else {
        await signIn(email, password);
        useFeedStore.getState().setFeedTab('for_you');
        setSuccessMsg('Signed in! Opening your personal library...');
        showToast({
          type: 'success',
          title: 'Welcome Back',
          message: 'Opening your personal library...',
        });
        setTimeout(() => onSuccess(), 600);
      }
    } catch (err: any) {
      const msg = describeAuthError(err);
      setErrorMsg(msg);
      showToast({
        type: 'error',
        title: 'Authentication Notice',
        message: msg,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      const msg = describeAuthError(err);
      setErrorMsg(msg);
      showToast({
        type: 'error',
        title: 'Google Sign-In Notice',
        message: msg,
      });
      setGoogleLoading(false);
    }
  };

  const handleGuest = () => {
    signInAsGuest();
    useFeedStore.getState().setFeedTab('for_you');
    if (onGuest) onGuest();
    else onSuccess();
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!resetEmail.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    setIsSubmittingReset(true);
    try {
      await resetPasswordForEmail(resetEmail.trim());
      setResetSent(true);
      showToast({
        type: 'success',
        title: 'Reset Link Sent',
        message: `Password reset instructions sent to ${resetEmail.trim()}.`,
      });
    } catch (err: any) {
      const msg = describeAuthError(err);
      setErrorMsg(msg);
      showToast({
        type: 'error',
        title: 'Unable to Send Link',
        message: msg,
      });
    } finally {
      setIsSubmittingReset(false);
    }
  };

  const heroSubtitle =
    mode === 'signup'
      ? 'Sign up and begin growing wisdom daily.'
      : mode === 'forgot'
      ? 'Recover your account and return to your shelf.'
      : 'Log in and continue your reading journey.';

  const cardHeading =
    mode === 'signup'
      ? 'Create your account'
      : mode === 'forgot'
      ? 'Reset your password'
      : 'Log in to your account';

  return (
    <div
      data-theme="light"
      className="relative min-h-screen w-full overflow-x-clip flex items-center justify-center bg-[#6D5D4E] text-[#1C1917]"
    >
      {/* Full-Bleed Descriptive Studio Background Photo */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none" aria-hidden="true">
        <img
          src={authSanctuaryBg}
          alt=""
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#241B14]/45 via-[#241B14]/15 to-[#241B14]/10" />
      </div>

      {/* Top-Left Brand Wordmark & Return Control */}
      <header className="absolute top-0 left-0 right-0 z-20 px-6 sm:px-10 lg:px-14 pt-6 sm:pt-8 flex items-center justify-between">
        <button
          type="button"
          onClick={onGoBack}
          className="group inline-flex items-center gap-2.5 text-white hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none"
          title="Return to Liread Home"
        >
          <span className="w-7 h-7 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center group-hover:-translate-x-0.5 transition-transform">
            <ArrowLeft className="w-3.5 h-3.5 text-white" />
          </span>
          <span className="font-display text-2xl font-bold tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.3)]">
            Liread
          </span>
        </button>
      </header>

      {/* Main Split Container */}
      <main className="relative z-10 w-full max-w-[1220px] mx-auto px-5 sm:px-10 lg:px-14 pt-24 pb-10 sm:py-14 flex flex-col lg:flex-row items-center justify-between gap-10">
        {/* Left Editorial Hero Typography (Positioned Over Clean Plaster Wall Above Book & Mug) */}
        <div className="hidden lg:flex flex-col justify-center max-w-[560px] lg:-mt-28 xl:-mt-32 select-none">
          <h1 className="font-sans font-extrabold text-[48px] xl:text-[56px] leading-[1.06] tracking-[-0.03em] text-white drop-shadow-[0_3px_22px_rgba(0,0,0,0.28)]">
            Every deep habit
            <br />
            starts small
          </h1>
          <p className="mt-4 text-[15px] text-white/95 font-normal tracking-[0.005em] drop-shadow-[0_1px_12px_rgba(0,0,0,0.32)]">
            {heroSubtitle}
          </p>
        </div>

        {/* Mobile Concise Heading Above Floating Card */}
        <div className="w-full max-w-[420px] text-center lg:hidden">
          <h1 className="font-sans font-extrabold text-3xl sm:text-4xl leading-[1.08] tracking-[-0.025em] text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.35)]">
            Every deep habit
            <br />
            starts small
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-white/90 drop-shadow-[0_1px_8px_rgba(0,0,0,0.35)]">
            {heroSubtitle}
          </p>
        </div>

        {/* Right Floating Warm Cream Authentication Card */}
        <section
          aria-label="Authentication Form"
          className="w-full max-w-[420px] sm:max-w-[438px] lg:ml-auto bg-[#FDF6EE] rounded-[26px] shadow-[0_30px_70px_-16px_rgba(20,14,10,0.46)] px-7 py-8 sm:px-10 sm:py-10 border border-white/60"
        >
          <h2 className="text-[22px] sm:text-[24px] font-semibold text-[#1C1917] tracking-[-0.015em] text-center mb-6 sm:mb-7">
            {cardHeading}
          </h2>

          {/* Alert Notifications */}
          {errorMsg && (
            <div className="mb-4 p-3 rounded-[12px] bg-rose-500/10 border border-rose-500/25 text-rose-700 text-xs flex flex-col gap-2 animate-in fade-in duration-200">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed flex-1">{errorMsg}</span>
              </div>

              {mode === 'signup' && (errorMsg.includes('Sign In') || errorMsg.includes('already')) && (
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="self-start ml-6 px-3 py-1 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 font-semibold text-[11px] transition-colors cursor-pointer"
                >
                  Switch to Log in
                </button>
              )}

              {(errorMsg.toLowerCase().includes('not confirmed') ||
                errorMsg.toLowerCase().includes('confirmation')) && (
                <div className="ml-6 pt-2 border-t border-rose-500/20">
                  <button
                    type="button"
                    disabled={isResending || !email}
                    onClick={() => handleResendConfirmation(email)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] bg-[#2D6A4F] text-white font-semibold text-xs hover:bg-[#22533D] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isResending ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending link...</span>
                      </>
                    ) : (
                      <>
                        <Mail className="w-3.5 h-3.5" />
                        <span>Resend confirmation email</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-[12px] bg-emerald-500/10 border border-emerald-600/25 text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in duration-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#2D6A4F]" />
              <span className="leading-relaxed flex-1 font-medium">{successMsg}</span>
            </div>
          )}

          {/* Awaiting Email Confirmation Notice */}
          {pendingConfirmationEmail && (
            <div className="mb-5 p-4 rounded-[14px] bg-[#EBF2ED] border border-[#2D6A4F]/25 text-xs space-y-3 animate-in fade-in duration-200">
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 shrink-0 mt-0.5 text-[#2D6A4F]" />
                <div className="flex-1 space-y-1">
                  <p className="font-semibold text-[#1C1917]">Confirm your email address</p>
                  <p className="leading-relaxed text-[#44403C]">
                    We sent an activation link to{' '}
                    <strong className="text-[#1C1917]">{pendingConfirmationEmail}</strong>. Open
                    it, then log in below.
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const pending = pendingConfirmationEmail;
                    clearPendingConfirmation();
                    setMode('signin');
                    setEmail(pending);
                    setErrorMsg(null);
                  }}
                  className="flex-1 py-2 px-3 rounded-[9px] bg-white border border-[#DFD4C8] text-[#1C1917] text-[11.5px] font-semibold hover:bg-[#FAF7F3] transition-colors cursor-pointer"
                >
                  I confirmed — Log in
                </button>
                <button
                  type="button"
                  disabled={isResending}
                  onClick={() => handleResendConfirmation(pendingConfirmationEmail)}
                  className="flex-1 py-2 px-3 rounded-[9px] bg-[#2D6A4F] hover:bg-[#22533D] text-white text-[11.5px] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isResending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>Resend link</span>
                </button>
              </div>
            </div>
          )}

          {/* VIEW A: FORGOT PASSWORD */}
          {mode === 'forgot' ? (
            <div className="space-y-4">
              {resetSent ? (
                <div className="space-y-4 py-2 text-center animate-in fade-in duration-200">
                  <div className="w-12 h-12 rounded-full bg-[#EBF2ED] text-[#2D6A4F] mx-auto flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#1C1917]">Recovery link sent</p>
                    <p className="text-xs text-[#574E45] leading-relaxed">
                      Check your inbox at <strong className="text-[#1C1917]">{resetEmail}</strong>{' '}
                      to choose a new password.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="w-full h-[46px] rounded-[11px] bg-[#2D6A4F] hover:bg-[#22533D] text-white text-[13.5px] font-semibold transition-colors cursor-pointer"
                  >
                    Back to Log in
                  </button>
                </div>
              ) : (
                <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                  <p className="text-xs text-[#574E45] text-center leading-relaxed">
                    Enter your registered email address and we&apos;ll send you recovery
                    instructions.
                  </p>

                  <div>
                    <label
                      htmlFor="reset-email"
                      className="block text-[11.5px] font-medium text-[#574E45] mb-1.5"
                    >
                      Email address
                    </label>
                    <div className={CREAM_INPUT_WRAPPER}>
                      <Mail className="w-4 h-4 text-[#574E45] shrink-0" strokeWidth={1.75} />
                      <input
                        id="reset-email"
                        type="email"
                        value={resetEmail}
                        onChange={(e) => {
                          setResetEmail(e.target.value);
                          setErrorMsg(null);
                        }}
                        placeholder="Enter your email"
                        required
                        autoFocus
                        className="flex-1 min-w-0 bg-transparent text-[13.5px] text-[#1C1917] placeholder:text-[#9CA3AF] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmittingReset || !resetEmail.trim()}
                    className="w-full h-[46px] rounded-[11px] bg-[#2D6A4F] hover:bg-[#22533D] text-white text-[13.5px] font-semibold shadow-[0_8px_22px_-6px_rgba(45,106,79,0.45)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingReset ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending link...</span>
                      </>
                    ) : (
                      <span>Send reset link</span>
                    )}
                  </button>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="text-[12px] font-medium text-[#2D6A4F] hover:underline cursor-pointer"
                    >
                      Back to Log in
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            /* VIEW B: SIGN IN OR SIGN UP FORM */
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="block text-[11.5px] font-medium text-[#574E45] mb-1.5"
                    >
                      Full name
                    </label>
                    <div className={CREAM_INPUT_WRAPPER}>
                      <User className="w-4 h-4 text-[#574E45] shrink-0" strokeWidth={1.75} />
                      <input
                        id="auth-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Jane Doe"
                        required
                        className="flex-1 min-w-0 bg-transparent text-[13px] text-[#1C1917] placeholder:text-[#9CA3AF] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-username"
                      className="block text-[11.5px] font-medium text-[#574E45] mb-1.5"
                    >
                      Username
                    </label>
                    <div className={CREAM_INPUT_WRAPPER}>
                      <span className="text-xs font-mono text-[#78716C] shrink-0">@</span>
                      <input
                        id="auth-username"
                        type="text"
                        value={username}
                        onChange={(e) => {
                          setUsername(e.target.value);
                          setErrorMsg(null);
                        }}
                        placeholder="janedoe"
                        required
                        className="flex-1 min-w-0 bg-transparent text-[13px] text-[#1C1917] placeholder:text-[#9CA3AF] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Email Input */}
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-[11.5px] font-medium text-[#574E45] mb-1.5"
                >
                  Email address
                </label>
                <div className={CREAM_INPUT_WRAPPER}>
                  <Mail className="w-4 h-4 text-[#574E45] shrink-0" strokeWidth={1.75} />
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      const nextEmail = e.target.value;
                      setEmail(nextEmail);
                      setErrorMsg(null);
                      if (
                        pendingConfirmationEmail &&
                        nextEmail.trim().toLowerCase() !==
                          pendingConfirmationEmail.trim().toLowerCase()
                      ) {
                        clearPendingConfirmation();
                      }
                      if (mode === 'signup') {
                        const typo = emailValidationService.detectTypo(nextEmail);
                        setTypoSuggestion(typo.hasTypo ? typo : null);
                      } else {
                        setTypoSuggestion(null);
                      }
                    }}
                    placeholder="Enter your email"
                    required
                    className="flex-1 min-w-0 bg-transparent text-[13.5px] text-[#1C1917] placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                </div>

                {mode === 'signup' && typoSuggestion?.hasTypo && typoSuggestion.suggestedEmail && (
                  <div className="mt-2 p-2.5 rounded-[10px] bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2 text-xs text-amber-900">
                    <span className="truncate">
                      Did you mean <strong>{typoSuggestion.suggestedEmail}</strong>?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(typoSuggestion.suggestedEmail!);
                        setTypoSuggestion(null);
                        setErrorMsg(null);
                      }}
                      className="px-2.5 py-1 rounded-[7px] bg-amber-600 hover:bg-amber-700 text-white font-medium text-[11px] whitespace-nowrap cursor-pointer transition-colors"
                    >
                      Use this
                    </button>
                  </div>
                )}
              </div>

              {/* Password Input */}
              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-[11.5px] font-medium text-[#574E45] mb-1.5"
                >
                  Password
                </label>
                <div className={CREAM_INPUT_WRAPPER}>
                  <Lock className="w-4 h-4 text-[#574E45] shrink-0" strokeWidth={1.75} />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="flex-1 min-w-0 bg-transparent text-[13.5px] text-[#1C1917] placeholder:text-[#9CA3AF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="text-[#574E45] hover:text-[#1C1917] transition-colors cursor-pointer shrink-0"
                  >
                    {showPassword ? (
                      <Eye className="w-4 h-4" strokeWidth={1.75} />
                    ) : (
                      <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                    )}
                  </button>
                </div>

                {mode === 'signin' && (
                  <div className="flex justify-end mt-2">
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-[11px] font-medium text-[#292524] hover:text-[#2D6A4F] transition-colors cursor-pointer"
                    >
                      Forgot your password?
                    </button>
                  </div>
                )}
              </div>

              {/* Primary Botanical Green Action Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full h-[46px] mt-1 rounded-[11px] bg-[#2D6A4F] hover:bg-[#22533D] text-white text-[13.5px] font-semibold shadow-[0_8px_22px_-6px_rgba(45,106,79,0.48)] active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span>{mode === 'signin' ? 'Log in' : 'Create account'}</span>
                )}
              </button>

              {/* Hairline Divider */}
              <div className="flex items-center gap-3 py-1">
                <div className="flex-1 h-px bg-[#E6D9CC]" />
                <span className="text-[11.5px] text-[#8D8277]">or</span>
                <div className="flex-1 h-px bg-[#E6D9CC]" />
              </div>

              {/* Google OAuth Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading || googleLoading}
                className="w-full h-[46px] rounded-[11px] bg-white hover:bg-[#FAF6F1] text-[#1C1917] text-[13px] font-medium shadow-[0_2px_12px_-4px_rgba(0,0,0,0.06)] border border-[#EFE4D8] active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#574E45]" />
                ) : (
                  <GoogleIcon className="w-4 h-4 shrink-0" />
                )}
                <span>Continue with Google</span>
              </button>

              {/* Pure White Secondary Elevated Button */}
              <button
                type="button"
                onClick={handleGuest}
                className="w-full h-[46px] rounded-[11px] bg-white hover:bg-[#FAF6F1] text-[#1C1917] text-[13px] font-medium shadow-[0_2px_12px_-4px_rgba(0,0,0,0.06)] border border-[#EFE4D8] active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-[#2D6A4F]" strokeWidth={2} />
                <span>Continue as Guest</span>
              </button>

              {/* Mode Toggle Prompt */}
              <p className="pt-2 text-center text-[11.5px] text-[#44403C]">
                {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
                <button
                  type="button"
                  onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
                  className="text-[#2D6A4F] font-semibold hover:underline cursor-pointer"
                >
                  {mode === 'signin' ? 'Sign up' : 'Log in'}
                </button>
              </p>

              {/* Subtle Legal Footer */}
              <p className="pt-1 text-center text-[10.5px] text-[#8D8277] leading-relaxed">
                By continuing, you agree to Liread&apos;s{' '}
                <a
                  href="#terms"
                  onClick={(e) => {
                    e.preventDefault();
                    openInfoModal('terms');
                  }}
                  className="underline hover:text-[#2D6A4F] transition-colors"
                >
                  Terms
                </a>{' '}
                &amp;{' '}
                <a
                  href="#privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    openInfoModal('privacy');
                  }}
                  className="underline hover:text-[#2D6A4F] transition-colors"
                >
                  Privacy Policy
                </a>
                .
              </p>
            </form>
          )}
        </section>
      </main>
    </div>
  );
};
