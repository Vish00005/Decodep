import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Lock, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DemoBanner } from '../components/Layout';

const DEMO_ACCOUNTS = [
  { role: 'Investigator', email: 'investigator@evidencechain.demo', desc: 'Create cases, upload & transfer' },
  { role: 'Custodian', email: 'custodian@evidencechain.demo', desc: 'Receive transfers & verify' },
  { role: 'Court Officer', email: 'officer@evidencechain.demo', desc: 'Read-only, verify & reports' },
  { role: 'Admin', email: 'admin@evidencechain.demo', desc: 'Full access & tamper simulation' },
];

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      addToast(`Signed in as ${user.name} (${user.role})`, 'success');
      navigate('/');
    } catch (err) {
      addToast(err.response?.data?.error || 'Login failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('DemoPass123!');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0F17] text-slate-100">
      <DemoBanner />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F97316]/15 border border-[#F97316]/40 flex items-center justify-center">
              <Shield className="w-8 h-8 text-[#F97316]" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">EvidenceChain</h1>
            <p className="text-sm text-slate-400">
              Tamper-Evident Digital Evidence Vault &amp; Chain of Custody
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-[#111827] border border-slate-800 rounded-xl p-6 space-y-4 shadow-2xl"
          >
            <div>
              <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="investigator@evidencechain.demo"
                  className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#F97316]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#F97316]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{submitting ? 'Authenticating...' : 'Sign In to Vault'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Demo Quick-Fill */}
          <div className="bg-[#111827] border border-slate-800 rounded-xl p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Demo Role Quick-Fill (Password: <code className="text-[#F97316]">DemoPass123!</code>)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => quickFill(acc.email)}
                  className="text-left p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 hover:border-[#F97316]/60 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#F97316]">{acc.role}</p>
                  <p className="text-[11px] text-slate-400 truncate">{acc.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
