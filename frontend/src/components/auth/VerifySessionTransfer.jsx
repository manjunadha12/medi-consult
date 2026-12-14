import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import api from '../../utils/api';
import useStore from '../../store/useStore';
import { toast } from 'react-hot-toast';
import {
  ShieldAlert, ShieldCheck, Smartphone, Monitor, ArrowRight,
  RefreshCw, CheckCircle2, AlertTriangle, Loader2, Lock, ArrowLeft
} from 'lucide-react';

const VerifySessionTransfer = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setUser } = useStore();

  const token = searchParams.get('token');

  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [transferData, setTransferData] = useState(null);

  // 6-digit OTP state
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef([]);

  // Cooldown timer for Resend OTP (60s)
  const [cooldown, setCooldown] = useState(60);

  // Cooldown countdown effect
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Validate verification token on load
  useEffect(() => {
    if (!token) {
      setError('Verification token is missing. Please initiate device switch from the login screen.');
      setLoading(false);
      return;
    }

    const checkToken = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get(`/auth/session-transfer/verify-token?token=${encodeURIComponent(token)}`);
        if (data.success) {
          setTransferData(data);
        } else {
          setError(data.message || 'Verification link is invalid or has expired.');
        }
      } catch (err) {
        console.error('[TOKEN_VERIFY_ERROR]', err);
        setError(err.response?.data?.message || 'Verification link is invalid or has expired.');
      } finally {
        setLoading(false);
      }
    };

    checkToken();
  }, [token]);

  // Handle individual OTP input changes
  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    // Handle single character
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);

    // Auto advance focus to next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').trim();
    if (/^\d{6}$/.test(pastedData)) {
      const digits = pastedData.split('');
      setOtp(digits);
      inputRefs.current[5]?.focus();
    }
  };

  // Submit OTP Verification
  const handleVerifyOtp = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const fullOtp = otp.join('');
    if (fullOtp.length !== 6) {
      return toast.error('Please enter the complete 6-digit verification code.');
    }

    setVerifying(true);
    try {
      const { data } = await api.post('/auth/session-transfer/confirm', {
        token,
        otp: fullOtp
      });

      if (data.success) {
        // 1. Store JWT token
        localStorage.setItem('mediconsult_token', data.token);

        // 2. Set user in store and localStorage
        const userData = {
          name: data.name,
          role: data.role,
          userId: data.userId,
          _id: data._id
        };
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));

        toast.success('Session verified! Previous device logged out.', { duration: 5000 });

        // 3. Redirect to dashboard
        const target = data.redirectTo || (
          data.role === 'doctor' ? '/doc-dashboard' :
          data.role === 'admin' ? '/admin-dashboard' : '/patient/dashboard'
        );
        navigate(target, { replace: true });
      }
    } catch (err) {
      console.error('[OTP_CONFIRM_FAIL]', err);
      const msg = err.response?.data?.message || 'Verification failed. Please check the OTP.';
      toast.error(msg);
      // Clear OTP on error for convenience
      setOtp(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setVerifying(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return;

    setResending(true);
    try {
      const { data } = await api.post('/auth/session-transfer/resend-otp', { token });
      if (data.success) {
        toast.success(data.message || 'New OTP sent to your registered email.');
        setCooldown(60);
        setOtp(['', '', '', '', '', '']);
        inputRefs.current[0]?.focus();
      }
    } catch (err) {
      console.error('[RESEND_FAIL]', err);
      toast.error(err.response?.data?.message || 'Failed to resend verification code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white font-sans flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden text-left">
      {/* Background visual accents */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-blue-600/10 blur-[130px] rounded-full pointer-events-none"></div>
      <div className="absolute bottom-10 right-10 w-[350px] h-[350px] bg-amber-500/10 blur-[120px] rounded-full pointer-events-none"></div>

      <div className="relative z-10 w-full max-w-lg">
        {/* Top Logo / Hospital Brand */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <img src="/logo.png" onError={(e) => { e.currentTarget.src = '/logo.jpeg'; }} alt="Logo" className="w-10 h-10 object-contain rounded-xl" />
          <div>
            <h1 className="text-lg font-black tracking-tight text-white uppercase">Medi Consult</h1>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Clinical Identity Node</p>
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-zinc-900/90 border border-white/10 rounded-3xl p-6 sm:p-9 shadow-2xl backdrop-blur-xl relative overflow-hidden">
          {/* Glowing amber accent line */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-blue-500 to-amber-500"></div>

          {loading ? (
            <div className="py-16 text-center space-y-4">
              <Loader2 className="w-10 h-10 animate-spin text-blue-500 mx-auto" />
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Verifying Security Token...</p>
            </div>
          ) : error ? (
            <div className="text-center py-8 space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 mx-auto">
                <AlertTriangle size={32} />
              </div>
              <div>
                <h2 className="text-xl font-black text-white">Verification Link Expired</h2>
                <p className="text-xs text-zinc-400 mt-2 max-w-md mx-auto leading-relaxed">{error}</p>
              </div>
              <div className="pt-4">
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 py-3 px-6 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-blue-500/25"
                >
                  <ArrowLeft size={16} /> Return to Login
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 shadow-inner">
                  <ShieldAlert size={26} className="animate-pulse" />
                </div>
                <div>
                  <span className="inline-block px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 mb-1">
                    Security Authorization
                  </span>
                  <h2 className="text-xl font-black text-white tracking-tight">Authorize Device Switch</h2>
                </div>
              </div>

              {/* Explanatory text */}
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Enter the 6-digit security code sent to <strong className="text-white font-black">{transferData?.maskedEmail || 'your email'}</strong> to confirm your identity, log out the previous device, and activate this session.
              </p>

              {/* Active Device Info Box */}
              {transferData?.existingDevice && (
                <div className="bg-black/50 border border-white/10 rounded-2xl p-4 flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                    {transferData.existingDevice.deviceType === 'Mobile' ? (
                      <Smartphone size={20} />
                    ) : (
                      <Monitor size={20} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest">Device to be Logged Out</p>
                    <p className="text-xs font-bold text-white truncate mt-0.5">
                      {transferData.existingDevice.deviceName || 'Active Device'}
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      {transferData.existingDevice.browser || 'Web Browser'} • {transferData.existingDevice.os || 'OS'}
                    </p>
                  </div>
                </div>
              )}

              {/* OTP Form */}
              <form onSubmit={handleVerifyOtp} className="space-y-6 pt-2">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3 text-center">
                    Enter 6-Digit OTP Code
                  </label>
                  <div className="flex justify-center gap-2 sm:gap-3" onPaste={handlePaste}>
                    {otp.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => (inputRefs.current[idx] = el)}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(idx, e)}
                        className="w-11 sm:w-13 h-14 sm:h-16 text-center text-xl sm:text-2xl font-black bg-white/5 border border-white/10 rounded-2xl text-white outline-none focus:border-blue-500 focus:bg-white/10 focus:shadow-lg focus:shadow-blue-500/25 transition-all"
                        required
                        autoFocus={idx === 0}
                      />
                    ))}
                  </div>
                </div>

                {/* Submit Action */}
                <button
                  type="submit"
                  disabled={verifying || otp.join('').length !== 6}
                  className="w-full py-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs sm:text-sm uppercase tracking-widest rounded-2xl flex items-center justify-center gap-2 shadow-xl shadow-blue-500/25 active:scale-[0.98] transition-all disabled:opacity-40"
                >
                  {verifying ? (
                    <>
                      <Loader2 size={18} className="animate-spin text-white" />
                      <span>Validating & Logging Out Old Device...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={18} />
                      <span>Verify OTP & Sign In Here</span>
                    </>
                  )}
                </button>
              </form>

              {/* Resend OTP Row */}
              <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs">
                <span className="text-zinc-500 text-[11px]">Didn't receive code?</span>
                <button
                  type="button"
                  disabled={cooldown > 0 || resending}
                  onClick={handleResendOtp}
                  className="text-[11px] font-black uppercase tracking-wider text-blue-400 hover:text-blue-300 disabled:text-zinc-600 transition-colors flex items-center gap-1.5"
                >
                  {resending ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <RefreshCw size={13} />
                  )}
                  {cooldown > 0 ? `Resend Code in ${cooldown}s` : 'Resend Code'}
                </button>
              </div>

              {/* Security advisory */}
              <div className="p-3 bg-white/5 rounded-xl border border-white/5 text-[10px] text-zinc-400 leading-relaxed text-center">
                🔒 In accordance with HIPAA guidelines, verifying this OTP immediately terminates all credentials on the previous device.
              </div>
            </div>
          )}
        </div>

        {/* Back link */}
        <div className="text-center mt-6">
          <Link to="/" className="text-xs font-bold text-zinc-500 hover:text-white transition-colors uppercase tracking-widest inline-flex items-center gap-1.5">
            <ArrowLeft size={14} /> Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default VerifySessionTransfer;

