import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import { FoodRole, PageId } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { LoginContext, LoginModal } from './components/LoginModal';
import { HomePage } from './pages/HomePage';
import { FoodSharingPage } from './pages/FoodSharingPage';
import { SmartSwapPage } from './pages/SmartSwapPage';
import { IndustryConnectPage } from './pages/IndustryConnectPage';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('home');
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginContext, setLoginContext] = useState<LoginContext | null>(null);

  const [preferredFoodRole, setPreferredFoodRole] = useState<FoodRole | undefined>(undefined);
  const [foodRegSignal, setFoodRegSignal] = useState(0);
  const [swapRegSignal, setSwapRegSignal] = useState(0);
  const [industryRegSignal, setIndustryRegSignal] = useState(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const handleNavigate = (page: PageId) => {
    setAuthError(null);
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRequestLogin = (context: LoginContext | null = null) => {
    setAuthError(null);
    setLoginContext(context);
    setLoginModalOpen(true);
  };

  const handleAuthenticate = async (
    _mode: 'login' | 'signup',
    selectedContext: LoginContext | null
  ) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
      setLoginModalOpen(false);
      if (selectedContext?.targetPage) {
        setActivePage(selectedContext.targetPage);
        if (selectedContext.targetPage === 'food-sharing') {
          if (selectedContext.foodRole) setPreferredFoodRole(selectedContext.foodRole);
          if (selectedContext.openRegistration) setFoodRegSignal((n) => n + 1);
        } else if (
          selectedContext.targetPage === 'smart-swap' &&
          selectedContext.openRegistration
        ) {
          setSwapRegSignal((n) => n + 1);
        } else if (
          selectedContext.targetPage === 'industry-connect' &&
          selectedContext.openRegistration
        ) {
          setIndustryRegSignal((n) => n + 1);
        }
      }
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      const rawMsg =
        error instanceof Error
          ? error.message
          : 'Login did not complete. Please allow popups and try again.';

      if (code === 'auth/unauthorized-domain' || rawMsg.includes('auth/unauthorized-domain')) {
        const currentHost =
          typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setAuthError(
          `auth/unauthorized-domain: The current domain (${currentHost}) is not listed in Firebase Authentication Authorized Domains.`
        );
      } else if (code === 'auth/popup-blocked' || rawMsg.includes('auth/popup-blocked')) {
        setAuthError(
          'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.'
        );
      } else if (
        code === 'auth/popup-closed-by-user' ||
        rawMsg.includes('auth/popup-closed-by-user')
      ) {
        setAuthError('Sign-in popup was closed before completing login. Please try again.');
      } else {
        setAuthError(rawMsg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signOutUser();
    } finally {
      setAuthLoading(false);
    }
  };

  const renderPage = () => {
    if (activePage === 'home') {
      return <HomePage onNavigate={handleNavigate} />;
    }

    if (activePage === 'food-sharing') {
      return (
        <FoodSharingPage
          user={user}
          onRequestLogin={handleRequestLogin}
          preferredRole={preferredFoodRole}
          openRegistrationSignal={foodRegSignal}
        />
      );
    }

    if (activePage === 'smart-swap') {
      return (
        <SmartSwapPage
          user={user}
          onRequestLogin={handleRequestLogin}
          openRegistrationSignal={swapRegSignal}
        />
      );
    }

    return (
      <IndustryConnectPage
        user={user}
        onRequestLogin={handleRequestLogin}
        openRegistrationSignal={industryRegSignal}
      />
    );
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
        <Header
          activePage={activePage}
          onNavigate={handleNavigate}
          user={user}
          onOpenLogin={() => handleRequestLogin(null)}
          onSignOut={handleSignOut}
          authLoading={authLoading}
        />
        <main className="flex-1">{renderPage()}</main>
        <Footer onNavigate={handleNavigate} />
        <LoginModal
          isOpen={loginModalOpen}
          context={loginContext}
          onClose={() => setLoginModalOpen(false)}
          onAuthenticate={handleAuthenticate}
          authLoading={authLoading}
          authError={authError}
        />
      </div>
    </ErrorBoundary>
  );
}
