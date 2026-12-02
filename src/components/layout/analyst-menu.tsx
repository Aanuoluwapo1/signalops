import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, ChevronDown, LogIn, LogOut, Lock, RefreshCw } from 'lucide-react';
import { useAuthStore } from '@/stores/use-auth-store';

const ROLE_STYLES = {
  viewer: 'text-slate-300 bg-slate-800/80 border-slate-700',
  analyst: 'text-cyan-300 bg-cyan-950/80 border-cyan-800/80',
  admin: 'text-amber-300 bg-amber-950/80 border-amber-700/80',
} as const;

export function AnalystMenu() {
  const navigate = useNavigate();
  const { user, openAuthModal, logout } = useAuthStore();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  if (!user) {
    return (
      <Link
        to="/login"
        className="flex items-center gap-2 h-8 px-3 rounded-md bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-700/60 text-cyan-200 text-xs font-medium transition-colors"
        aria-label="Sign in to SignalOps"
      >
        <LogIn className="h-3.5 w-3.5 text-cyan-400" />
        <span className="hidden sm:inline">Sign In</span>
        <span className="hidden lg:inline text-[10px] font-mono text-cyan-400/80 border-l border-cyan-800/80 pl-2">
          READ-ONLY
        </span>
      </Link>
    );
  }

  const initials = user.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 p-1.5 sm:px-2.5 sm:py-1 rounded-md hover:bg-[#121c33] transition-colors border border-transparent hover:border-[#1d2d4a] focus:outline-none"
        aria-label="Analyst menu"
        aria-expanded={isOpen}
      >
        <div className="h-6 w-6 rounded bg-cyan-950 border border-cyan-800/80 flex items-center justify-center text-cyan-300 font-mono text-xs font-semibold">
          {initials}
        </div>
        <div className="hidden md:flex flex-col text-left">
          <span className="text-xs font-medium text-slate-200 leading-tight">{user.name}</span>
          <span className="text-[10px] text-cyan-400 font-mono uppercase leading-tight">
            RBAC: {user.role}
          </span>
        </div>
        <ChevronDown className="h-3 w-3 text-slate-400 hidden sm:block" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 rounded-lg border border-[#203152] bg-[#0c1322] shadow-xl z-50 overflow-hidden">
          <div className="px-3.5 py-3 border-b border-[#182640] bg-[#090f1e]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-white truncate">{user.name}</p>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase border ${ROLE_STYLES[user.role]}`}>
                {user.role}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">{user.email}</p>
            <p className="text-[10px] text-slate-500 mt-1">{user.title}</p>
          </div>

          <div className="p-2 border-b border-[#182640] text-[11px] text-slate-400 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-300 font-medium">
              <Shield className="h-3.5 w-3.5 text-cyan-400" />
              <span>Active Permissions</span>
            </div>
            <p className="pl-5 text-[10px] leading-relaxed">
              {user.role === 'admin'
                ? 'Full SOC control: alert triage, incident lifecycle, host isolation, detection rules, and RBAC audit logs.'
                : user.role === 'analyst'
                  ? 'Triage alerts, create incidents, and log notes. Host isolation & rule toggles require Admin.'
                  : 'Read-only access. Sign in as Analyst or Admin to perform write actions.'}
            </p>
          </div>

          <div className="p-1 space-y-0.5 text-xs text-slate-300">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                openAuthModal('Switch SOC operator role to test different RBAC permission levels.');
              }}
              className="w-full px-2.5 py-1.5 flex items-center gap-2 rounded hover:bg-[#121c32] text-left"
            >
              <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
              <span>Switch RBAC Role</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                void logout().then(() => navigate('/login', { replace: true }));
              }}
              className="w-full px-2.5 py-1.5 flex items-center gap-2 rounded hover:bg-red-950/40 text-red-300 text-left"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          <div className="px-3 py-2 border-t border-[#182640] bg-[#080d1a] text-[10px] font-mono text-emerald-400/90 flex items-center gap-1.5">
            <Lock className="h-3 w-3" />
            <span>JWT HS256 SESSION VERIFIED</span>
          </div>
        </div>
      )}
    </div>
  );
}
