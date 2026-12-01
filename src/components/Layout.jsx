import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import StoreDrawers from './StoreDrawers';
import CRMDashboardModal from './CRMDashboardModal';
import Chatbot from './Chatbot';
import VoiceAssistantWelcome from './VoiceAssistantWelcome';
import ChristmasEffects from './ChristmasEffects';
import ChristmasPrizeWheel from './ChristmasPrizeWheel';

export default function Layout({ children }) {
  const { pathname } = useLocation();

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="app-container christmas-theme-active">
      <ChristmasEffects />
      <ChristmasPrizeWheel />
      <Navbar />
      <main style={{ minHeight: '70vh' }}>
        {children}
      </main>
      <Footer />

      {/* Shared Drawers: Cart, Wishlist, Checkout & Toast */}
      <StoreDrawers />

      {/* Admin CRM Modal */}
      <CRMDashboardModal />

      {/* AI Assistant Chatbot */}
      <Chatbot />

      {/* Voice Assistant Welcome Speaker */}
      <VoiceAssistantWelcome />
    </div>
  );
}
