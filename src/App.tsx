/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppProvider, useApp } from './context/AppContext.tsx';
import { NavbarAndShell } from './components/NavbarAndShell.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { FloatingAssistant } from './components/FloatingAssistant.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { FindBloodPage, BanksDirectoryPage, BankDetailPage } from './pages/FindAndBanksPage.tsx';
import {
  BecomeDonorPage,
  BloodRequestsPage,
  RequestDetailPage,
  RequestFormModal,
} from './pages/RequestsAndDonatePage.tsx';
import { SmartToolsPage } from './pages/SmartToolsPage.tsx';
import {
  DonorDashboardPage,
  BankAdminDashboardPage,
  SuperAdminDashboardPage,
} from './pages/DashboardsPage.tsx';
import {
  EventsPage,
  LeaderboardPage,
  GuideAndFaqPage,
  AboutPage,
  ContactPage,
  PrivacyPage,
  TermsPage,
  NotFoundPage,
} from './pages/InfoPages.tsx';

function AppRouter() {
  const { page, emergencyModalOpen, setEmergencyModalOpen } = useApp();

  const renderPage = () => {
    switch (page) {
      case 'home':
        return <HomePage />;
      case 'find':
        return <FindBloodPage />;
      case 'banks':
        return <BanksDirectoryPage />;
      case 'bank-detail':
        return <BankDetailPage />;
      case 'donate':
        return <BecomeDonorPage />;
      case 'requests':
        return <BloodRequestsPage />;
      case 'request-detail':
        return <RequestDetailPage />;
      case 'tools':
        return <SmartToolsPage />;
      case 'events':
        return <EventsPage />;
      case 'guide':
        return <GuideAndFaqPage />;
      case 'leaderboard':
        return <LeaderboardPage />;
      case 'donor-dashboard':
        return <DonorDashboardPage />;
      case 'bank-dashboard':
        return <BankAdminDashboardPage />;
      case 'super-admin':
        return <SuperAdminDashboardPage />;
      case 'about':
        return <AboutPage />;
      case 'contact':
        return <ContactPage />;
      case 'privacy':
        return <PrivacyPage />;
      case 'terms':
        return <TermsPage />;
      default:
        return <NotFoundPage />;
    }
  };

  return (
    <NavbarAndShell>
      {renderPage()}
      <AuthModal />
      <RequestFormModal
        open={emergencyModalOpen}
        onClose={() => setEmergencyModalOpen(false)}
        defaultUrgency="emergency"
      />
      <FloatingAssistant />
    </NavbarAndShell>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
