import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './sidebar';
import { Header } from './header';
import { MobileNav } from './mobile-nav';
import { GlobalSearch } from './global-search';
import { AuthModal } from '@/components/auth/auth-modal';
import { useAuthStore } from '@/stores/use-auth-store';
import { Info, ShieldAlert, X } from 'lucide-react';

export function AppShell() {
  const { user, hydrate, permissionNotice, clearPermissionNotice, openAuthModal } = useAuthStore();

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#060a12] text-slate-100">
      {/* Desktop Sidebar */}
      <Sidebar />

      {/* Mobile Drawer */}
      <MobileNav />

      {/* Main Container */}
      <div className="flex flex-col flex-1 min-w-0 h-screen overflow-hidden">
        {/* Synthetic Platform & Access Control Banner */}
        <div className="bg-[#091224] border-b border-[#142340] px-4 py-1 text-[11px] font-mono text-cyan-400/90 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 truncate">
            <Info className="h-3 w-3 text-cyan-400 shrink-0" />
            <span className="truncate">
              <strong>SIMULATION MODE:</strong> SignalOps operates on synthetic telemetry with live JWT + RBAC access control.
            </span>
          </div>
          <span className="hidden md:inline-block text-[10px] text-slate-400 uppercase tracking-widest pl-2 shrink-0">
            {user ? `RBAC: ${user.role.toUpperCase()}` : 'PUBLIC READ-ONLY'}
          </span>
        </div>

        {/* Top Header */}
        <Header />

        {/* RBAC Permission Denied Banner */}
        {permissionNotice && (
          <div className="bg-amber-950/60 border-b border-amber-700/60 px-4 py-2 text-xs text-amber-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="truncate">{permissionNotice}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  clearPermissionNotice();
                  openAuthModal('Switch to a higher-privileged SOC role to perform this action.');
                }}
                className="px-2 py-0.5 rounded bg-amber-800/60 hover:bg-amber-700/70 text-[11px] font-medium text-amber-100"
              >
                Switch Role
              </button>
              <button
                type="button"
                onClick={clearPermissionNotice}
                className="p-0.5 text-amber-300 hover:text-white"
                aria-label="Dismiss notice"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Global Search Dialog (Ctrl+K) */}
      <GlobalSearch />

      {/* RBAC Sign-In Modal */}
      <AuthModal />
    </div>
  );
}
