import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderOpen,
  ArrowLeftRight,
  ScrollText,
  FileText,
  Users,
  Shield,
  LogOut,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function DemoBanner() {
  return (
    <div className="bg-[#F97316]/15 border-b border-[#F97316]/40 px-4 py-2 text-center text-xs sm:text-sm font-medium text-orange-200 flex items-center justify-center gap-2">
      <AlertTriangle className="w-4 h-4 text-[#F97316] shrink-0" />
      <span>DEMO - Synthetic evidence only. Do not upload real case files.</span>
    </div>
  );
}

export function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/cases', label: 'Cases', icon: FolderOpen },
    { to: '/transfers', label: 'Transfers Inbox', icon: ArrowLeftRight },
    { to: '/audit', label: 'Audit Log', icon: ScrollText },
    { to: '/reports', label: 'Reports', icon: FileText },
  ];

  if (user?.role === 'Admin') {
    navItems.push({ to: '/users', label: 'Users', icon: Users });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0F17] text-slate-100">
      <DemoBanner />
      <div className="flex flex-1 flex-col md:flex-row">
        {/* Sidebar */}
        <aside className="w-full md:w-64 bg-[#111827] border-b md:border-b-0 md:border-r border-slate-800 flex flex-col justify-between shrink-0">
          <div>
            <div className="px-5 py-5 border-b border-slate-800 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#F97316]/20 border border-[#F97316]/50 flex items-center justify-center">
                <Shield className="w-5 h-5 text-[#F97316]" />
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight text-white">EvidenceChain</h1>
                <p className="text-[11px] text-slate-400 font-mono">FORENSIC VAULT v1.0</p>
              </div>
            </div>

            <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-[#F97316]/15 text-[#F97316] border border-[#F97316]/30'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="p-4 border-t border-slate-800 bg-[#0E1420] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.name}</p>
              <span className="inline-block text-[11px] font-mono px-2 py-0.5 rounded bg-[#F97316]/15 text-[#F97316] border border-[#F97316]/30 mt-0.5">
                {user?.role}
              </span>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-6xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
