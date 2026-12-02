import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { CheckCircle2, LogIn, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  SwapCategory,
  SwapCondition,
  SwapImageKey,
  SwapListing,
  SwapOrder,
  SwapRegistration,
} from '../types';
import {
  cleanMobileInput,
  cleanPincodeInput,
  formatInr,
  MOBILE_REGEX,
  PINCODE_REGEX,
} from '../utils/validators';
import { MediaThumb } from '../components/MediaThumb';
import { LoginContext } from '../components/LoginModal';

interface SmartSwapPageProps {
  user: User | null;
  onRequestLogin: (context: LoginContext) => void;
  openRegistrationSignal?: number;
}

type SwapTab = 'browse' | 'orders' | 'registration';

const SWAP_CATEGORIES: SwapCategory[] = [
  'Bottles & Drinkware',
  'Everyday Clothes',
  'Kitchen & Tiffin',
  'Books & Stationery',
  'Home Smalls',
  'Cables & Accessories',
];

const CONDITIONS: SwapCondition[] = ['Gently Used', 'Well Used', 'Like New'];

const PREVIEW_SWAP_LISTINGS: SwapListing[] = [
  {
    id: 'preview_swap_1',
    sellerId: 'preview',
    sellerName: 'Raghavendra M.',
    title: 'Used Stainless Steel Water Bottle (750 ml)',
    category: 'Bottles & Drinkware',
    condition: 'Well Used',
    priceInr: 65,
    description:
      'Daily-use steel bottle with minor surface scuffs and a tight leak-proof cap. Cleaned and ready for college or office.',
    locality: 'Jayanagar 4th Block',
    city: 'Bengaluru',
    imageKey: 'bottle',
    status: 'available',
    buyerId: '',
    isDemo: true,
  },
  {
    id: 'preview_swap_2',
    sellerId: 'preview',
    sellerName: 'Meenakshi S.',
    title: 'Folded Cotton T-Shirts & Denim Jeans (3 Pieces)',
    category: 'Everyday Clothes',
    condition: 'Gently Used',
    priceInr: 180,
    description:
      'Two casual cotton crew-neck tees (size M) and one blue denim pair (waist 30). Washed, no tears.',
    locality: 'T. Nagar',
    city: 'Chennai',
    imageKey: 'clothes',
    status: 'available',
    buyerId: '',
    isDemo: true,
  },
  {
    id: 'preview_swap_3',
    sellerId: 'preview',
    sellerName: 'Prakash Kulkarni',
    title: '3-Tier Steel Tiffin Box & 2 Pantry Glass Jars',
    category: 'Kitchen & Tiffin',
    condition: 'Well Used',
    priceInr: 110,
    description:
      'Sturdy 3-compartment stainless steel dabba with working side clips plus two clean glass jars.',
    locality: 'Shivaji Nagar',
    city: 'Pune',
    imageKey: 'tiffin',
    status: 'available',
    buyerId: '',
    isDemo: true,
  },
];

function mapCategoryToImage(cat: SwapCategory): SwapImageKey {
  switch (cat) {
    case 'Bottles & Drinkware':
      return 'bottle';
    case 'Everyday Clothes':
      return 'clothes';
    case 'Kitchen & Tiffin':
      return 'tiffin';
    case 'Books & Stationery':
      return 'books';
    case 'Cables & Accessories':
      return 'cables';
    default:
      return 'smalls';
  }
}

export function SmartSwapPage({
  user,
  onRequestLogin,
  openRegistrationSignal,
}: SmartSwapPageProps) {
  const [activeTab, setActiveTab] = useState<SwapTab>('browse');
  const [registration, setRegistration] = useState<SwapRegistration | null>(null);
  const [regLoaded, setRegLoaded] = useState(false);

  const [listings, setListings] = useState<SwapListing[]>([]);
  const [listingsLoaded, setListingsLoaded] = useState(false);
  const [myListings, setMyListings] = useState<SwapListing[]>([]);
  const [ordersAsBuyer, setOrdersAsBuyer] = useState<SwapOrder[]>([]);
  const [ordersAsSeller, setOrdersAsSeller] = useState<SwapOrder[]>([]);

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showSellForm, setShowSellForm] = useState(false);
  const [orderingItem, setOrderingItem] = useState<SwapListing | null>(null);

  // Registration form
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [mobileNumber, setMobileNumber] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [pincode, setPincode] = useState('');
  const [personalDetails, setPersonalDetails] = useState('');

  // Sell item form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<SwapCategory>('Bottles & Drinkware');
  const [condition, setCondition] = useState<SwapCondition>('Gently Used');
  const [priceInr, setPriceInr] = useState('65');
  const [description, setDescription] = useState('');
  const [sellLocality, setSellLocality] = useState('');
  const [sellCity, setSellCity] = useState('');

  // Order confirmation form (address + personal details)
  const [orderBuyerName, setOrderBuyerName] = useState('');
  const [orderMobile, setOrderMobile] = useState('');
  const [orderAddress, setOrderAddress] = useState('');
  const [orderPincode, setOrderPincode] = useState('');
  const [orderPersonalNote, setOrderPersonalNote] = useState('');

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const autoSeededRef = useRef(false);

  useEffect(() => {
    if (openRegistrationSignal && openRegistrationSignal > 0 && user) {
      setActiveTab('registration');
    }
  }, [openRegistrationSignal, user]);

  useEffect(() => {
    if (user?.displayName && !fullName) {
      setFullName(user.displayName);
    }
  }, [user, fullName]);

  // Publicly listen to available Smart Swap items
  useEffect(() => {
    const q = query(
      collection(db, 'swapListings'),
      where('status', '==', 'available')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setListings(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SwapListing, 'id'>),
          }))
        );
        setListingsLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'swapListings');
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) {
      setRegistration(null);
      setRegLoaded(false);
      setMyListings([]);
      setOrdersAsBuyer([]);
      setOrdersAsSeller([]);
      if (activeTab !== 'browse') setActiveTab('browse');
      return;
    }

    const regRef = doc(db, 'swapRegistrations', user.uid);
    const unsubReg = onSnapshot(
      regRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SwapRegistration;
          setRegistration(data);
          setFullName(data.fullName);
          setMobileNumber(data.mobileNumber);
          setAddressLine(data.addressLine);
          setLocality(data.locality);
          setCity(data.city);
          setPincode(data.pincode);
          setPersonalDetails(data.personalDetails);
          setSellLocality(data.locality);
          setSellCity(data.city);
          setOrderBuyerName(data.fullName);
          setOrderMobile(data.mobileNumber);
          setOrderAddress(`${data.addressLine}, ${data.locality}, ${data.city}`);
          setOrderPincode(data.pincode);
        } else {
          setRegistration(null);
        }
        setRegLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `swapRegistrations/${user.uid}`);
      }
    );

    const unsubMine = onSnapshot(
      query(collection(db, 'swapListings'), where('sellerId', '==', user.uid)),
      (snap) => {
        setMyListings(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SwapListing, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'swapListings/mine');
      }
    );

    const unsubBuyer = onSnapshot(
      query(collection(db, 'swapOrders'), where('buyerId', '==', user.uid)),
      (snap) => {
        setOrdersAsBuyer(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SwapOrder, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'swapOrders/buyer');
      }
    );

    const unsubSeller = onSnapshot(
      query(collection(db, 'swapOrders'), where('sellerId', '==', user.uid)),
      (snap) => {
        setOrdersAsSeller(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SwapOrder, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'swapOrders/seller');
      }
    );

    return () => {
      unsubReg();
      unsubMine();
      unsubBuyer();
      unsubSeller();
    };
  }, [user, activeTab]);

  useEffect(() => {
    if (
      user &&
      user.emailVerified &&
      listingsLoaded &&
      listings.length === 0 &&
      !autoSeededRef.current &&
      !sessionStorage.getItem('earthsync_seeded_swap')
    ) {
      autoSeededRef.current = true;
      sessionStorage.setItem('earthsync_seeded_swap', '1');
      handleLoadSampleGoods(true);
    }
  }, [user, listingsLoaded, listings.length]);

  const handleSaveRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (fullName.trim().length < 2) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!MOBILE_REGEX.test(mobileNumber)) {
      setErrorMessage('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    if (addressLine.trim().length < 5 || locality.trim().length < 2 || city.trim().length < 2) {
      setErrorMessage('Please enter your complete street address, locality, and city.');
      return;
    }
    if (!PINCODE_REGEX.test(pincode)) {
      setErrorMessage('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    if (personalDetails.trim().length < 3) {
      setErrorMessage('Please add brief personal details (e.g. occupation / preferred pickup window).');
      return;
    }

    setSubmitting(true);
    try {
      const regRef = doc(db, 'swapRegistrations', user.uid);
      const data = {
        uid: user.uid,
        fullName: fullName.trim().slice(0, 100),
        mobileNumber,
        addressLine: addressLine.trim().slice(0, 220),
        locality: locality.trim().slice(0, 100),
        city: city.trim().slice(0, 80),
        pincode,
        personalDetails: personalDetails.trim().slice(0, 250),
      };

      if (registration) {
        await updateDoc(regRef, {
          ...data,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(regRef, {
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setStatusMessage('Smart Swap registration saved with mobile number and address.');
      setActiveTab('browse');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `swapRegistrations/${user.uid}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePostItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (!registration) {
      setErrorMessage('Please register with your mobile number, address, and personal details before selling.');
      setActiveTab('registration');
      return;
    }

    const numericPrice = Number.parseFloat(priceInr);
    if (title.trim().length < 3 || Number.isNaN(numericPrice) || numericPrice < 1) {
      setErrorMessage('Enter a valid product title and price in ₹ (minimum ₹1).');
      return;
    }
    if (description.trim().length < 5) {
      setErrorMessage('Please describe the honest condition and wear of your used item.');
      return;
    }

    setSubmitting(true);
    try {
      const listingId = `swap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'swapListings', listingId), {
        sellerId: user.uid,
        sellerName: registration.fullName.slice(0, 100),
        title: title.trim().slice(0, 120),
        category,
        condition,
        priceInr: Math.round(numericPrice),
        description: description.trim().slice(0, 400),
        locality: (sellLocality || registration.locality).trim().slice(0, 100),
        city: (sellCity || registration.city).trim().slice(0, 80),
        imageKey: mapCategoryToImage(category),
        status: 'available',
        buyerId: '',
        isDemo: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setTitle('');
      setDescription('');
      setShowSellForm(false);
      setStatusMessage('Your pre-owned item is now listed on Smart Swap.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'swapListings');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !orderingItem) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (!registration) {
      setErrorMessage('Register your mobile number and address before placing an order.');
      setActiveTab('registration');
      return;
    }
    if (orderBuyerName.trim().length < 2 || !MOBILE_REGEX.test(orderMobile)) {
      setErrorMessage('Please confirm a valid full name and 10-digit Indian mobile number.');
      return;
    }
    if (orderAddress.trim().length < 5 || !PINCODE_REGEX.test(orderPincode)) {
      setErrorMessage('Please confirm a complete delivery address and 6-digit PIN code.');
      return;
    }

    setSubmitting(true);
    try {
      const orderId = `order_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const batch = writeBatch(db);

      batch.set(doc(db, 'swapOrders', orderId), {
        listingId: orderingItem.id,
        itemTitle: orderingItem.title,
        priceInr: orderingItem.priceInr,
        sellerId: orderingItem.sellerId,
        sellerName: orderingItem.sellerName,
        buyerId: user.uid,
        buyerName: orderBuyerName.trim().slice(0, 100),
        buyerMobile: orderMobile,
        deliveryAddress: orderAddress.trim().slice(0, 250),
        pincode: orderPincode,
        personalNote:
          orderPersonalNote.trim().slice(0, 250) ||
          registration.personalDetails.slice(0, 250),
        status: 'confirmed',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'swapListings', orderingItem.id), {
        status: 'ordered',
        buyerId: user.uid,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setOrderingItem(null);
      setOrderPersonalNote('');
      setStatusMessage('Order confirmed! Check My Orders & Listings for handover details.');
      setActiveTab('orders');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `swapOrders/${orderingItem.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteOrder = async (order: SwapOrder) => {
    try {
      await updateDoc(doc(db, 'swapOrders', order.id), {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
      setStatusMessage('Order marked as completed.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `swapOrders/${order.id}`);
    }
  };

  const handleDeleteListing = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'swapListings', id));
      setStatusMessage('Listing removed.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `swapListings/${id}`);
    }
  };

  const handleLoadSampleGoods = async (silent = false) => {
    if (!user) return;
    if (!silent) setSubmitting(true);
    setErrorMessage(null);
    try {
      const batch = writeBatch(db);
      const ts = Date.now();

      batch.set(doc(db, 'swapListings', `sample_swap_${ts}_1`), {
        sellerId: user.uid,
        sellerName: 'Raghavendra M.',
        title: 'Used Stainless Steel Water Bottle (750 ml)',
        category: 'Bottles & Drinkware',
        condition: 'Well Used',
        priceInr: 65,
        description:
          'Daily-use steel bottle with minor surface scuffs and a tight leak-proof cap. Cleaned and ready for college or office.',
        locality: 'Jayanagar 4th Block',
        city: 'Bengaluru',
        imageKey: 'bottle',
        status: 'available',
        buyerId: '',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'swapListings', `sample_swap_${ts}_2`), {
        sellerId: user.uid,
        sellerName: 'Meenakshi S.',
        title: 'Folded Cotton T-Shirts & Denim Jeans (3 Pieces)',
        category: 'Everyday Clothes',
        condition: 'Gently Used',
        priceInr: 180,
        description:
          'Two casual cotton crew-neck tees (size M) and one blue denim pair (waist 30). Washed, no tears.',
        locality: 'T. Nagar',
        city: 'Chennai',
        imageKey: 'clothes',
        status: 'available',
        buyerId: '',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'swapListings', `sample_swap_${ts}_3`), {
        sellerId: user.uid,
        sellerName: 'Prakash Kulkarni',
        title: '3-Tier Steel Tiffin Box & 2 Pantry Glass Jars',
        category: 'Kitchen & Tiffin',
        condition: 'Well Used',
        priceInr: 110,
        description:
          'Sturdy 3-compartment stainless steel dabba with working side clips plus two clean glass jars.',
        locality: 'Shivaji Nagar',
        city: 'Pune',
        imageKey: 'tiffin',
        status: 'available',
        buyerId: '',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      if (!silent) setStatusMessage('Sample everyday used products loaded in INR.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'swapListings/sample');
    } finally {
      if (!silent) setSubmitting(false);
    }
  };

  const visibleSource =
    listings.length > 0 ? listings : !user ? PREVIEW_SWAP_LISTINGS : [];

  const filteredListings = visibleSource.filter((item) =>
    categoryFilter === 'All' ? true : item.category === categoryFilter
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Page Header & Tabs */}
      <div className="bg-gradient-to-r from-[#78350F] via-[#92400E] to-[#B45309] text-white rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-amber-200 mb-2">
            Affordable Pre-Owned Everyday Goods in ₹ (INR)
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight text-balance">
            Smart Swap
          </h1>
          <p className="text-sm text-amber-100/90 mt-2 max-w-2xl">
            Browse small everyday pre-owned items openly in ₹—used water bottles, cotton clothes, and tiffins. Log in and register your mobile number, address, and personal details when buying or selling.
          </p>
        </div>

        {user && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-white/10 border border-white/20 rounded-lg shrink-0 backdrop-blur-xs">
            {(
              [
                { id: 'browse', label: 'Browse Items' },
                { id: 'orders', label: 'My Orders & Listings' },
                { id: 'registration', label: 'My Registration' },
              ] as { id: SwapTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-[#92400E] shadow-xs'
                    : 'text-amber-100 hover:text-white hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Single Login Bar Visible Before Logging In */}
      {!user && (
        <div className="mt-6 bg-white border border-amber-200 rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-all">
          <div className="h-1.5 bg-[#D97706]" />
          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-neutral-900">
                Smart Swap Login
              </p>
              <p className="text-xs text-neutral-600 mt-1">
                Viewing items is open to everyone. Log in or sign up when you are ready to order or sell an item with your mobile number and address.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onRequestLogin({
                  targetPage: 'smart-swap',
                  openRegistration: true,
                  title: 'Smart Swap Login',
                  subtitle:
                    'Log in or sign up with your mobile number, address, and personal details to order or list used items.',
                })
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#B45309] rounded-lg hover:bg-[#92400E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Smart Swap Login
            </button>
          </div>
        </div>
      )}

      {/* Feedback Alerts */}
      {statusMessage && (
        <div className="mt-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-emerald-900">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#14532D]" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-medium text-emerald-800 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800"
        >
          {errorMessage}
        </div>
      )}

      {/* Registration Prompt */}
      {user && regLoaded && !registration && activeTab !== 'registration' && (
        <div className="mt-6 bg-amber-50/70 border border-amber-200 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-amber-950">
              Register Mobile & Address for Smart Swap
            </p>
            <p className="text-xs text-amber-900/80 mt-1">
              To buy or sell used items, please register your 10-digit mobile number, delivery/pickup address, PIN code, and personal details.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('registration')}
            className="px-4 py-2.5 text-xs font-medium text-white bg-[#B45309] rounded-lg hover:bg-[#92400E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Register Details
          </button>
        </div>
      )}

      {/* TAB 1: BROWSE ITEMS (Accessible without login) */}
      {activeTab === 'browse' && (
        <div className="mt-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-amber-50/70 border border-amber-200/80 rounded-lg">
              {['All', ...SWAP_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-[#B45309] text-white shadow-xs'
                      : 'text-amber-900/80 hover:text-amber-950 hover:bg-amber-100/60'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onRequestLogin({
                    targetPage: 'smart-swap',
                    openRegistration: true,
                    title: 'Smart Swap Login to Sell',
                    subtitle:
                      'Log in or sign up with your mobile number and address to sell a pre-owned item.',
                  });
                } else if (!registration) {
                  setActiveTab('registration');
                } else {
                  setShowSellForm((prev) => !prev);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#B45309] rounded-lg hover:bg-[#92400E] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              {showSellForm ? 'Close Form' : 'Sell Used Item'}
            </button>
          </div>

          {/* Sell Used Item Form */}
          {user && showSellForm && registration && (
            <form
              onSubmit={handlePostItem}
              className="mb-8 bg-white border border-neutral-200 rounded-xl p-6 sm:p-8"
            >
              <div className="pb-4 mb-6 border-b border-neutral-200">
                <h2 className="font-display text-lg font-semibold text-neutral-900">
                  List a Pre-Owned Item
                </h2>
                <p className="text-xs text-neutral-600 mt-0.5">
                  Seller: {registration.fullName} · Mobile +91{' '}
                  <span className="font-mono-tabular">{registration.mobileNumber}</span> · Pickup from{' '}
                  {registration.locality}, {registration.city} ({registration.pincode})
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Item Name
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Used Milton Steel Bottle 500ml"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SwapCategory)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  >
                    {SWAP_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Condition
                  </label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as SwapCondition)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Price in Indian Rupees (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    required
                    value={priceInr}
                    onChange={(e) => setPriceInr(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Locality
                  </label>
                  <input
                    type="text"
                    required
                    value={sellLocality}
                    onChange={(e) => setSellLocality(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={sellCity}
                    onChange={(e) => setSellCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Honest Description & Wear Details
                  </label>
                  <input
                    type="text"
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Mention exact size, age, scratches, or missing accessories honestly."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowSellForm(false)}
                  className="px-4 py-2.5 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Listing...' : 'Post Item'}
                </button>
              </div>
            </form>
          )}

          {/* Order Verification Drawer/Form */}
          {user && orderingItem && (
            <form
              onSubmit={handlePlaceOrder}
              className="mb-8 bg-white border border-neutral-200 rounded-xl p-6 sm:p-8"
            >
              <div className="pb-4 mb-5 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-semibold text-neutral-900">
                    Confirm Order: {orderingItem.title}
                  </h3>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    Seller: {orderingItem.sellerName} · {orderingItem.locality}, {orderingItem.city}
                  </p>
                </div>
                <span className="font-mono-tabular text-lg font-semibold text-[#14532D]">
                  {formatInr(orderingItem.priceInr)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Buyer Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={orderBuyerName}
                    onChange={(e) => setOrderBuyerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Mobile Number (+91)
                  </label>
                  <input
                    type="tel"
                    required
                    value={orderMobile}
                    onChange={(e) => setOrderMobile(cleanMobileInput(e.target.value))}
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    6-Digit PIN Code
                  </label>
                  <input
                    type="text"
                    required
                    value={orderPincode}
                    onChange={(e) => setOrderPincode(cleanPincodeInput(e.target.value))}
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Complete Delivery Address
                  </label>
                  <input
                    type="text"
                    required
                    value={orderAddress}
                    onChange={(e) => setOrderAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Personal Delivery / Pickup Note
                  </label>
                  <input
                    type="text"
                    value={orderPersonalNote}
                    onChange={(e) => setOrderPersonalNote(e.target.value)}
                    placeholder="e.g. Call after 6 PM, Cash on Pickup"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setOrderingItem(null)}
                  className="px-4 py-2 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Confirming Order...' : `Confirm Order (${formatInr(orderingItem.priceInr)})`}
                </button>
              </div>
            </form>
          )}

          {/* Product Grid */}
          {filteredListings.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center">
              <p className="text-base font-medium text-neutral-900 mb-2">
                No used items listed yet
              </p>
              <p className="text-sm text-neutral-600 max-w-md mx-auto mb-6">
                List a small everyday pre-owned item in ₹ or load realistic sample listings.
              </p>
              {user && (
                <button
                  type="button"
                  onClick={() => handleLoadSampleGoods(false)}
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Load Sample Used Products
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredListings.map((item) => {
                const isOwnReal = user && item.sellerId === user.uid && !item.isDemo;
                return (
                  <article
                    key={item.id}
                    className="bg-white border border-amber-200/80 rounded-xl overflow-hidden flex flex-col shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-amber-300 transition-all duration-200"
                  >
                    <div className="h-1.5 bg-[#D97706]" />
                    <div className="aspect-[4/3] bg-amber-50 border-b border-amber-100">
                      <MediaThumb
                        kind={item.imageKey}
                        alt={item.title}
                        label={item.category}
                      />
                    </div>
                    <div className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-xs font-medium text-amber-900/75">
                            {item.category} · {item.condition}
                          </span>
                          <span className="font-mono-tabular text-base font-semibold text-[#B45309]">
                            {formatInr(item.priceInr)}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-semibold text-neutral-900 mb-2">
                          {item.title}
                        </h3>
                        <p className="text-xs text-neutral-600 leading-relaxed mb-4">
                          {item.description}
                        </p>
                        <div className="pt-3 border-t border-amber-100/80 text-xs text-neutral-600 flex items-center justify-between gap-2">
                          <span>Seller: {item.sellerName}</span>
                          <span className="text-neutral-500">
                            {item.locality}, {item.city}
                          </span>
                        </div>
                      </div>

                      <div className="mt-5 pt-4 border-t border-amber-100/80">
                        {isOwnReal ? (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-neutral-500">
                              Your active listing
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteListing(item.id)}
                              aria-label="Delete item"
                              className="p-2 text-neutral-500 hover:text-red-700 rounded-lg border border-neutral-200 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (!user) {
                                onRequestLogin({
                                  targetPage: 'smart-swap',
                                  openRegistration: true,
                                  title: 'Log In to Buy on Smart Swap',
                                  subtitle:
                                    'Log in or sign up with your mobile number and address to purchase this item.',
                                });
                              } else if (!registration) {
                                setActiveTab('registration');
                              } else {
                                setOrderingItem(item);
                              }
                            }}
                            className="w-full px-4 py-2.5 text-xs font-medium text-white bg-[#B45309] rounded-lg hover:bg-[#92400E] transition-colors cursor-pointer"
                          >
                            {!user
                              ? `Order Item · ${formatInr(item.priceInr)}`
                              : registration
                              ? `Order Item · ${formatInr(item.priceInr)}`
                              : 'Register Mobile & Address to Order'}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MY ORDERS & LISTINGS */}
      {user && activeTab === 'orders' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-neutral-900 mb-4">
              Items You Ordered
            </h2>
            {ordersAsBuyer.length === 0 ? (
              <p className="text-sm text-neutral-500">
                You have not ordered any Smart Swap items yet.
              </p>
            ) : (
              <div className="space-y-4">
                {ordersAsBuyer.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-semibold text-neutral-900">
                        {order.itemTitle}
                      </span>
                      <span className="font-mono-tabular text-sm font-semibold text-[#14532D]">
                        {formatInr(order.priceInr)}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600">
                      Seller: {order.sellerName} · Status:{' '}
                      <span className="font-medium text-neutral-900">
                        {order.status === 'completed' ? 'Completed' : 'Confirmed'}
                      </span>
                    </p>
                    <p className="text-xs text-neutral-600 mt-1">
                      Delivery to: {order.deliveryAddress} ({order.pincode}) · +91{' '}
                      <span className="font-mono-tabular">{order.buyerMobile}</span>
                    </p>
                    {order.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => handleCompleteOrder(order)}
                        className="mt-3 px-3.5 py-1.5 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer"
                      >
                        Mark Received
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-neutral-900 mb-4">
              Your Listed Items & Incoming Orders
            </h2>
            {ordersAsSeller.length === 0 && myListings.length === 0 ? (
              <p className="text-sm text-neutral-500">
                You have not listed any used items yet.
              </p>
            ) : (
              <div className="space-y-4">
                {ordersAsSeller.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-semibold text-neutral-900">
                        {order.itemTitle}
                      </span>
                      <span className="font-mono-tabular text-sm font-semibold text-[#14532D]">
                        {formatInr(order.priceInr)}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600">
                      Buyer: {order.buyerName} · Mobile:{' '}
                      <span className="font-mono-tabular">+91 {order.buyerMobile}</span>
                    </p>
                    <p className="text-xs text-neutral-600 mt-1">
                      Address: {order.deliveryAddress} ({order.pincode}) · Note: {order.personalNote}
                    </p>
                    {order.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => handleCompleteOrder(order)}
                        className="mt-3 px-3.5 py-1.5 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer"
                      >
                        Mark Handover Complete
                      </button>
                    )}
                  </div>
                ))}
                {myListings
                  .filter((l) => l.status === 'available' && !l.isDemo)
                  .map((l) => (
                    <div
                      key={l.id}
                      className="p-4 border border-neutral-200 rounded-lg flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-medium text-neutral-900">
                          {l.title}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {formatInr(l.priceInr)} · {l.condition} · Available
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteListing(l.id)}
                        className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: REGISTRATION */}
      {user && activeTab === 'registration' && (
        <div className="mt-8 max-w-3xl">
          <form
            onSubmit={handleSaveRegistration}
            className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-8"
          >
            <div className="flex items-start gap-3 pb-6 mb-6 border-b border-neutral-200">
              <ShoppingBag className="w-5 h-5 text-[#14532D] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-xl font-semibold text-neutral-900">
                  Smart Swap Personal & Address Registration
                </h2>
                <p className="text-xs text-neutral-600 mt-1">
                  Required for both buyers and sellers so every local swap has verified mobile contact, pickup/delivery address, and personal details.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Indian Mobile Number (+91)
                </label>
                <input
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(cleanMobileInput(e.target.value))}
                  placeholder="10-digit mobile e.g. 9876543210"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  House / Flat / Street Address
                </label>
                <input
                  type="text"
                  required
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder="Flat 204, 2nd Cross, Near Metro Station"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Locality / Area
                </label>
                <input
                  type="text"
                  required
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g. Koramangala 4th Block"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    PIN Code
                  </label>
                  <input
                    type="text"
                    required
                    value={pincode}
                    onChange={(e) => setPincode(cleanPincodeInput(e.target.value))}
                    placeholder="560034"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Personal Details (Occupation / Preferred Handover Window)
                </label>
                <input
                  type="text"
                  required
                  value={personalDetails}
                  onChange={(e) => setPersonalDetails(e.target.value)}
                  placeholder="e.g. Engineering student at RVCE, available evenings 5–8 PM"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 text-sm font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Saving Details...' : 'Save Registration'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
