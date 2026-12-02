import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, KeyRound, AlertCircle, CheckCircle2, Eye, ArrowRight, Lock } from 'lucide-react';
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
    permissions: 'Triage alerts, create incidents & log investigation notes',
    badgeClass: 'text-cyan-300 bg-cyan-950/80 border-cyan-800',
  },
  {
    label: 'SOC Incident Commander',
    role: 'admin',
    email: 'admin@signalops.io',
    password: 'Admin!2026',
    permissions: 'Full control: host isolation, detection rules & RBAC audit log',
    badgeClass: 'text-amber-300 bg-amber-950/80 border-amber-800',
  },
] as const;

export function LoginPage() {
  const navigate = useNavigate();
  const { login, user } = useAuthStore();
  const [email, setEmail] = useState('analyst@signalops.io');
  const [password, setPassword] = useState('Analyst!2026');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard', { replace: true });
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
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#060a12] text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6">
      {/* Subtle background grid glow */}
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto h-12 w-12 rounded-xl bg-cyan-950/80 border border-cyan-700/60 flex items-center justify-center shadow-lg shadow-cyan-950/40">
            <Shield className="h-6 w-6 text-cyan-400" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Signal<span className="text-cyan-400">Ops</span> SOC
          </h1>
          <p className="text-xs font-mono text-slate-400">
            ENTERPRISE ACCESS CONTROL · JWT HS256 + RBAC
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-xl border border-[#1a2b49] bg-[#09101f] shadow-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#16233d] bg-[#070c18] flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 text-cyan-400" />
              Operator Authentication
            </span>
            {user && (
              <span className="text-[10px] font-mono text-emerald-400 uppercase">
                Signed in: {user.role}
              </span>
            )}
          </div>

          <div className="p-5 space-y-5">
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1">
                  Operator Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-9 px-3 rounded-md bg-[#060a14] border border-[#1c2c4a] text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  placeholder="analyst@signalops.io"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-300 mb-1">
                  Password
                </label>
                <input
                  id="login-password"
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
                {submitting ? 'Verifying Credentials...' : 'Sign In to SOC Console'}
              </Button>
            </form>

            {/* Quick-Test Demo Role Buttons */}
            <div className="pt-4 border-t border-[#16233d] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Quick-Test RBAC Roles
                </span>
                <span className="text-[10px] text-slate-500">One-Click Sign In</span>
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

          {/* Read-Only Public Preview Footer */}
          <div className="px-5 py-3.5 border-t border-[#16233d] bg-[#070c18] flex items-center justify-between">
            <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5 text-slate-500" />
              Just browsing?
            </span>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300 transition-colors"
            >
              <span>Continue in Read-Only Mode</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
