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
import { CheckCircle2, LogIn, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  FoodCategory,
  FoodClaim,
  FoodImageKey,
  FoodListing,
  FoodRegistration,
  FoodRole,
  IdentityType,
  ReceiverType,
} from '../types';
import {
  cleanFssaiInput,
  cleanMobileInput,
  FSSAI_REGEX,
  MOBILE_REGEX,
} from '../utils/validators';
import { MediaThumb } from '../components/MediaThumb';
import { LoginContext } from '../components/LoginModal';

interface FoodSharingPageProps {
  user: User | null;
  onRequestLogin: (context: LoginContext) => void;
  preferredRole?: FoodRole;
  openRegistrationSignal?: number;
}

type FoodTab = 'browse' | 'activity' | 'registration';

const CATEGORIES: FoodCategory[] = [
  'Cooked Meals',
  'Packaged Staples',
  'Bakery & Dry',
  'Fresh Produce',
];

const IDENTITY_TYPES: IdentityType[] = [
  'Aadhaar Last 4',
  'PAN',
  'Voter ID',
  'Passport',
];

const PREVIEW_FOOD_LISTINGS: FoodListing[] = [
  {
    id: 'preview_food_1',
    donorId: 'preview',
    donorOrgName: 'Annapurna Community Kitchen',
    fssaiId: '11223344556677',
    foodTitle: 'Steamed Veg Rice & Yellow Dal Trays',
    category: 'Cooked Meals',
    servings: 65,
    preparedAtLabel: 'Today, 1:00 PM',
    bestBeforeLabel: 'Today, 7:00 PM',
    hygieneNote: 'Sealed in sanitized SS 304 gastronorm containers at 68°C.',
    locality: 'Indiranagar 100ft Road',
    city: 'Bengaluru',
    imageKey: 'meals',
    status: 'available',
    claimedByUid: '',
    claimedByOrgName: '',
    isDemo: true,
  },
  {
    id: 'preview_food_2',
    donorId: 'preview',
    donorOrgName: 'Deccan Grains & Bakery Co.',
    fssaiId: '21520180004912',
    foodTitle: 'Unopened Whole Wheat Bread & Rusk Packs',
    category: 'Bakery & Dry',
    servings: 45,
    preparedAtLabel: 'Morning Batch',
    bestBeforeLabel: '48 Hours',
    hygieneNote: 'Factory-sealed food-grade packs stored on dry clean racks.',
    locality: 'Kothrud Industrial Estate',
    city: 'Pune',
    imageKey: 'bakery',
    status: 'available',
    claimedByUid: '',
    claimedByOrgName: '',
    isDemo: true,
  },
];

export function FoodSharingPage({
  user,
  onRequestLogin,
  preferredRole,
  openRegistrationSignal,
}: FoodSharingPageProps) {
  const [activeTab, setActiveTab] = useState<FoodTab>('browse');
  const [registration, setRegistration] = useState<FoodRegistration | null>(null);
  const [regLoaded, setRegLoaded] = useState(false);

  const [listings, setListings] = useState<FoodListing[]>([]);
  const [listingsLoaded, setListingsLoaded] = useState(false);
  const [myListings, setMyListings] = useState<FoodListing[]>([]);
  const [claimsAsDonor, setClaimsAsDonor] = useState<FoodClaim[]>([]);
  const [claimsAsReceiver, setClaimsAsReceiver] = useState<FoodClaim[]>([]);

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showPostForm, setShowPostForm] = useState(false);
  const [claimingListing, setClaimingListing] = useState<FoodListing | null>(null);
  const [pickupNotes, setPickupNotes] = useState('');

  // Registration form state
  const [role, setRole] = useState<FoodRole>(preferredRole || 'donor');
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [orgName, setOrgName] = useState('');
  const [receiverType, setReceiverType] = useState<'NGO' | 'Orphanage'>('NGO');
  const [ngoRegId, setNgoRegId] = useState('');
  const [fssaiId, setFssaiId] = useState('');
  const [identityType, setIdentityType] = useState<IdentityType>('Aadhaar Last 4');
  const [identityNumber, setIdentityNumber] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Bengaluru');

  // Post food batch state
  const [foodTitle, setFoodTitle] = useState('');
  const [foodCategory, setFoodCategory] = useState<FoodCategory>('Cooked Meals');
  const [servings, setServings] = useState('40');
  const [preparedAtLabel, setPreparedAtLabel] = useState('Today, 12:30 PM');
  const [bestBeforeLabel, setBestBeforeLabel] = useState('Today, 6:30 PM');
  const [hygieneNote, setHygieneNote] = useState('');
  const [foodLocality, setFoodLocality] = useState('');
  const [foodCity, setFoodCity] = useState('');
  const [imageKey, setImageKey] = useState<FoodImageKey>('meals');

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const autoSeededRef = useRef(false);

  useEffect(() => {
    if (preferredRole) {
      setRole(preferredRole);
    }
  }, [preferredRole]);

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

  // Publicly listen to available food listings (no login required to view items)
  useEffect(() => {
    const q = query(
      collection(db, 'foodListings'),
      where('status', '==', 'available')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FoodListing, 'id'>),
        }));
        setListings(items);
        setListingsLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'foodListings');
      }
    );
    return () => unsub();
  }, []);

  // Authenticated listeners (registration, user's own listings & private claims)
  useEffect(() => {
    if (!user) {
      setRegistration(null);
      setRegLoaded(false);
      setMyListings([]);
      setClaimsAsDonor([]);
      setClaimsAsReceiver([]);
      if (activeTab !== 'browse') setActiveTab('browse');
      return;
    }

    const regRef = doc(db, 'foodRegistrations', user.uid);
    const unsubReg = onSnapshot(
      regRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as FoodRegistration;
          setRegistration(data);
          setRole(data.role);
          setFullName(data.fullName);
          setOrgName(data.orgName);
          if (data.receiverType === 'NGO' || data.receiverType === 'Orphanage') {
            setReceiverType(data.receiverType);
          }
          setNgoRegId(data.ngoRegId);
          setFssaiId(data.fssaiId);
          setIdentityType(data.identityType);
          setIdentityNumber(data.identityNumber);
          setMobileNumber(data.mobileNumber);
          setAddress(data.address);
          setCity(data.city);
          setFoodCity(data.city);
        } else {
          setRegistration(null);
        }
        setRegLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `foodRegistrations/${user.uid}`);
      }
    );

    const unsubMine = onSnapshot(
      query(collection(db, 'foodListings'), where('donorId', '==', user.uid)),
      (snap) => {
        setMyListings(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FoodListing, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'foodListings/mine');
      }
    );

    const unsubDonorClaims = onSnapshot(
      query(collection(db, 'foodClaims'), where('donorId', '==', user.uid)),
      (snap) => {
        setClaimsAsDonor(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FoodClaim, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'foodClaims/donor');
      }
    );

    const unsubRecClaims = onSnapshot(
      query(collection(db, 'foodClaims'), where('receiverId', '==', user.uid)),
      (snap) => {
        setClaimsAsReceiver(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FoodClaim, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'foodClaims/receiver');
      }
    );

    return () => {
      unsubReg();
      unsubMine();
      unsubDonorClaims();
      unsubRecClaims();
    };
  }, [user, activeTab]);

  // Seed live Firestore sample batches once when a verified user logs in and collection is empty
  useEffect(() => {
    if (
      user &&
      user.emailVerified &&
      listingsLoaded &&
      listings.length === 0 &&
      !autoSeededRef.current &&
      !sessionStorage.getItem('earthsync_seeded_food')
    ) {
      autoSeededRef.current = true;
      sessionStorage.setItem('earthsync_seeded_food', '1');
      handleLoadSampleBatches(true);
    }
  }, [user, listingsLoaded, listings.length]);

  const handleSaveRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (fullName.trim().length < 2 || orgName.trim().length < 2) {
      setErrorMessage('Please enter your full name and organization or kitchen name.');
      return;
    }
    if (identityNumber.trim().length < 4) {
      setErrorMessage('Please provide a valid identity proof number (at least 4 characters).');
      return;
    }
    if (!MOBILE_REGEX.test(mobileNumber)) {
      setErrorMessage('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    if (role === 'donor' && !FSSAI_REGEX.test(fssaiId)) {
      setErrorMessage('Donors must enter a valid 14-digit FSSAI Registration / License ID.');
      return;
    }
    if (role === 'receiver' && ngoRegId.trim().length < 3) {
      setErrorMessage('Registered NGOs and Orphanages must provide their Darpan / Trust Registration ID.');
      return;
    }
    if (address.trim().length < 5 || city.trim().length < 2) {
      setErrorMessage('Please enter a complete pickup or delivery address and city.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        role,
        fullName: fullName.trim().slice(0, 100),
        orgName: orgName.trim().slice(0, 120),
        receiverType: (role === 'receiver' ? receiverType : 'None') as ReceiverType,
        ngoRegId: role === 'receiver' ? ngoRegId.trim().slice(0, 60) : '',
        fssaiId: role === 'donor' ? fssaiId.trim() : '',
        identityType,
        identityNumber: identityNumber.trim().slice(0, 30),
        mobileNumber,
        address: address.trim().slice(0, 250),
        city: city.trim().slice(0, 80),
        createdAt: registration?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const regRef = doc(db, 'foodRegistrations', user.uid);
      if (registration) {
        await updateDoc(regRef, {
          role: payload.role,
          fullName: payload.fullName,
          orgName: payload.orgName,
          receiverType: payload.receiverType,
          ngoRegId: payload.ngoRegId,
          fssaiId: payload.fssaiId,
          identityType: payload.identityType,
          identityNumber: payload.identityNumber,
          mobileNumber: payload.mobileNumber,
          address: payload.address,
          city: payload.city,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(regRef, payload);
      }

      setStatusMessage(
        role === 'donor'
          ? 'Donor registration saved with verified FSSAI ID and mobile number.'
          : `${receiverType} registration saved. You can now claim verified surplus food batches.`
      );
      setActiveTab('browse');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `foodRegistrations/${user.uid}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePostFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (!registration || registration.role !== 'donor') {
      setErrorMessage('Only registered Food Donors with an FSSAI ID can publish food batches.');
      return;
    }

    const parsedServings = Number.parseInt(servings, 10);
    if (foodTitle.trim().length < 3 || Number.isNaN(parsedServings) || parsedServings < 1) {
      setErrorMessage('Enter a descriptive food title and valid servings count.');
      return;
    }
    if (hygieneNote.trim().length < 5 || foodLocality.trim().length < 2) {
      setErrorMessage('Provide food hygiene storage notes and pickup locality.');
      return;
    }

    setSubmitting(true);
    try {
      const listingId = `food_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'foodListings', listingId), {
        donorId: user.uid,
        donorOrgName: registration.orgName.slice(0, 120),
        fssaiId: registration.fssaiId,
        foodTitle: foodTitle.trim().slice(0, 120),
        category: foodCategory,
        servings: parsedServings,
        preparedAtLabel: preparedAtLabel.trim().slice(0, 60),
        bestBeforeLabel: bestBeforeLabel.trim().slice(0, 60),
        hygieneNote: hygieneNote.trim().slice(0, 300),
        locality: foodLocality.trim().slice(0, 100),
        city: (foodCity || registration.city).trim().slice(0, 80),
        imageKey,
        status: 'available',
        claimedByUid: '',
        claimedByOrgName: '',
        isDemo: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setFoodTitle('');
      setHygieneNote('');
      setFoodLocality('');
      setShowPostForm(false);
      setStatusMessage('Surplus food batch published with your FSSAI ID.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'foodListings');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !claimingListing) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (!registration || registration.role !== 'receiver') {
      setErrorMessage('Only registered NGOs or Orphanages can claim food batches.');
      return;
    }

    setSubmitting(true);
    try {
      const claimId = `claim_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const batch = writeBatch(db);

      batch.set(doc(db, 'foodClaims', claimId), {
        listingId: claimingListing.id,
        foodTitle: claimingListing.foodTitle,
        donorId: claimingListing.donorId,
        donorOrgName: claimingListing.donorOrgName,
        fssaiId: claimingListing.fssaiId,
        receiverId: user.uid,
        receiverOrgName: registration.orgName,
        receiverType: registration.receiverType === 'Orphanage' ? 'Orphanage' : 'NGO',
        ngoRegId: registration.ngoRegId,
        receiverMobile: registration.mobileNumber,
        pickupAddress: `${claimingListing.locality}, ${claimingListing.city}`,
        pickupNotes: pickupNotes.trim().slice(0, 250) || 'Arriving with insulated food carriers.',
        status: 'pending_pickup',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'foodListings', claimingListing.id), {
        status: 'claimed',
        claimedByUid: user.uid,
        claimedByOrgName: registration.orgName,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setClaimingListing(null);
      setPickupNotes('');
      setStatusMessage('Food batch claimed. Check My Activity & Claims for handoff details.');
      setActiveTab('activity');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `foodClaims/${claimingListing.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteClaim = async (claim: FoodClaim) => {
    try {
      await updateDoc(doc(db, 'foodClaims', claim.id), {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
      setStatusMessage('Food pickup marked as completed.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `foodClaims/${claim.id}`);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    try {
      await deleteDoc(doc(db, 'foodListings', listingId));
      setStatusMessage('Food listing removed.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `foodListings/${listingId}`);
    }
  };

  const handleLoadSampleBatches = async (silent = false) => {
    if (!user) return;
    if (!silent) setSubmitting(true);
    setErrorMessage(null);
    try {
      const batch = writeBatch(db);
      const id1 = `sample_food_${Date.now()}_1`;
      const id2 = `sample_food_${Date.now()}_2`;

      batch.set(doc(db, 'foodListings', id1), {
        donorId: user.uid,
        donorOrgName: 'Annapurna Community Kitchen',
        fssaiId: '11223344556677',
        foodTitle: 'Steamed Veg Rice & Yellow Dal Trays',
        category: 'Cooked Meals',
        servings: 65,
        preparedAtLabel: 'Today, 1:00 PM',
        bestBeforeLabel: 'Today, 7:00 PM',
        hygieneNote: 'Sealed in sanitized SS 304 gastronorm containers at 68°C.',
        locality: 'Indiranagar 100ft Road',
        city: 'Bengaluru',
        imageKey: 'meals',
        status: 'available',
        claimedByUid: '',
        claimedByOrgName: '',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'foodListings', id2), {
        donorId: user.uid,
        donorOrgName: 'Deccan Grains & Bakery Co.',
        fssaiId: '21520180004912',
        foodTitle: 'Unopened Whole Wheat Bread & Rusk Packs',
        category: 'Bakery & Dry',
        servings: 45,
        preparedAtLabel: 'Morning Batch',
        bestBeforeLabel: '48 Hours',
        hygieneNote: 'Factory-sealed food-grade packs stored on dry clean racks.',
        locality: 'Kothrud Industrial Estate',
        city: 'Pune',
        imageKey: 'bakery',
        status: 'available',
        claimedByUid: '',
        claimedByOrgName: '',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      if (!silent) setStatusMessage('Sample FSSAI-verified food batches added.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'foodListings/sample');
    } finally {
      if (!silent) setSubmitting(false);
    }
  };

  const visibleSource =
    listings.length > 0 ? listings : !user ? PREVIEW_FOOD_LISTINGS : [];

  const filteredListings = visibleSource.filter((item) =>
    categoryFilter === 'All' ? true : item.category === categoryFilter
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Page Header & Tabs */}
      <div className="bg-gradient-to-r from-[#0B2918] via-[#124026] to-[#15803D] text-white rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-emerald-200 mb-2">
            FSSAI-Verified Surplus Food Exchange
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight text-balance">
            Food Sharing
          </h1>
          <p className="text-sm text-emerald-100/90 mt-2 max-w-2xl">
            Browse available surplus food batches openly. Registered Food Donors (with identity, mobile, and 14-digit FSSAI ID) and Receivers (registered NGOs and orphanages) use separate logins when posting or claiming food.
          </p>
        </div>

        {user && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-white/10 border border-white/20 rounded-lg shrink-0 backdrop-blur-xs">
            {(
              [
                { id: 'browse', label: 'Available Food' },
                { id: 'activity', label: 'My Activity & Claims' },
                { id: 'registration', label: 'My Registration' },
              ] as { id: FoodTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-[#14532D] shadow-xs'
                    : 'text-emerald-100 hover:text-white hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Visible Separate Login Options Before Logging In */}
      {!user && (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-emerald-200 rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-all">
            <div className="h-1.5 bg-[#15803D]" />
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-neutral-900">
                  Registered User / Donor Login
                </p>
                <p className="text-xs text-neutral-600 mt-1">
                  Share surplus food with your identity proof, mobile number, and 14-digit FSSAI ID.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onRequestLogin({
                    targetPage: 'food-sharing',
                    foodRole: 'donor',
                    openRegistration: true,
                    title: 'Food Sharing — Donor Login',
                    subtitle:
                      'Log in or sign up as a Registered Food Donor using your 14-digit FSSAI ID and mobile number.',
                  })
                }
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#14532D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Donor Login
              </button>
            </div>
          </div>

          <div className="bg-white border border-teal-200 rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-all">
            <div className="h-1.5 bg-[#0F766E]" />
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-neutral-900">
                  Receiver Login (NGO / Orphanage)
                </p>
                <p className="text-xs text-neutral-600 mt-1">
                  Registered NGOs and orphanages log in here to claim available food batches.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onRequestLogin({
                    targetPage: 'food-sharing',
                    foodRole: 'receiver',
                    openRegistration: true,
                    title: 'Food Sharing — Receiver Login',
                    subtitle:
                      'Log in or sign up as a registered NGO or Orphanage to claim surplus food safely.',
                  })
                }
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Receiver Login
              </button>
            </div>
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

      {/* Registration Prompt Banner if signed in but not registered */}
      {user && regLoaded && !registration && activeTab !== 'registration' && (
        <div className="mt-6 bg-emerald-50/70 border border-emerald-200 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-emerald-950">
              Complete Food Sharing Registration
            </p>
            <p className="text-xs text-emerald-900/80 mt-1">
              Register as a Food Donor (Identity, Mobile, 14-digit FSSAI ID) to share food, or as a registered NGO / Orphanage to claim batches.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('registration')}
            className="px-4 py-2.5 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#14532D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Register Now
          </button>
        </div>
      )}

      {/* TAB 1: BROWSE AVAILABLE FOOD (Accessible without login) */}
      {activeTab === 'browse' && (
        <div className="mt-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-emerald-50/70 border border-emerald-200/80 rounded-lg">
              {['All', ...CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-[#15803D] text-white shadow-xs'
                      : 'text-emerald-900/80 hover:text-emerald-950 hover:bg-emerald-100/60'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              {(!user || registration?.role === 'donor') && (
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onRequestLogin({
                        targetPage: 'food-sharing',
                        foodRole: 'donor',
                        openRegistration: true,
                        title: 'Donor Login Required',
                        subtitle:
                          'Log in or sign up as a Registered Food Donor with your 14-digit FSSAI ID to share food.',
                      });
                    } else {
                      setShowPostForm((prev) => !prev);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#14532D] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  {showPostForm ? 'Close Form' : 'Donate Food Batch'}
                </button>
              )}
            </div>
          </div>

          {/* Post Surplus Food Form */}
          {user && showPostForm && registration?.role === 'donor' && (
            <form
              onSubmit={handlePostFood}
              className="mb-8 bg-white border border-neutral-200 rounded-xl p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-6 border-b border-neutral-200">
                <div>
                  <h2 className="font-display text-lg font-semibold text-neutral-900">
                    Publish Surplus Food Batch
                  </h2>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    Verified Donor: {registration.orgName} · FSSAI ID{' '}
                    <span className="font-mono-tabular font-medium text-neutral-900">
                      {registration.fssaiId}
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Food Item / Meal Name
                  </label>
                  <input
                    type="text"
                    required
                    value={foodTitle}
                    onChange={(e) => setFoodTitle(e.target.value)}
                    placeholder="e.g. Veg Pulao & Raita Trays"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Category
                  </label>
                  <select
                    value={foodCategory}
                    onChange={(e) => {
                      const val = e.target.value as FoodCategory;
                      setFoodCategory(val);
                      setImageKey(
                        val === 'Cooked Meals'
                          ? 'meals'
                          : val === 'Fresh Produce'
                          ? 'produce'
                          : val === 'Bakery & Dry'
                          ? 'bakery'
                          : 'staples'
                      );
                    }}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Estimated Servings
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    required
                    value={servings}
                    onChange={(e) => setServings(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Prepared / Packed Time
                  </label>
                  <input
                    type="text"
                    required
                    value={preparedAtLabel}
                    onChange={(e) => setPreparedAtLabel(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Best Before / Safe Window
                  </label>
                  <input
                    type="text"
                    required
                    value={bestBeforeLabel}
                    onChange={(e) => setBestBeforeLabel(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Pickup Locality & City
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={foodLocality}
                      onChange={(e) => setFoodLocality(e.target.value)}
                      placeholder="Locality"
                      className="w-full px-3 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                    />
                    <input
                      type="text"
                      required
                      value={foodCity}
                      onChange={(e) => setFoodCity(e.target.value)}
                      placeholder="City"
                      className="w-full px-3 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Hygiene & Packaging Verification Note
                  </label>
                  <input
                    type="text"
                    required
                    value={hygieneNote}
                    onChange={(e) => setHygieneNote(e.target.value)}
                    placeholder="e.g. Packed in food-grade stainless steel trays, maintained above 60°C, zero cross-contamination."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowPostForm(false)}
                  className="px-4 py-2.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Publishing...' : 'Publish Food Batch'}
                </button>
              </div>
            </form>
          )}

          {/* Claim Confirmation Drawer/Panel */}
          {user && claimingListing && (
            <form
              onSubmit={handleClaimFood}
              className="mb-8 bg-white border border-neutral-200 rounded-xl p-6"
            >
              <h3 className="font-display text-lg font-semibold text-neutral-900 mb-1">
                Confirm NGO / Orphanage Food Claim
              </h3>
              <p className="text-xs text-neutral-600 mb-4">
                Claiming <span className="font-semibold">{claimingListing.foodTitle}</span> ({claimingListing.servings} servings) from {claimingListing.donorOrgName} (FSSAI:{' '}
                <span className="font-mono-tabular">{claimingListing.fssaiId}</span>).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div className="p-3.5 bg-neutral-50 border border-neutral-200 rounded-lg text-xs text-neutral-700">
                  <span className="font-semibold block text-neutral-900 mb-1">
                    Receiving Organization
                  </span>
                  {registration?.orgName} ({registration?.receiverType}) · Reg ID:{' '}
                  <span className="font-mono-tabular">{registration?.ngoRegId}</span>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Pickup Time & Container Note
                  </label>
                  <input
                    type="text"
                    value={pickupNotes}
                    onChange={(e) => setPickupNotes(e.target.value)}
                    placeholder="e.g. Volunteer arriving in 25 mins with insulated crates"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setClaimingListing(null)}
                  className="px-4 py-2 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Confirming Claim...' : 'Confirm Claim'}
                </button>
              </div>
            </form>
          )}

          {/* Food Grid */}
          {filteredListings.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center">
              <p className="text-base font-medium text-neutral-900 mb-2">
                No available food batches right now
              </p>
              <p className="text-sm text-neutral-600 max-w-md mx-auto mb-6">
                Registered FSSAI donors can post surplus meals, or you can load sample FSSAI-verified batches.
              </p>
              {user && (
                <button
                  type="button"
                  onClick={() => handleLoadSampleBatches(false)}
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Load Sample Verified Food Batches
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredListings.map((item) => {
                const isOwnRealListing = user && item.donorId === user.uid && !item.isDemo;
                const canClaim =
                  user && registration?.role === 'receiver' && !isOwnRealListing;

                return (
                  <article
                    key={item.id}
                    className="bg-white border border-emerald-200/80 rounded-xl overflow-hidden flex flex-col shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-emerald-300 transition-all duration-200"
                  >
                    <div className="h-1.5 bg-[#15803D]" />
                    <div className="aspect-[4/3] bg-emerald-50 border-b border-emerald-100">
                      <MediaThumb
                        kind={item.imageKey}
                        alt={item.foodTitle}
                        label={item.category}
                      />
                    </div>
                    <div className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-emerald-800/80 mb-1.5">
                          <span className="font-medium">{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular font-semibold text-[#15803D]">
                            {item.servings} servings
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-semibold text-neutral-900 mb-2">
                          {item.foodTitle}
                        </h3>
                        <p className="text-xs text-neutral-600 leading-relaxed mb-4">
                          {item.hygieneNote}
                        </p>

                        <div className="space-y-1.5 pt-3 border-t border-emerald-100/80 text-xs text-neutral-600">
                          <div className="flex justify-between gap-2">
                            <span className="text-neutral-500">Donor Kitchen</span>
                            <span className="font-medium text-neutral-900 text-right truncate">
                              {item.donorOrgName}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-neutral-500">FSSAI ID</span>
                            <span className="font-mono-tabular font-semibold text-[#15803D]">
                              {item.fssaiId}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-neutral-500">Window</span>
                            <span className="text-neutral-800">
                              {item.preparedAtLabel} – {item.bestBeforeLabel}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-neutral-500">Pickup Area</span>
                            <span className="text-neutral-800 text-right">
                              {item.locality}, {item.city}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 pt-4 border-t border-emerald-100/80">
                        {!user ? (
                          <button
                            type="button"
                            onClick={() =>
                              onRequestLogin({
                                targetPage: 'food-sharing',
                                foodRole: 'receiver',
                                openRegistration: true,
                                title: 'Receiver Login to Claim Food',
                                subtitle:
                                  'Log in or sign up as a registered NGO or Orphanage to claim this food batch.',
                              })
                            }
                            className="w-full px-4 py-2.5 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#14532D] transition-colors cursor-pointer"
                          >
                            Receiver Login to Claim
                          </button>
                        ) : canClaim ? (
                          <button
                            type="button"
                            onClick={() => setClaimingListing(item)}
                            className="w-full px-4 py-2.5 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#14532D] transition-colors cursor-pointer"
                          >
                            Claim for NGO / Orphanage
                          </button>
                        ) : item.donorId === user.uid && !item.isDemo ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-neutral-500">
                              Your donated batch
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteListing(item.id)}
                              aria-label="Delete listing"
                              className="p-2 text-neutral-500 hover:text-red-700 rounded-lg border border-neutral-200 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveTab('registration')}
                            className="w-full px-4 py-2.5 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer"
                          >
                            {registration?.role === 'donor'
                              ? 'Switch to NGO / Orphanage Receiver to Claim'
                              : 'Register as NGO / Orphanage to Claim'}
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

      {/* TAB 2: MY ACTIVITY & CLAIMS */}
      {user && activeTab === 'activity' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-neutral-900 mb-4">
              Donated Batches & Incoming NGO Claims
            </h2>
            {claimsAsDonor.length === 0 && myListings.length === 0 ? (
              <p className="text-sm text-neutral-500">
                No food donations posted by you yet.
              </p>
            ) : (
              <div className="space-y-4">
                {claimsAsDonor.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-semibold text-neutral-900">
                        {c.foodTitle}
                      </span>
                      <span className="text-xs font-medium text-[#14532D]">
                        {c.status === 'completed' ? 'Completed' : 'Pending Pickup'}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600">
                      Claimed by {c.receiverOrgName} ({c.receiverType} · Reg:{' '}
                      <span className="font-mono-tabular">{c.ngoRegId}</span>)
                    </p>
                    <p className="text-xs text-neutral-600 mt-1">
                      NGO Contact:{' '}
                      <span className="font-mono-tabular font-medium">
                        +91 {c.receiverMobile}
                      </span>{' '}
                      · Note: {c.pickupNotes}
                    </p>
                    {c.status === 'pending_pickup' && (
                      <button
                        type="button"
                        onClick={() => handleCompleteClaim(c)}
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
                          {l.foodTitle}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {l.servings} servings · FSSAI {l.fssaiId} · Available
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

          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-neutral-900 mb-4">
              NGO / Orphanage Claimed Pickups
            </h2>
            {claimsAsReceiver.length === 0 ? (
              <p className="text-sm text-neutral-500">
                You have not claimed any food batches yet.
              </p>
            ) : (
              <div className="space-y-4">
                {claimsAsReceiver.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-semibold text-neutral-900">
                        {c.foodTitle}
                      </span>
                      <span className="text-xs font-medium text-[#14532D]">
                        {c.status === 'completed' ? 'Received' : 'Pickup Scheduled'}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600">
                      Donor: {c.donorOrgName} · FSSAI:{' '}
                      <span className="font-mono-tabular">{c.fssaiId}</span>
                    </p>
                    <p className="text-xs text-neutral-600 mt-1">
                      Pickup Area: {c.pickupAddress}
                    </p>
                    {c.status === 'pending_pickup' && (
                      <button
                        type="button"
                        onClick={() => handleCompleteClaim(c)}
                        className="mt-3 px-3.5 py-1.5 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer"
                      >
                        Confirm Safe Receipt
                      </button>
                    )}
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
              <ShieldCheck className="w-5 h-5 text-[#14532D] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-xl font-semibold text-neutral-900">
                  Food Sharing Registration
                </h2>
                <p className="text-xs text-neutral-600 mt-1">
                  To prevent malpractice and food poisoning, donors must register with identity proof, mobile number, and a valid 14-digit FSSAI ID. Receivers must be registered NGOs or orphanages.
                </p>
              </div>
            </div>

            {/* Role Toggle */}
            <div className="mb-6">
              <label className="block text-xs font-medium text-neutral-700 mb-2">
                Select Your Food Sharing Role
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('donor')}
                  className={`p-4 text-left rounded-lg border transition-colors cursor-pointer ${
                    role === 'donor'
                      ? 'border-[#14532D] bg-emerald-50/60'
                      : 'border-neutral-200 bg-white hover:bg-neutral-50'
                  }`}
                >
                  <span className="block text-sm font-semibold text-neutral-900">
                    Food Donor (Registered User)
                  </span>
                  <span className="block text-xs text-neutral-600 mt-1">
                    Requires Identity Proof, Mobile Number & 14-digit FSSAI ID
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setRole('receiver')}
                  className={`p-4 text-left rounded-lg border transition-colors cursor-pointer ${
                    role === 'receiver'
                      ? 'border-[#14532D] bg-emerald-50/60'
                      : 'border-neutral-200 bg-white hover:bg-neutral-50'
                  }`}
                >
                  <span className="block text-sm font-semibold text-neutral-900">
                    Food Receiver (NGO / Orphanage)
                  </span>
                  <span className="block text-xs text-neutral-600 mt-1">
                    Requires NGO / Orphanage Registration ID, Identity & Mobile
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Authorized Person Full Name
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
                  {role === 'donor'
                    ? 'Kitchen / Restaurant / Caterer Name'
                    : 'NGO / Orphanage Organization Name'}
                </label>
                <input
                  type="text"
                  required
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder={
                    role === 'donor'
                      ? 'e.g. Sri Annapurna Caterers'
                      : 'e.g. Asha Kiran Orphanage Trust'
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>

              {role === 'donor' ? (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    14-Digit FSSAI License / Registration ID (Mandatory for Donors)
                  </label>
                  <input
                    type="text"
                    required
                    value={fssaiId}
                    onChange={(e) => setFssaiId(cleanFssaiInput(e.target.value))}
                    placeholder="e.g. 11223344556677"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                      Registered Organization Type
                    </label>
                    <select
                      value={receiverType}
                      onChange={(e) =>
                        setReceiverType(e.target.value as 'NGO' | 'Orphanage')
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                    >
                      <option value="NGO">Registered NGO</option>
                      <option value="Orphanage">Registered Orphanage</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                      NGO Darpan / Trust Registration ID
                    </label>
                    <input
                      type="text"
                      required
                      value={ngoRegId}
                      onChange={(e) => setNgoRegId(e.target.value)}
                      placeholder="e.g. KA/2021/0284912"
                      className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Government Identity Proof Type
                </label>
                <select
                  value={identityType}
                  onChange={(e) => setIdentityType(e.target.value as IdentityType)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                >
                  {IDENTITY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Identity Proof Number
                </label>
                <input
                  type="text"
                  required
                  value={identityNumber}
                  onChange={(e) => setIdentityNumber(e.target.value)}
                  placeholder="e.g. XXXX-4821 or ABCDE1234F"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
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

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Full Kitchen / Organization Street Address
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Building, Street, Landmark"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 text-sm font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Saving Registration...' : 'Save Registration'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
