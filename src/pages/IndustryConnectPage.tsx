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
import { ArrowRightLeft, CheckCircle2, Factory, LogIn, Plus, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  IndustryImageKey,
  IndustryListing,
  IndustryRegistration,
  IndustryRequest,
  IndustrySector,
  IndustryUnit,
  WasteCategory,
} from '../types';
import {
  cleanGstinInput,
  cleanMobileInput,
  formatInr,
  GSTIN_REGEX,
  MOBILE_REGEX,
} from '../utils/validators';
import { MediaThumb } from '../components/MediaThumb';
import { LoginContext } from '../components/LoginModal';

interface IndustryConnectPageProps {
  user: User | null;
  onRequestLogin: (context: LoginContext) => void;
  openRegistrationSignal?: number;
}

type IndustryTab = 'browse' | 'bridges' | 'registration';

const SECTORS: IndustrySector[] = [
  'Carpentry & Timber',
  'Glass & Ceramics',
  'Packaging & Paper',
  'Textiles & Apparel',
  'Metal Fabrication',
  'Plastics & Polymers',
];

const WASTE_CATEGORIES: WasteCategory[] = [
  'Wood Shavings & Sawdust',
  'Broken Glass Cullet',
  'Textile Offcuts',
  'Paper & Cardboard Trim',
  'Metal Scrap',
  'Plastic Regrind',
];

const UNITS: IndustryUnit[] = ['kg', 'tonnes', 'bales', 'crates'];

const PREVIEW_INDUSTRY_LISTINGS: IndustryListing[] = [
  {
    id: 'preview_ind_1',
    ownerId: 'preview',
    companyName: 'Kaveri Timber & Joinery Works',
    sector: 'Carpentry & Timber',
    materialName: 'Kiln-Dried Teak & Pine Wooden Shavings',
    wasteCategory: 'Wood Shavings & Sawdust',
    quantity: 850,
    unit: 'kg',
    purityCondition: 'Dry untreated hardwood shavings, <10% moisture, bagged in 25 kg HDPE sacks.',
    suggestedReuse: 'Particleboard pressing, biomass fuel briquettes, mushroom substrate, or nursery mulch.',
    industrialArea: 'Peenya Phase II',
    city: 'Bengaluru',
    transferTerms: 'Free Pickup',
    pricePerUnitInr: 0,
    imageKey: 'wood_glass',
    status: 'available',
    isDemo: true,
  },
  {
    id: 'preview_ind_2',
    ownerId: 'preview',
    companyName: 'Sahyadri Bottling & Glass Unit',
    sector: 'Glass & Ceramics',
    materialName: 'Color-Sorted Broken Glass Cullet (Clear & Amber)',
    wasteCategory: 'Broken Glass Cullet',
    quantity: 1200,
    unit: 'kg',
    purityCondition: 'Washed, label-free broken container glass cullet stored in wooden pallet crates.',
    suggestedReuse: 'Glass furnace remelting, terrazzo flooring aggregate, and reflective road paint.',
    industrialArea: 'MIDC Chakan',
    city: 'Pune',
    transferTerms: 'Nominal Rate',
    pricePerUnitInr: 3,
    imageKey: 'glass',
    status: 'available',
    isDemo: true,
  },
];

function mapWasteToImage(cat: WasteCategory): IndustryImageKey {
  switch (cat) {
    case 'Wood Shavings & Sawdust':
      return 'wood';
    case 'Broken Glass Cullet':
      return 'glass';
    case 'Textile Offcuts':
      return 'textile';
    case 'Metal Scrap':
      return 'metal';
    case 'Paper & Cardboard Trim':
      return 'paper';
    default:
      return 'wood_glass';
  }
}

export function IndustryConnectPage({
  user,
  onRequestLogin,
  openRegistrationSignal,
}: IndustryConnectPageProps) {
  const [activeTab, setActiveTab] = useState<IndustryTab>('browse');
  const [registration, setRegistration] = useState<IndustryRegistration | null>(null);
  const [regLoaded, setRegLoaded] = useState(false);

  const [listings, setListings] = useState<IndustryListing[]>([]);
  const [listingsLoaded, setListingsLoaded] = useState(false);
  const [myListings, setMyListings] = useState<IndustryListing[]>([]);
  const [requestsReceived, setRequestsReceived] = useState<IndustryRequest[]>([]);
  const [requestsSent, setRequestsSent] = useState<IndustryRequest[]>([]);

  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showPostForm, setShowPostForm] = useState(false);
  const [bridgingListing, setBridgingListing] = useState<IndustryListing | null>(null);

  // Registration state
  const [companyName, setCompanyName] = useState('');
  const [gstin, setGstin] = useState('');
  const [sector, setSector] = useState<IndustrySector>('Carpentry & Timber');
  const [contactPerson, setContactPerson] = useState(user?.displayName || '');
  const [mobileNumber, setMobileNumber] = useState('');
  const [plantAddress, setPlantAddress] = useState('');
  const [city, setCity] = useState('Bengaluru');

  // Post waste stream state
  const [materialName, setMaterialName] = useState('');
  const [wasteCategory, setWasteCategory] = useState<WasteCategory>('Wood Shavings & Sawdust');
  const [quantity, setQuantity] = useState('500');
  const [unit, setUnit] = useState<IndustryUnit>('kg');
  const [purityCondition, setPurityCondition] = useState('');
  const [suggestedReuse, setSuggestedReuse] = useState('');
  const [industrialArea, setIndustrialArea] = useState('');
  const [streamCity, setStreamCity] = useState('');
  const [transferTerms, setTransferTerms] = useState<'Free Pickup' | 'Nominal Rate'>('Free Pickup');
  const [pricePerUnitInr, setPricePerUnitInr] = useState('0');

  // Bridge request state
  const [intendedReuse, setIntendedReuse] = useState('');
  const [requestedQuantity, setRequestedQuantity] = useState('250');
  const [transportNote, setTransportNote] = useState('');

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
    if (user?.displayName && !contactPerson) {
      setContactPerson(user.displayName);
    }
  }, [user, contactPerson]);

  // Publicly listen to available industrial byproduct streams
  useEffect(() => {
    const q = query(
      collection(db, 'industryListings'),
      where('status', '==', 'available')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setListings(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<IndustryListing, 'id'>),
          }))
        );
        setListingsLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'industryListings');
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) {
      setRegistration(null);
      setRegLoaded(false);
      setMyListings([]);
      setRequestsReceived([]);
      setRequestsSent([]);
      if (activeTab !== 'browse') setActiveTab('browse');
      return;
    }

    const regRef = doc(db, 'industryRegistrations', user.uid);
    const unsubReg = onSnapshot(
      regRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as IndustryRegistration;
          setRegistration(data);
          setCompanyName(data.companyName);
          setGstin(data.gstin);
          setSector(data.sector);
          setContactPerson(data.contactPerson);
          setMobileNumber(data.mobileNumber);
          setPlantAddress(data.plantAddress);
          setCity(data.city);
          setStreamCity(data.city);
        } else {
          setRegistration(null);
        }
        setRegLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `industryRegistrations/${user.uid}`);
      }
    );

    const unsubMine = onSnapshot(
      query(collection(db, 'industryListings'), where('ownerId', '==', user.uid)),
      (snap) => {
        setMyListings(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<IndustryListing, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'industryListings/mine');
      }
    );

    const unsubRecv = onSnapshot(
      query(collection(db, 'industryRequests'), where('supplierId', '==', user.uid)),
      (snap) => {
        setRequestsReceived(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<IndustryRequest, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'industryRequests/received');
      }
    );

    const unsubSent = onSnapshot(
      query(collection(db, 'industryRequests'), where('requesterId', '==', user.uid)),
      (snap) => {
        setRequestsSent(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<IndustryRequest, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'industryRequests/sent');
      }
    );

    return () => {
      unsubReg();
      unsubMine();
      unsubRecv();
      unsubSent();
    };
  }, [user, activeTab]);

  useEffect(() => {
    if (
      user &&
      user.emailVerified &&
      listingsLoaded &&
      listings.length === 0 &&
      !autoSeededRef.current &&
      !sessionStorage.getItem('earthsync_seeded_ind')
    ) {
      autoSeededRef.current = true;
      sessionStorage.setItem('earthsync_seeded_ind', '1');
      handleLoadSampleStreams(true);
    }
  }, [user, listingsLoaded, listings.length]);

  const handleSaveRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (companyName.trim().length < 2 || contactPerson.trim().length < 2) {
      setErrorMessage('Enter your factory/company name and authorized contact person.');
      return;
    }
    if (!GSTIN_REGEX.test(gstin)) {
      setErrorMessage('Enter a valid 15-character Indian GSTIN (e.g. 29ABCDE1234F1Z5).');
      return;
    }
    if (!MOBILE_REGEX.test(mobileNumber)) {
      setErrorMessage('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    if (plantAddress.trim().length < 5 || city.trim().length < 2) {
      setErrorMessage('Enter your complete plant / industrial unit address and city.');
      return;
    }

    setSubmitting(true);
    try {
      const regRef = doc(db, 'industryRegistrations', user.uid);
      const data = {
        uid: user.uid,
        companyName: companyName.trim().slice(0, 120),
        gstin,
        sector,
        contactPerson: contactPerson.trim().slice(0, 100),
        mobileNumber,
        plantAddress: plantAddress.trim().slice(0, 250),
        city: city.trim().slice(0, 80),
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

      setStatusMessage('Company registration saved for Industry Connect.');
      setActiveTab('browse');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `industryRegistrations/${user.uid}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePostStream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (!registration) {
      setErrorMessage('Register your industry unit with GSTIN before posting waste streams.');
      setActiveTab('registration');
      return;
    }

    const numQty = Number.parseFloat(quantity);
    const numPrice = transferTerms === 'Free Pickup' ? 0 : Number.parseFloat(pricePerUnitInr);
    if (materialName.trim().length < 3 || Number.isNaN(numQty) || numQty <= 0) {
      setErrorMessage('Enter a material name and positive quantity.');
      return;
    }
    if (purityCondition.trim().length < 5 || suggestedReuse.trim().length < 5) {
      setErrorMessage('Specify material purity/condition and suggested downstream reuse.');
      return;
    }

    setSubmitting(true);
    try {
      const listingId = `ind_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'industryListings', listingId), {
        ownerId: user.uid,
        companyName: registration.companyName,
        sector: registration.sector,
        materialName: materialName.trim().slice(0, 120),
        wasteCategory,
        quantity: numQty,
        unit,
        purityCondition: purityCondition.trim().slice(0, 250),
        suggestedReuse: suggestedReuse.trim().slice(0, 250),
        industrialArea: (industrialArea || 'Peenya Industrial Area').trim().slice(0, 100),
        city: (streamCity || registration.city).trim().slice(0, 80),
        transferTerms,
        pricePerUnitInr: Number.isNaN(numPrice) ? 0 : numPrice,
        imageKey: mapWasteToImage(wasteCategory),
        status: 'available',
        isDemo: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setMaterialName('');
      setPurityCondition('');
      setSuggestedReuse('');
      setShowPostForm(false);
      setStatusMessage('Industrial byproduct stream published.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'industryListings');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitBridgeRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !bridgingListing) return;
    setErrorMessage(null);
    setStatusMessage(null);

    if (!registration) {
      setErrorMessage('Register your industry GSTIN before requesting a B2B material bridge.');
      setActiveTab('registration');
      return;
    }

    const reqQty = Number.parseFloat(requestedQuantity);
    if (intendedReuse.trim().length < 5 || Number.isNaN(reqQty) || reqQty <= 0) {
      setErrorMessage('Describe your intended industrial reuse and enter a valid quantity.');
      return;
    }
    if (transportNote.trim().length < 3) {
      setErrorMessage('Specify transport / pickup arrangement details.');
      return;
    }

    setSubmitting(true);
    try {
      const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'industryRequests', requestId), {
        listingId: bridgingListing.id,
        materialName: bridgingListing.materialName,
        supplierId: bridgingListing.ownerId,
        supplierCompanyName: bridgingListing.companyName,
        requesterId: user.uid,
        requesterCompanyName: registration.companyName,
        requesterGstin: registration.gstin,
        requesterMobile: registration.mobileNumber,
        intendedReuse: intendedReuse.trim().slice(0, 250),
        requestedQuantity: reqQty,
        transportNote: transportNote.trim().slice(0, 200),
        status: 'requested',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setBridgingListing(null);
      setIntendedReuse('');
      setTransportNote('');
      setStatusMessage('B2B bridge request sent to supplying industry.');
      setActiveTab('bridges');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'industryRequests');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptBridge = async (req: IndustryRequest) => {
    try {
      await updateDoc(doc(db, 'industryRequests', req.id), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
      setStatusMessage('Bridge connection accepted. Both plants can coordinate dispatch.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `industryRequests/${req.id}`);
    }
  };

  const handleDeleteListing = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'industryListings', id));
      setStatusMessage('Industrial byproduct listing removed.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `industryListings/${id}`);
    }
  };

  const handleLoadSampleStreams = async (silent = false) => {
    if (!user) return;
    if (!silent) setSubmitting(true);
    setErrorMessage(null);
    try {
      const batch = writeBatch(db);
      const ts = Date.now();

      batch.set(doc(db, 'industryListings', `sample_ind_${ts}_1`), {
        ownerId: user.uid,
        companyName: 'Kaveri Timber & Joinery Works',
        sector: 'Carpentry & Timber',
        materialName: 'Kiln-Dried Teak & Pine Wooden Shavings',
        wasteCategory: 'Wood Shavings & Sawdust',
        quantity: 850,
        unit: 'kg',
        purityCondition: 'Dry untreated hardwood shavings, <10% moisture, bagged in 25 kg HDPE sacks.',
        suggestedReuse: 'Particleboard pressing, biomass fuel briquettes, mushroom substrate, or nursery mulch.',
        industrialArea: 'Peenya Phase II',
        city: 'Bengaluru',
        transferTerms: 'Free Pickup',
        pricePerUnitInr: 0,
        imageKey: 'wood_glass',
        status: 'available',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'industryListings', `sample_ind_${ts}_2`), {
        ownerId: user.uid,
        companyName: 'Sahyadri Bottling & Glass Unit',
        sector: 'Glass & Ceramics',
        materialName: 'Color-Sorted Broken Glass Cullet (Clear & Amber)',
        wasteCategory: 'Broken Glass Cullet',
        quantity: 1200,
        unit: 'kg',
        purityCondition: 'Washed, label-free broken container glass cullet stored in wooden pallet crates.',
        suggestedReuse: 'Glass furnace remelting, terrazzo flooring aggregate, and reflective road paint.',
        industrialArea: 'MIDC Chakan',
        city: 'Pune',
        transferTerms: 'Nominal Rate',
        pricePerUnitInr: 3,
        imageKey: 'glass',
        status: 'available',
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      if (!silent) setStatusMessage('Sample industrial waste streams loaded.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'industryListings/sample');
    } finally {
      if (!silent) setSubmitting(false);
    }
  };

  const visibleSource =
    listings.length > 0 ? listings : !user ? PREVIEW_INDUSTRY_LISTINGS : [];

  const filteredListings = visibleSource.filter((item) =>
    categoryFilter === 'All' ? true : item.wasteCategory === categoryFilter
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Page Header & Tabs */}
      <div className="bg-gradient-to-r from-[#0F172A] via-[#134E4A] to-[#0F766E] text-white rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-teal-200 mb-2">
            B2B Inter-Industry Byproduct Bridge
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight text-balance">
            Industry Connect
          </h1>
          <p className="text-sm text-teal-100/90 mt-2 max-w-2xl">
            Browse available industrial waste streams openly—wooden shavings, broken glass cullet, and textile trim. Log in with your company GSTIN when posting byproducts or requesting B2B bridges.
          </p>
        </div>

        {user && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-white/10 border border-white/20 rounded-lg shrink-0 backdrop-blur-xs">
            {(
              [
                { id: 'browse', label: 'Available Byproducts' },
                { id: 'bridges', label: 'My Plant & Bridges' },
                { id: 'registration', label: 'Company Registration' },
              ] as { id: IndustryTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-[#115E59] shadow-xs'
                    : 'text-teal-100 hover:text-white hover:bg-white/10'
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
        <div className="mt-6 bg-white border border-teal-200 rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-all">
          <div className="h-1.5 bg-[#0F766E]" />
          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-neutral-900">
                Industry Connect Login
              </p>
              <p className="text-xs text-neutral-600 mt-1">
                Viewing available byproduct streams is open. Log in or sign up with your company GSTIN to post materials or send a bridge request.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onRequestLogin({
                  targetPage: 'industry-connect',
                  openRegistration: true,
                  title: 'Industry Connect Login',
                  subtitle:
                    'Log in or sign up with your company GSTIN, plant address, and contact details to post or claim byproducts.',
                })
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Industry Connect Login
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
        <div className="mt-6 bg-teal-50/70 border border-teal-200 rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-teal-950">
              Register Your Industrial Unit
            </p>
            <p className="text-xs text-teal-900/80 mt-1">
              Provide your company name, 15-character GSTIN, plant address, and contact mobile to post waste streams or bridge with partner industries.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('registration')}
            className="px-4 py-2.5 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Register Company
          </button>
        </div>
      )}

      {/* TAB 1: BROWSE BYPRODUCTS (Accessible without login) */}
      {activeTab === 'browse' && (
        <div className="mt-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-teal-50/70 border border-teal-200/80 rounded-lg">
              {['All', ...WASTE_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-[#0F766E] text-white shadow-xs'
                      : 'text-teal-900/80 hover:text-teal-950 hover:bg-teal-100/60'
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
                    targetPage: 'industry-connect',
                    openRegistration: true,
                    title: 'Industry Connect Login',
                    subtitle:
                      'Log in or sign up with your company GSTIN to publish an industrial waste stream.',
                  });
                } else if (!registration) {
                  setActiveTab('registration');
                } else {
                  setShowPostForm((prev) => !prev);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              {showPostForm ? 'Close Form' : 'List Industrial Waste'}
            </button>
          </div>

          {/* Post Waste Stream Form */}
          {user && showPostForm && registration && (
            <form
              onSubmit={handlePostStream}
              className="mb-8 bg-white border border-neutral-200 rounded-xl p-6 sm:p-8"
            >
              <div className="pb-4 mb-6 border-b border-neutral-200">
                <h2 className="font-display text-lg font-semibold text-neutral-900">
                  Publish Byproduct / Waste Stream
                </h2>
                <p className="text-xs text-neutral-600 mt-0.5">
                  Plant: {registration.companyName} ({registration.sector}) · GSTIN{' '}
                  <span className="font-mono-tabular">{registration.gstin}</span>
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Byproduct / Material Name
                  </label>
                  <input
                    type="text"
                    required
                    value={materialName}
                    onChange={(e) => setMaterialName(e.target.value)}
                    placeholder="e.g. Fine Pine Sawdust & Planer Shavings"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Waste Category
                  </label>
                  <select
                    value={wasteCategory}
                    onChange={(e) => setWasteCategory(e.target.value as WasteCategory)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  >
                    {WASTE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                      Quantity
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                      Unit
                    </label>
                    <select
                      value={unit}
                      onChange={(e) => setUnit(e.target.value as IndustryUnit)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Transfer Terms
                  </label>
                  <select
                    value={transferTerms}
                    onChange={(e) =>
                      setTransferTerms(e.target.value as 'Free Pickup' | 'Nominal Rate')
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  >
                    <option value="Free Pickup">Free Pickup (Zero Cost)</option>
                    <option value="Nominal Rate">Nominal Rate (₹ per unit)</option>
                  </select>
                </div>

                {transferTerms === 'Nominal Rate' && (
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                      Rate (₹ per {unit})
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={pricePerUnitInr}
                      onChange={(e) => setPricePerUnitInr(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Industrial Area & City
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={industrialArea}
                      onChange={(e) => setIndustrialArea(e.target.value)}
                      placeholder="MIDC / Peenya"
                      className="w-full px-3 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                    />
                    <input
                      type="text"
                      required
                      value={streamCity}
                      onChange={(e) => setStreamCity(e.target.value)}
                      placeholder="City"
                      className="w-full px-3 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Material Purity & Sorting Condition
                  </label>
                  <input
                    type="text"
                    required
                    value={purityCondition}
                    onChange={(e) => setPurityCondition(e.target.value)}
                    placeholder="e.g. Dry, zero nail/metal contamination, sorted in woven sacks."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Suggested Partner Industry Reuse
                  </label>
                  <input
                    type="text"
                    required
                    value={suggestedReuse}
                    onChange={(e) => setSuggestedReuse(e.target.value)}
                    placeholder="e.g. Useful for MDF board pressing, biomass briquettes, or glass remelting."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowPostForm(false)}
                  className="px-4 py-2.5 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Publishing...' : 'Publish Byproduct'}
                </button>
              </div>
            </form>
          )}

          {/* Bridge Request Drawer/Form */}
          {user && bridgingListing && (
            <form
              onSubmit={handleSubmitBridgeRequest}
              className="mb-8 bg-white border border-neutral-200 rounded-xl p-6 sm:p-8"
            >
              <div className="pb-4 mb-5 border-b border-neutral-200">
                <h3 className="font-display text-lg font-semibold text-neutral-900">
                  Request B2B Material Bridge: {bridgingListing.materialName}
                </h3>
                <p className="text-xs text-neutral-600 mt-0.5">
                  Supplying Unit: {bridgingListing.companyName} ({bridgingListing.industrialArea}, {bridgingListing.city}) · Available:{' '}
                  <span className="font-mono-tabular font-medium">
                    {bridgingListing.quantity} {bridgingListing.unit}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Required Quantity ({bridgingListing.unit})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={bridgingListing.quantity}
                    required
                    value={requestedQuantity}
                    onChange={(e) => setRequestedQuantity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Intended Reuse Process in Your Plant
                  </label>
                  <input
                    type="text"
                    required
                    value={intendedReuse}
                    onChange={(e) => setIntendedReuse(e.target.value)}
                    placeholder="e.g. Remelting into recycled bottles / Pressing biomass pellets"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Logistics & Pickup Arrangement
                  </label>
                  <input
                    type="text"
                    required
                    value={transportNote}
                    onChange={(e) => setTransportNote(e.target.value)}
                    placeholder="e.g. Sending our 3-tonne flatbed pickup truck on Friday morning"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setBridgingListing(null)}
                  className="px-4 py-2 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Sending Request...' : 'Send Bridge Request'}
                </button>
              </div>
            </form>
          )}

          {/* Streams Grid */}
          {filteredListings.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center">
              <p className="text-base font-medium text-neutral-900 mb-2">
                No industrial byproduct streams listed yet
              </p>
              <p className="text-sm text-neutral-600 max-w-md mx-auto mb-6">
                Publish surplus wood shavings, glass cullet, or mill trimmings from your unit.
              </p>
              {user && (
                <button
                  type="button"
                  onClick={() => handleLoadSampleStreams(false)}
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Load Sample Industrial Byproducts
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredListings.map((item) => {
                const isOwnReal = user && item.ownerId === user.uid && !item.isDemo;
                return (
                  <article
                    key={item.id}
                    className="bg-white border border-teal-200/80 rounded-xl overflow-hidden flex flex-col shadow-xs hover:shadow-md hover:-translate-y-0.5 hover:border-teal-300 transition-all duration-200"
                  >
                    <div className="h-1.5 bg-[#0F766E]" />
                    <div className="aspect-[4/3] bg-teal-50 border-b border-teal-100">
                      <MediaThumb
                        kind={item.imageKey}
                        alt={item.materialName}
                        label={item.wasteCategory}
                      />
                    </div>
                    <div className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                          <span className="font-medium text-teal-900/75">{item.wasteCategory}</span>
                          <span className="font-mono-tabular font-semibold text-[#0F766E]">
                            {item.quantity} {item.unit}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-semibold text-neutral-900 mb-2">
                          {item.materialName}
                        </h3>
                        <p className="text-xs text-neutral-600 leading-relaxed mb-3">
                          {item.purityCondition}
                        </p>
                        <p className="text-xs text-teal-950 bg-teal-50/70 border border-teal-200/80 rounded-lg p-3 mb-4">
                          <span className="font-semibold text-[#115E59] block mb-0.5">
                            Useful For Partner Industries
                          </span>
                          {item.suggestedReuse}
                        </p>

                        <div className="space-y-1.5 pt-3 border-t border-teal-100/80 text-xs text-neutral-600">
                          <div className="flex justify-between gap-2">
                            <span className="text-neutral-500">Supplying Plant</span>
                            <span className="font-medium text-neutral-900 text-right truncate">
                              {item.companyName}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-neutral-500">Location</span>
                            <span className="text-neutral-800 text-right">
                              {item.industrialArea}, {item.city}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-neutral-500">Terms</span>
                            <span className="font-mono-tabular font-semibold text-[#115E59]">
                              {item.transferTerms === 'Free Pickup'
                                ? 'Free Pickup'
                                : `${formatInr(item.pricePerUnitInr)} / ${item.unit}`}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 pt-4 border-t border-teal-100/80">
                        {isOwnReal ? (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-neutral-500">
                              Your plant&apos;s byproduct listing
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteListing(item.id)}
                              aria-label="Remove byproduct listing"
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
                                  targetPage: 'industry-connect',
                                  openRegistration: true,
                                  title: 'Industry Connect Login',
                                  subtitle:
                                    'Log in or sign up with your company GSTIN to request a material bridge for this stream.',
                                });
                              } else if (!registration) {
                                setActiveTab('registration');
                              } else {
                                setRequestedQuantity(String(item.quantity));
                                setBridgingListing(item);
                              }
                            }}
                            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            {!user
                              ? 'Request Bridge Match'
                              : registration
                              ? 'Request Bridge Match'
                              : 'Register Company to Connect'}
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

      {/* TAB 2: MY PLANT & BRIDGES */}
      {user && activeTab === 'bridges' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-neutral-900 mb-4">
              Incoming Requests for Your Waste Streams
            </h2>
            {requestsReceived.length === 0 && myListings.length === 0 ? (
              <p className="text-sm text-neutral-500">
                No incoming B2B bridge requests yet.
              </p>
            ) : (
              <div className="space-y-4">
                {requestsReceived.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-semibold text-neutral-900">
                        {req.materialName}
                      </span>
                      <span className="text-xs font-medium text-[#14532D]">
                        {req.status === 'accepted' ? 'Bridge Accepted' : 'Pending Review'}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600">
                      Partner Unit: {req.requesterCompanyName} (GSTIN{' '}
                      <span className="font-mono-tabular">{req.requesterGstin}</span>)
                    </p>
                    <p className="text-xs text-neutral-600 mt-1">
                      Quantity: <span className="font-mono-tabular">{req.requestedQuantity}</span> · Reuse: {req.intendedReuse}
                    </p>
                    <p className="text-xs text-neutral-600 mt-1">
                      Contact: <span className="font-mono-tabular">+91 {req.requesterMobile}</span> · Logistics: {req.transportNote}
                    </p>
                    {req.status === 'requested' && (
                      <button
                        type="button"
                        onClick={() => handleAcceptBridge(req)}
                        className="mt-3 px-3.5 py-1.5 text-xs font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#166534] cursor-pointer"
                      >
                        Accept Bridge Match
                      </button>
                    )}
                  </div>
                ))}
                {myListings
                  .filter((l) => !l.isDemo)
                  .map((l) => (
                    <div
                      key={l.id}
                      className="p-4 border border-neutral-200 rounded-lg flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-medium text-neutral-900">
                          {l.materialName}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {l.quantity} {l.unit} · {l.transferTerms}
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
              Bridge Requests Sent by Your Plant
            </h2>
            {requestsSent.length === 0 ? (
              <p className="text-sm text-neutral-500">
                You have not requested any industrial byproduct streams yet.
              </p>
            ) : (
              <div className="space-y-4">
                {requestsSent.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-semibold text-neutral-900">
                        {req.materialName}
                      </span>
                      <span className="text-xs font-medium text-[#14532D]">
                        {req.status === 'accepted' ? 'Accepted by Supplier' : 'Awaiting Response'}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600">
                      Supplier: {req.supplierCompanyName} · Qty:{' '}
                      <span className="font-mono-tabular">{req.requestedQuantity}</span>
                    </p>
                    <p className="text-xs text-neutral-600 mt-1">
                      Your Reuse Plan: {req.intendedReuse}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: COMPANY REGISTRATION */}
      {user && activeTab === 'registration' && (
        <div className="mt-8 max-w-3xl">
          <form
            onSubmit={handleSaveRegistration}
            className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-8"
          >
            <div className="flex items-start gap-3 pb-6 mb-6 border-b border-neutral-200">
              <Factory className="w-5 h-5 text-[#14532D] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-xl font-semibold text-neutral-900">
                  Industrial Unit Registration
                </h2>
                <p className="text-xs text-neutral-600 mt-1">
                  Register your manufacturing or processing facility with GSTIN and contact details to post surplus waste or request partner byproducts.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Company / Factory Name
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Bharath Timber & Millwork Pvt Ltd"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  15-Character GSTIN
                </label>
                <input
                  type="text"
                  required
                  value={gstin}
                  onChange={(e) => setGstin(cleanGstinInput(e.target.value))}
                  placeholder="e.g. 29ABCDE1234F1Z5"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Industry Sector
                </label>
                <select
                  value={sector}
                  onChange={(e) => setSector(e.target.value as IndustrySector)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-[#14532D]"
                >
                  {SECTORS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Authorized Plant Contact Person
                </label>
                <input
                  type="text"
                  required
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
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
                  Plant / Industrial Estate Address
                </label>
                <input
                  type="text"
                  required
                  value={plantAddress}
                  onChange={(e) => setPlantAddress(e.target.value)}
                  placeholder="Plot No, Industrial Estate Phase, Street"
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
                {submitting ? 'Saving Company...' : 'Save Company Registration'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
