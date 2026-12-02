import React, { useState } from 'react';
import { X } from 'lucide-react';
import { FoodRole, PageId } from '../types';
import firebaseConfig from '../../firebase-applet-config.json';

export interface LoginContext {
  targetPage?: PageId;
  foodRole?: FoodRole;
  openRegistration?: boolean;
  title?: string;
  subtitle?: string;
}

interface LoginModalProps {
  isOpen: boolean;
  context: LoginContext | null;
  onClose: () => void;
  onAuthenticate: (mode: 'login' | 'signup', selectedContext: LoginContext | null) => Promise<void>;
  authLoading: boolean;
  authError: string | null;
}

export function LoginModal({
  isOpen,
  context,
  onClose,
  onAuthenticate,
  authLoading,
  authError,
}: LoginModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [selectedHub, setSelectedHub] = useState<
    'food-donor' | 'food-receiver' | 'smart-swap' | 'industry-connect'
  >(() => {
    if (context?.targetPage === 'food-sharing') {
      return context.foodRole === 'receiver' ? 'food-receiver' : 'food-donor';
    }
    if (context?.targetPage === 'smart-swap') return 'smart-swap';
    if (context?.targetPage === 'industry-connect') return 'industry-connect';
    return 'food-donor';
  });

  if (!isOpen) return null;

  const resolveContext = (): LoginContext | null => {
    if (context?.targetPage) {
      return {
        ...context,
        openRegistration: mode === 'signup' || context.openRegistration,
      };
    }
    if (mode === 'signup') {
      if (selectedHub === 'food-donor') {
        return { targetPage: 'food-sharing', foodRole: 'donor', openRegistration: true };
      }
      if (selectedHub === 'food-receiver') {
        return { targetPage: 'food-sharing', foodRole: 'receiver', openRegistration: true };
      }
      if (selectedHub === 'smart-swap') {
        return { targetPage: 'smart-swap', openRegistration: true };
      }
      return { targetPage: 'industry-connect', openRegistration: true };
    }
    return context;
  };

  const heading =
    context?.title ||
    (mode === 'login' ? 'Log in to EarthSync' : 'Create your EarthSync profile');

  const description =
    context?.subtitle ||
    (mode === 'login'
      ? 'Sign in with your Google account to post listings, claim food batches, order used goods, or request industrial bridges.'
      : 'Continue with Google to sign up and complete verification for your chosen EarthSync platform.');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
    >
      <div className="w-full max-w-md bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 shadow-lg">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2
              id="login-modal-title"
              className="font-display text-xl font-semibold text-neutral-900"
            >
              {heading}
            </h2>
            <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
              {description}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close login dialog"
            onClick={onClose}
            className="p-1.5 text-neutral-500 hover:text-neutral-900 rounded-lg border border-neutral-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Log In / Sign Up Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 border border-neutral-200 rounded-lg mb-5">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              mode === 'signup'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Sign Up
          </button>
        </div>

        {mode === 'signup' && !context?.targetPage && (
          <div className="mb-5">
            <label className="block text-xs font-medium text-neutral-700 mb-2">
              Select Platform to Register For
            </label>
            <div className="space-y-2">
              {(
                [
                  {
                    id: 'food-donor',
                    label: 'Food Sharing — Registered Donor',
                    note: 'Identity, mobile number & 14-digit FSSAI ID',
                  },
                  {
                    id: 'food-receiver',
                    label: 'Food Sharing — NGO / Orphanage Receiver',
                    note: 'NGO Darpan / Trust ID, identity & mobile',
                  },
                  {
                    id: 'smart-swap',
                    label: 'Smart Swap — Buyer & Seller',
                    note: 'Mobile number, delivery address & personal details',
                  },
                  {
                    id: 'industry-connect',
                    label: 'Industry Connect — Plant / Factory',
                    note: '15-character GSTIN, plant address & contact',
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedHub(opt.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                    selectedHub === opt.id
                      ? 'border-[#14532D] bg-emerald-50/60'
                      : 'border-neutral-200 hover:bg-neutral-50'
                  }`}
                >
                  <span className="block text-xs font-semibold text-neutral-900">
                    {opt.label}
                  </span>
                  <span className="block text-[11px] text-neutral-600 mt-0.5">
                    {opt.note}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="mb-4 p-3.5 text-xs text-red-900 bg-red-50 border border-red-200 rounded-lg space-y-2"
          >
            <p className="font-medium">{authError}</p>
            {authError.includes('auth/unauthorized-domain') && (
              <div className="text-[11px] text-red-800 space-y-1.5 pt-1 border-t border-red-200/80">
                <p>
                  Add{' '}
                  <span className="font-mono font-semibold break-all">
                    {typeof window !== 'undefined' ? window.location.hostname : ''}
                  </span>{' '}
                  under{' '}
                  <span className="font-semibold">
                    Authentication → Settings → Authorized domains
                  </span>{' '}
                  in Firebase Console.
                </p>
                <a
                  href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold underline text-red-900 hover:text-red-700"
                >
                  Open Firebase Authorized Domains Settings
                </a>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => onAuthenticate(mode, resolveContext())}
          disabled={authLoading}
          className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-50"
        >
          {authLoading
            ? 'Connecting...'
            : mode === 'login'
            ? 'Continue with Google (Log In)'
            : 'Continue with Google (Sign Up)'}
        </button>
      </div>
    </div>
  );
}
