export type PageId = 'home' | 'food-sharing' | 'smart-swap' | 'industry-connect';

export type FoodRole = 'donor' | 'receiver';
export type ReceiverType = 'None' | 'NGO' | 'Orphanage';
export type IdentityType = 'Aadhaar Last 4' | 'PAN' | 'Voter ID' | 'Passport';

export interface FoodRegistration {
  uid: string;
  role: FoodRole;
  fullName: string;
  orgName: string;
  receiverType: ReceiverType;
  ngoRegId: string;
  fssaiId: string;
  identityType: IdentityType;
  identityNumber: string;
  mobileNumber: string;
  address: string;
  city: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FoodCategory = 'Cooked Meals' | 'Packaged Staples' | 'Bakery & Dry' | 'Fresh Produce';
export type FoodImageKey = 'meals' | 'produce' | 'bakery' | 'staples';

export interface FoodListing {
  id: string;
  donorId: string;
  donorOrgName: string;
  fssaiId: string;
  foodTitle: string;
  category: FoodCategory;
  servings: number;
  preparedAtLabel: string;
  bestBeforeLabel: string;
  hygieneNote: string;
  locality: string;
  city: string;
  imageKey: FoodImageKey;
  status: 'available' | 'claimed';
  claimedByUid: string;
  claimedByOrgName: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FoodClaim {
  id: string;
  listingId: string;
  foodTitle: string;
  donorId: string;
  donorOrgName: string;
  fssaiId: string;
  receiverId: string;
  receiverOrgName: string;
  receiverType: 'NGO' | 'Orphanage';
  ngoRegId: string;
  receiverMobile: string;
  pickupAddress: string;
  pickupNotes: string;
  status: 'pending_pickup' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SwapRegistration {
  uid: string;
  fullName: string;
  mobileNumber: string;
  addressLine: string;
  locality: string;
  city: string;
  pincode: string;
  personalDetails: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SwapCategory =
  | 'Bottles & Drinkware'
  | 'Everyday Clothes'
  | 'Kitchen & Tiffin'
  | 'Books & Stationery'
  | 'Home Smalls'
  | 'Cables & Accessories';

export type SwapCondition = 'Gently Used' | 'Well Used' | 'Like New';
export type SwapImageKey = 'bottle' | 'clothes' | 'tiffin' | 'books' | 'smalls' | 'cables';

export interface SwapListing {
  id: string;
  sellerId: string;
  sellerName: string;
  title: string;
  category: SwapCategory;
  condition: SwapCondition;
  priceInr: number;
  description: string;
  locality: string;
  city: string;
  imageKey: SwapImageKey;
  status: 'available' | 'ordered';
  buyerId: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SwapOrder {
  id: string;
  listingId: string;
  itemTitle: string;
  priceInr: number;
  sellerId: string;
  sellerName: string;
  buyerId: string;
  buyerName: string;
  buyerMobile: string;
  deliveryAddress: string;
  pincode: string;
  personalNote: string;
  status: 'confirmed' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type IndustrySector =
  | 'Carpentry & Timber'
  | 'Glass & Ceramics'
  | 'Packaging & Paper'
  | 'Textiles & Apparel'
  | 'Metal Fabrication'
  | 'Plastics & Polymers';

export type WasteCategory =
  | 'Wood Shavings & Sawdust'
  | 'Broken Glass Cullet'
  | 'Textile Offcuts'
  | 'Paper & Cardboard Trim'
  | 'Metal Scrap'
  | 'Plastic Regrind';

export type IndustryUnit = 'kg' | 'tonnes' | 'bales' | 'crates';
export type IndustryImageKey = 'wood_glass' | 'wood' | 'glass' | 'textile' | 'metal' | 'paper';

export interface IndustryRegistration {
  uid: string;
  companyName: string;
  gstin: string;
  sector: IndustrySector;
  contactPerson: string;
  mobileNumber: string;
  plantAddress: string;
  city: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IndustryListing {
  id: string;
  ownerId: string;
  companyName: string;
  sector: string;
  materialName: string;
  wasteCategory: WasteCategory;
  quantity: number;
  unit: IndustryUnit;
  purityCondition: string;
  suggestedReuse: string;
  industrialArea: string;
  city: string;
  transferTerms: 'Free Pickup' | 'Nominal Rate';
  pricePerUnitInr: number;
  imageKey: IndustryImageKey;
  status: 'available' | 'matched';
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IndustryRequest {
  id: string;
  listingId: string;
  materialName: string;
  supplierId: string;
  supplierCompanyName: string;
  requesterId: string;
  requesterCompanyName: string;
  requesterGstin: string;
  requesterMobile: string;
  intendedReuse: string;
  requestedQuantity: number;
  transportNote: string;
  status: 'requested' | 'accepted';
  createdAt?: unknown;
  updatedAt?: unknown;
}
