import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Menu, X } from 'lucide-react';
import { PageId } from '../types';

interface HeaderProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  user: User | null;
  onOpenLogin: () => void;
  onSignOut: () => void;
  authLoading: boolean;
}

const NAV_ITEMS: { id: PageId; label: string; accentBar: string; activeText: string }[] = [
  {
    id: 'home',
    label: 'Home',
    accentBar: 'bg-[#14532D]',
    activeText: 'text-[#14532D]',
  },
  {
    id: 'food-sharing',
    label: 'Food Sharing',
    accentBar: 'bg-[#15803D]',
    activeText: 'text-[#15803D]',
  },
  {
    id: 'smart-swap',
    label: 'Smart Swap',
    accentBar: 'bg-[#B45309]',
    activeText: 'text-[#B45309]',
  },
  {
    id: 'industry-connect',
    label: 'Industry Connect',
    accentBar: 'bg-[#0F766E]',
    activeText: 'text-[#0F766E]',
  },
];

export function Header({
  activePage,
  onNavigate,
  user,
  onOpenLogin,
  onSignOut,
  authLoading,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (page: PageId) => {
    setMobileMenuOpen(false);
    onNavigate(page);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-t-2 border-t-[#14532D] border-b border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="font-display text-xl font-bold tracking-tight text-neutral-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14532D] cursor-pointer"
        >
          Earth<span className="text-[#15803D]">Sync</span>
        </button>

        {/* Zone 2: 4 single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14532D] ${
                  isActive
                    ? item.activeText
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-[1px] h-0.5 ${item.accentBar}`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Login / Logout action in top right corner */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              disabled={authLoading}
              title={user.email || 'Logged in'}
              className="hidden sm:inline-flex items-center px-4 py-2 text-sm font-medium text-neutral-800 bg-neutral-100 border border-neutral-200 rounded-lg hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              Logout
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              disabled={authLoading}
              className="px-4 py-2 text-sm font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              Login
            </button>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 text-neutral-700 hover:text-neutral-900 rounded-lg border border-neutral-200 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-neutral-200 px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  isActive
                    ? `bg-emerald-50 ${item.activeText}`
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {user && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSignOut();
              }}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50 rounded-lg border-t border-neutral-100 mt-2 pt-2"
            >
              Logout ({user.displayName?.split(' ')[0] || user.email})
            </button>
          )}
        </div>
      )}
    </header>
  );
}
