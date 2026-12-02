import React, { useState } from 'react';
import {
  BookOpen,
  Cable,
  Factory,
  Layers,
  Package,
  Recycle,
  Shirt,
  Utensils,
  Wrench,
} from 'lucide-react';

export const IMAGE_ASSETS = {
  hero: '/src/assets/images/hero_circular_india_1796187849150.jpg',
  bottle: '/src/assets/images/used_steel_bottle_1796187849450.jpg',
  clothes: '/src/assets/images/used_cotton_clothes_1796187850741.jpg',
  tiffin: '/src/assets/images/used_tiffin_containers_1796187850496.jpg',
  meals: '/src/assets/images/food_sharing_meals_1796187850493.jpg',
  wood_glass: '/src/assets/images/industrial_wood_glass_waste_1796187851051.jpg',
} as const;

type MediaKind =
  | 'hero'
  | 'bottle'
  | 'clothes'
  | 'tiffin'
  | 'meals'
  | 'wood_glass'
  | 'books'
  | 'smalls'
  | 'cables'
  | 'produce'
  | 'bakery'
  | 'staples'
  | 'wood'
  | 'glass'
  | 'textile'
  | 'metal'
  | 'paper';

interface MediaThumbProps {
  kind: MediaKind;
  alt: string;
  label?: string;
  className?: string;
}

const PHOTO_MAP: Partial<Record<MediaKind, string>> = {
  hero: IMAGE_ASSETS.hero,
  bottle: IMAGE_ASSETS.bottle,
  clothes: IMAGE_ASSETS.clothes,
  tiffin: IMAGE_ASSETS.tiffin,
  meals: IMAGE_ASSETS.meals,
  wood_glass: IMAGE_ASSETS.wood_glass,
};

const FALLBACK_META: Record<
  MediaKind,
  { bg: string; fg: string; title: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  hero: { bg: 'bg-emerald-950/10', fg: 'text-emerald-900', title: 'Community Hub', Icon: Recycle },
  bottle: { bg: 'bg-neutral-100', fg: 'text-neutral-700', title: 'Used Bottle', Icon: Package },
  clothes: { bg: 'bg-stone-100', fg: 'text-stone-700', title: 'Pre-Owned Apparel', Icon: Shirt },
  tiffin: { bg: 'bg-zinc-100', fg: 'text-zinc-700', title: 'Used Kitchen Tiffin', Icon: Package },
  books: { bg: 'bg-slate-100', fg: 'text-slate-700', title: 'Used Books & Notes', Icon: BookOpen },
  smalls: { bg: 'bg-neutral-100', fg: 'text-neutral-700', title: 'Everyday Household Item', Icon: Package },
  cables: { bg: 'bg-zinc-100', fg: 'text-zinc-700', title: 'Used Cables & Adapters', Icon: Cable },
  meals: { bg: 'bg-emerald-50', fg: 'text-emerald-900', title: 'Hygienic Cooked Batch', Icon: Utensils },
  produce: { bg: 'bg-emerald-50', fg: 'text-emerald-800', title: 'Fresh Surplus Produce', Icon: Utensils },
  bakery: { bg: 'bg-amber-50', fg: 'text-amber-900', title: 'Sealed Bakery Batch', Icon: Package },
  staples: { bg: 'bg-stone-100', fg: 'text-stone-800', title: 'Packaged Dry Staples', Icon: Package },
  wood_glass: { bg: 'bg-slate-100', fg: 'text-slate-800', title: 'Wood & Glass Byproducts', Icon: Factory },
  wood: { bg: 'bg-amber-50', fg: 'text-amber-900', title: 'Wood Shavings & Sawdust', Icon: Layers },
  glass: { bg: 'bg-cyan-50', fg: 'text-cyan-900', title: 'Sorted Glass Cullet', Icon: Recycle },
  textile: { bg: 'bg-stone-100', fg: 'text-stone-800', title: 'Textile Mill Offcuts', Icon: Shirt },
  metal: { bg: 'bg-zinc-100', fg: 'text-zinc-800', title: 'Sorted Metal Scrap', Icon: Wrench },
  paper: { bg: 'bg-neutral-100', fg: 'text-neutral-800', title: 'Cardboard & Paper Trim', Icon: Layers },
};

export function MediaThumb({ kind, alt, label, className = '' }: MediaThumbProps) {
  const [failed, setFailed] = useState(false);
  const src = PHOTO_MAP[kind];
  const meta = FALLBACK_META[kind];
  const Icon = meta.Icon;

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`w-full h-full flex flex-col items-center justify-center p-6 border-b border-neutral-200 ${meta.bg} ${meta.fg} ${className}`}
      >
        <div className="w-12 h-12 rounded-xl bg-white/90 border border-neutral-200 flex items-center justify-center mb-3">
          <Icon className="w-6 h-6" />
        </div>
        <span className="text-xs font-medium tracking-tight text-center">
          {label || meta.title}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
