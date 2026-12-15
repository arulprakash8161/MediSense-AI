import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Phone, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { audioManager } from '../../services/audioManager.js';
import { HeartEcgLogo, LavenderWaveBackground } from '../../components/Pictograms.jsx';

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useApp();

  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    audioManager.unlock();

    try {
      await login({
        role: 'patient',
        phone_number: phoneNumber,
        password,
      });
      audioManager.playTone('confirm');
      navigate('/home');
    } catch (err) {
      setError(err.message || 'Invalid mobile number or password. Please try again.');
      audioManager.playTone('warning');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="medisense-lavender-bg relative min-h-[100dvh] flex flex-col items-center justify-center px-4 py-8">
      <LavenderWaveBackground />

      <div className="relative z-10 w-full max-w-md rounded-[30px] bg-white/95 backdrop-blur-xl border border-white p-6 sm:p-8 shadow-[0_18px_45px_rgba(91,33,182,0.14)]">
        <div className="flex flex-col items-center text-center mb-6">
          <HeartEcgLogo className="w-16 h-16 mb-2" />
          <h1 className="text-2xl font-bold tracking-tight text-purple-950">MediSense AI</h1>
          <p className="text-xs text-purple-700/80 mt-1">
            Voice-First Medication Care • Sign In
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-phone" className="block text-xs font-semibold text-purple-900 mb-1">
              Mobile Number
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-purple-500 absolute left-3.5 top-3.5" />
              <input
                id="login-phone"
                type="tel"
                autoComplete="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+919840100001"
                required
                className="w-full rounded-2xl bg-purple-50/70 border border-purple-200 pl-10 pr-3.5 py-3 text-sm text-purple-950 focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-semibold text-purple-900 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-purple-500 absolute left-3.5 top-3.5" />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
                className="w-full rounded-2xl bg-purple-50/70 border border-purple-200 pl-10 pr-3.5 py-3 text-sm text-purple-950 focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-2xl bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white font-bold text-sm transition flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(109,40,217,0.28)]"
          >
            <ShieldCheck className="w-4 h-4" />
            {submitting ? 'Please wait...' : 'Sign in'}
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-purple-800/80">
          New patient?{' '}
          <Link to="/register" className="text-purple-700 font-bold hover:underline">
            Create One-Time Patient Profile
          </Link>
        </div>
      </div>
    </div>
  );
}
