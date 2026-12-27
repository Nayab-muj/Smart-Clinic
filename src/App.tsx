/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ClinicProvider, useClinic } from './context/ClinicContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ModalHost } from './components/ModalHost';
import { ToastContainer } from './components/ToastContainer';
import { FloatingAIButton } from './components/FloatingAIButton';
import { HomePage } from './pages/HomePage';
import { ClinicsPage } from './pages/ClinicsPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { ServicesPage } from './pages/ServicesPage';
import { ClinicDetailPage } from './pages/ClinicDetailPage';
import { DoctorDetailPage } from './pages/DoctorDetailPage';
import { AppointmentDetailPage } from './pages/AppointmentDetailPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { AuthPage } from './pages/AuthPage';
import { ClinicWorkspacePage } from './pages/ClinicWorkspacePage';
import { DashboardPage } from './pages/DashboardPage';
import { AIAssistantPage } from './pages/AIAssistantPage';

const AppShell: React.FC = () => {
  const { page, db } = useClinic();

  const renderPage = () => {
    switch (page) {
      case 'home':
        return <HomePage />;
      case 'clinics':
        return <ClinicsPage />;
      case 'doctors':
        return <DoctorsPage />;
      case 'services':
        return <ServicesPage />;
      case 'clinic-detail':
        return <ClinicDetailPage />;
      case 'doctor-detail':
        return <DoctorDetailPage />;
      case 'appointment-detail':
        return <AppointmentDetailPage />;
      case 'about':
        return <AboutPage />;
      case 'contact':
        return db.settings.contact ? <ContactPage /> : <HomePage />;
      case 'signin':
        return <AuthPage mode="signin" />;
      case 'signup':
        return <AuthPage mode="signup" />;
      case 'clinic-workspace':
        return <ClinicWorkspacePage />;
      case 'dashboard':
        return <DashboardPage />;
      case 'ai-assistant':
        return <AIAssistantPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="sc-ocean-shell flex min-h-screen flex-col text-[#193247]">
      <Header />
      <main className="flex-1">{renderPage()}</main>
      {page !== 'ai-assistant' && <Footer />}
      <ModalHost />
      <FloatingAIButton />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ClinicProvider>
        <AppShell />
      </ClinicProvider>
    </ErrorBoundary>
  );
}
