import React, { useEffect, useRef, useState } from 'react';
import {
  ClipboardList,
  Database,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { ROLE_LABELS, type NavSection, type User } from '../../types/clinical.ts';
import { InlineNotice } from '../ui/Primitives.tsx';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'patients', label: 'Patients', icon: Users },
  { id: 'formulary', label: 'Pharmaceutical Database', icon: Database },
  { id: 'recommender', label: 'Suspension Recommender', icon: ClipboardList },
  { id: 'safety', label: 'Medication Safety', icon: ShieldAlert },
  { id: 'assistant', label: 'AI Pharmaceutical Assistant', icon: MessageSquareText },
  { id: 'history', label: 'Recommendation History', icon: History },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const NAV_LABELS: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  patients: 'Patients',
  formulary: 'Pharmaceutical Database',
  recommender: 'Suspension Recommender',
  safety: 'Medication Safety',
  assistant: 'AI Pharmaceutical Assistant',
  history: 'Recommendation History',
  reports: 'Reports',
  settings: 'Settings',
};

export function BrandMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-clinical-700"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M12 6.5V17.5M6.5 12H17.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2.25" fill="currentColor" />
    </svg>
  );
}

interface AppShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  breadcrumbs: string[];
  currentUser: User;
  onSignOut: () => void;
  topBarAction?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  activeSection,
  onNavigate,
  breadcrumbs,
  currentUser,
  onSignOut,
  topBarAction,
  children,
}: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    setMobileNavOpen(false);
  };

  const navContent = (
    <div className="flex h-full flex-col bg-rail border-r border-hairline">
      <div className="flex h-14 items-center justify-between gap-2 border-b border-hairline px-4">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex min-w-0 items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700 rounded"
        >
          <BrandMark />
          <span className="truncate font-display text-sm font-semibold tracking-tight text-ink">
            AI Suspension Recommender
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="rounded-md p-1.5 text-ink-muted hover:bg-surface hover:text-ink lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700 ${
                    active
                      ? 'bg-clinical-50 font-medium text-clinical-700 border border-clinical-200'
                      : 'text-ink-secondary border border-transparent hover:bg-surface hover:text-ink'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? 'text-clinical-700' : 'text-ink-muted'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-hairline px-4 py-3 text-xs text-ink-muted">
        <p className="truncate font-medium text-ink">{currentUser.institutionName}</p>
        <p className="mt-0.5 truncate">{ROLE_LABELS[currentUser.role]}</p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block no-print">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-ink/35" onClick={() => setMobileNavOpen(false)} aria-hidden="true" />
          <aside className="relative z-10 w-64 max-w-[85vw]">{navContent}</aside>
        </div>
      ) : null}

      {/* Main viewport */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-hairline bg-surface px-4 sm:px-6 no-print">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="rounded-md p-2 text-ink-secondary hover:bg-rail hover:text-ink lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700"
            >
              <Menu className="h-4 w-4" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={`${crumb}-${idx}`}>
                    {idx > 0 ? <span className="text-ink-subtle" aria-hidden="true">/</span> : null}
                    <span
                      className={`truncate whitespace-nowrap ${
                        isLast ? 'font-semibold text-ink' : 'text-ink-muted'
                      }`}
                    >
                      {crumb}
                    </span>
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {topBarAction}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className="flex min-h-[36px] items-center gap-2 rounded-md border border-hairline px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-rail focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinical-700"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-clinical-50 font-display text-xs font-semibold text-clinical-700">
                  {currentUser.displayName
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <span className="hidden max-w-[140px] truncate text-xs font-medium text-ink sm:inline">
                  {currentUser.displayName}
                </span>
              </button>

              {profileMenuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-60 rounded-md border border-hairline bg-surface py-1.5 shadow-md"
                >
                  <div className="border-b border-hairline px-3.5 py-2">
                    <p className="truncate text-sm font-medium text-ink">{currentUser.displayName}</p>
                    <p className="truncate text-xs text-ink-muted">{currentUser.email}</p>
                    <p className="mt-1 text-xs text-ink-subtle">
                      {ROLE_LABELS[currentUser.role]} ·{' '}
                      {currentUser.verificationStatus === 'verified'
                        ? 'Verified'
                        : currentUser.verificationStatus === 'pending'
                          ? 'Pending verification'
                          : 'Verification rejected'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onNavigate('settings');
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm text-ink-secondary hover:bg-rail hover:text-ink"
                  >
                    <Settings className="h-4 w-4 text-ink-muted" />
                    <span>Profile and settings</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSignOut();
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm text-critical-700 hover:bg-critical-50"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign out</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {currentUser.verificationStatus !== 'verified' ? (
            <InlineNotice
              variant="caution"
              title={
                currentUser.verificationStatus === 'pending'
                  ? 'Professional verification pending'
                  : 'Professional verification requires update'
              }
              className="mb-6 no-print"
            >
              Clinical recommendation approval and formulary publishing remain restricted until an administrator verifies your credentials in{' '}
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="font-medium underline underline-offset-2 hover:text-amber-900"
              >
                Settings
              </button>
              .
            </InlineNotice>
          ) : null}

          {children}
        </main>

        <footer className="border-t border-hairline bg-surface px-4 py-4 sm:px-6 lg:px-8 no-print">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-1.5 text-xs leading-relaxed text-ink-muted sm:flex-row sm:items-start sm:justify-between">
            <p className="max-w-4xl">
              <strong className="font-semibold text-ink">Clinical decision-support notice:</strong>{' '}
              AI Suspension Recommender assists authorized healthcare professionals in evaluating pharmaceutical suspension formulations. It is not a certified medical device, does not establish diagnoses or autonomously prescribe medications, and never replaces professional clinical judgment. All outputs require independent review and verification against official product information.
            </p>
            <p className="shrink-0 text-ink-subtle sm:text-right">
              Interface preview · Local session only
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
