import React from 'react';
import { ArrowRight, Factory, ShoppingBag, Utensils } from 'lucide-react';
import { PageId } from '../types';
import { MediaThumb } from '../components/MediaThumb';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  return (
    <div>
      {/* Rich Deep Forest Hero Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-12 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between bg-gradient-to-br from-[#0B2918] via-[#124026] to-[#14532D] text-white rounded-2xl p-8 sm:p-10 shadow-sm">
            <div>
              <p className="text-xs font-medium text-amber-300 tracking-wide mb-3">
                Food Sharing · Smart Swap · Industry Connect
              </p>
              <h1
                className="font-display font-bold text-white tracking-tight leading-[1.08] mb-5 text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.35rem)' }}
              >
                One verified network for food, everyday goods, and factory byproducts.
              </h1>
              <p className="text-base text-emerald-50/90 leading-relaxed max-w-xl mb-8">
                EarthSync connects FSSAI-licensed kitchens with registered NGOs and orphanages, lets households buy and sell small pre-owned essentials in Indian rupees, and bridges industrial waste streams into raw materials for another factory.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('food-sharing')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-neutral-950 bg-[#F59E0B] rounded-lg hover:bg-[#FBBF24] transition-colors whitespace-nowrap cursor-pointer"
              >
                Explore Food Sharing
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('smart-swap')}
                className="px-5 py-3 text-sm font-medium text-white bg-white/10 border border-white/25 rounded-lg hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
              >
                Browse Smart Swap
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 min-h-[300px] lg:min-h-[430px] rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-100 shadow-sm">
            <MediaThumb
              kind="hero"
              alt="Volunteers organizing stainless steel tiffin boxes and reusable household goods at an Indian community hub"
              className="lg:h-full"
            />
          </div>
        </div>
      </section>

      {/* Three Color-Coded Platform Hubs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 border-t border-neutral-200/80">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold text-[#15803D] mb-2">
            Platform Directory
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-neutral-900 tracking-tight text-balance">
            Three dedicated exchanges built around accountability
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 01. Food Sharing (Emerald) */}
          <article className="bg-white border border-neutral-200 hover:border-emerald-300 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="h-1.5 w-full bg-[#15803D]" />
            <div className="aspect-[4/3] bg-emerald-50 border-b border-neutral-200">
              <MediaThumb
                kind="meals"
                alt="Freshly cooked rice and yellow dal sealed in stainless steel trays for NGO distribution"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-neutral-600 mb-2.5">
                  <span className="w-6 h-6 rounded-md bg-emerald-50 text-[#15803D] inline-flex items-center justify-center">
                    <Utensils className="w-3.5 h-3.5" />
                  </span>
                  <span className="font-semibold text-[#15803D]">01. Food Sharing</span>
                  <span aria-hidden="true">·</span>
                  <span>FSSAI & NGO Verified</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-neutral-900 mb-2">
                  Safe Surplus Food Redistribution
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed mb-6">
                  Donors register with identity proof, mobile number, and a 14-digit FSSAI ID. Only registered NGOs and orphanages can claim food batches to prevent malpractice or food poisoning.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('food-sharing')}
                className="w-full inline-flex items-center justify-between px-4 py-2.5 text-sm font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer"
              >
                <span>Open Food Sharing</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </article>

          {/* 02. Smart Swap (Marigold / Amber) */}
          <article className="bg-white border border-neutral-200 hover:border-amber-300 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="h-1.5 w-full bg-[#D97706]" />
            <div className="aspect-[4/3] bg-amber-50 border-b border-neutral-200">
              <MediaThumb
                kind="bottle"
                alt="Pre-owned brushed stainless steel water bottle with realistic everyday wear on a wooden table"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-neutral-600 mb-2.5">
                  <span className="w-6 h-6 rounded-md bg-amber-50 text-[#B45309] inline-flex items-center justify-center">
                    <ShoppingBag className="w-3.5 h-3.5" />
                  </span>
                  <span className="font-semibold text-[#B45309]">02. Smart Swap</span>
                  <span aria-hidden="true">·</span>
                  <span>Indian Rupee (₹)</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-neutral-900 mb-2">
                  Small Pre-Owned Everyday Goods
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed mb-6">
                  Built for practical small items rarely listed elsewhere—used water bottles, cotton clothes, steel tiffins, and notebooks—priced in ₹ with everyday photos and verified contact details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('smart-swap')}
                className="w-full inline-flex items-center justify-between px-4 py-2.5 text-sm font-medium text-white bg-[#B45309] rounded-lg hover:bg-[#92400E] transition-colors cursor-pointer"
              >
                <span>Open Smart Swap</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </article>

          {/* 03. Industry Connect (Deep Teal) */}
          <article className="bg-white border border-neutral-200 hover:border-teal-300 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
            <div className="h-1.5 w-full bg-[#0F766E]" />
            <div className="aspect-[4/3] bg-teal-50 border-b border-neutral-200">
              <MediaThumb
                kind="wood_glass"
                alt="Sorted wooden carpentry shavings in woven sacks next to crushed glass cullet crates"
              />
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-neutral-600 mb-2.5">
                  <span className="w-6 h-6 rounded-md bg-teal-50 text-[#0F766E] inline-flex items-center justify-center">
                    <Factory className="w-3.5 h-3.5" />
                  </span>
                  <span className="font-semibold text-[#0F766E]">03. Industry Connect</span>
                  <span aria-hidden="true">·</span>
                  <span>B2B Material Bridge</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-neutral-900 mb-2">
                  Inter-Industry Byproduct Matching
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed mb-6">
                  Acts as a direct bridge between manufacturing units: one plant&apos;s wooden shavings, broken glass pieces, or textile trim becomes feedstock for a partner industry registered with its GSTIN.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('industry-connect')}
                className="w-full inline-flex items-center justify-between px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors cursor-pointer"
              >
                <span>Open Industry Connect</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
