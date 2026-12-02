import { useState, type FormEvent } from 'react';
import { Shield, Lock, X, KeyRound, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuthStore } from '@/stores/use-auth-store';
import { Button } from '@/components/ui/button';

const DEMO_ACCOUNTS = [
  {
    label: 'Read-Only Viewer',
    role: 'viewer',
    email: 'viewer@signalops.io',
    password: 'Viewer!2026',
    permissions: 'Browse dashboards, alerts, incidents & SIEM logs',
    badgeClass: 'text-slate-300 bg-slate-800/80 border-slate-700',
  },
  {
    label: 'Tier 2 SOC Analyst',
    role: 'analyst',
    email: 'analyst@signalops.io',
    password: 'Analyst!2026',
    permissions: 'Triage alerts, create incidents & log notes',
    badgeClass: 'text-cyan-300 bg-cyan-950/80 border-cyan-800',
  },
  {
    label: 'SOC Incident Commander',
    role: 'admin',
    email: 'admin@signalops.io',
    password: 'Admin!2026',
    permissions: 'Full access: host isolation, rules & RBAC audit log',
    badgeClass: 'text-amber-300 bg-amber-950/80 border-amber-800',
  },
] as const;

export function AuthModal() {
  const { authModalOpen, authModalReason, closeAuthModal, login } = useAuthStore();
  const [email, setEmail] = useState('analyst@signalops.io');
  const [password, setPassword] = useState('Analyst!2026');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
    setSubmitting(true);
    try {
      await login(demoEmail, demoPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#1e3154] bg-[#09101f] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#16233d] bg-[#070c18] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-cyan-950/80 border border-cyan-700/60 flex items-center justify-center">
              <Shield className="h-4 w-4 text-cyan-400" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-sm font-semibold text-white">
                SignalOps Access Control
              </h2>
              <p className="text-[11px] font-mono text-slate-400">
                JWT HS256 · Role-Based Access Control
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#121e36] transition-colors"
            aria-label="Close sign-in modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {authModalReason && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-800/60 bg-amber-950/30 px-3 py-2.5 text-xs text-amber-200">
              <Lock className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{authModalReason}</span>
            </div>
          )}

          {/* Sign-In Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="soc-email" className="block text-xs font-medium text-slate-300 mb-1">
                Operator Email
              </label>
              <input
                id="soc-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-9 px-3 rounded-md bg-[#060a14] border border-[#1c2c4a] text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                placeholder="analyst@signalops.io"
              />
            </div>

            <div>
              <label htmlFor="soc-password" className="block text-xs font-medium text-slate-300 mb-1">
                Password
              </label>
              <input
                id="soc-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-9 px-3 rounded-md bg-[#060a14] border border-[#1c2c4a] text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                placeholder="••••••••••••"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-md border border-red-800/60 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" className="w-full h-9 text-xs font-semibold" disabled={submitting}>
              <KeyRound className="h-3.5 w-3.5 mr-1.5" />
              {submitting ? 'Verifying Credentials...' : 'Sign In & Issue JWT'}
            </Button>
          </form>

          {/* One-Click Demo Role Switcher */}
          <div className="pt-3 border-t border-[#16233d] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Quick-Test RBAC Roles
              </span>
              <span className="text-[10px] text-slate-500">Demo Credentials</span>
            </div>

            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.role}
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleQuickLogin(acct.email, acct.password)}
                  className="w-full text-left p-2.5 rounded-lg border border-[#192845] bg-[#060b16] hover:border-cyan-600/50 hover:bg-[#0c1528] transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-100">{acct.label}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase border ${acct.badgeClass}`}>
                        {acct.role}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{acct.permissions}</p>
                  </div>
                  <CheckCircle2 className="h-4 w-4 text-slate-500 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
