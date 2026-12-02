import React from 'react';
import { PageId } from '../types';

interface FooterProps {
  onNavigate: (page: PageId) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#0B2918] text-neutral-200 border-t border-emerald-950 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <span className="font-display text-lg font-bold text-white tracking-tight">
            Earth<span className="text-emerald-400">Sync</span>
          </span>
          <p className="text-xs text-emerald-100/75 mt-1">
            Verified surplus food sharing, everyday Indian pre-owned goods, and B2B industrial byproduct matching.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-6 text-sm text-emerald-100/85"
        >
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('food-sharing')}
            className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Food Sharing
          </button>
          <button
            type="button"
            onClick={() => onNavigate('smart-swap')}
            className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Smart Swap
          </button>
          <button
            type="button"
            onClick={() => onNavigate('industry-connect')}
            className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            Industry Connect
          </button>
        </nav>
      </div>
    </footer>
  );
}
