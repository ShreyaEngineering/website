
import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { useEffect } from "react";

import { useAuth } from "./context/AuthContext";

import GuestRoute from "./components/GuestRoute";
import ProtectedRoute from "./components/ProtectedRoute";

import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import AdminLayout from "./components/layout/AdminLayout";

import Hero from "./components/pages/Home";
import About from "./components/pages/About";
import Services from "./components/pages/Services";
import Gallery from "./components/pages/Gallery";
import Stats from "./components/pages/Stats";
import Contact from "./components/pages/Contact";

import Invoice from "./components/pages/Invoice";
import Login from "./components/pages/Login";
import ForgotPassword from "./components/pages/ForgotPassword";
import ResetPassword from "./components/pages/ResetPassword";

import ReceiptHistory from "./components/admin/ReceiptHistory";
import VerifyReceipt from "./components/admin/VerifyReceipt";
import ChangePassword from "./components/pages/ChangePassword";
import Settings from "./components/pages/Settings";

import BackgroundEffects from "./components/BackgroundEffects";
import PwaUpdatePrompt from "./components/PwaUpdatePrompt";
import ScrollToTop from "./components/ScrollToTop";
import SyncManager from "./components/SyncManager";

function ScrollToHash() {
  const location = useLocation();

  useEffect(() => {
    if (!location.hash) return;

    const id = location.hash.replace("#", "");

    const timer = setTimeout(() => {
      const element = document.getElementById(id);

      if (element) {
        element.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [location]);

  return null;
}

function HomePage() {
  return (
    <>
      <Hero />
      <About />
      <Services />
      <Gallery />
      <Stats />
      <Contact />
    </>
  );
}

// Redirect authenticated admins to Invoice when they open the root URL.
function HomeEntry() {
  const { authenticated, loading } = useAuth();

  // Wait until the existing session has been verified.
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0B0C]" />
    );
  }

  if (authenticated) {
    return <Navigate to="/invoice" replace />;
  }

  return <HomePage />;
}

const adminPaths = [
  "/invoice",
  "/settings",
  "/change-password",
  "/admin/password",
  "/admin/receipts",
];

const authPaths = [
  "/login",
  "/forgot-password",
  "/reset-password",
];

const App = () => {
  const location = useLocation();

  const isAdminPage = adminPaths.includes(location.pathname);
  const isAuthPage = authPaths.includes(location.pathname);

  const hideFooter = isAdminPage || isAuthPage;

  return (
    <div className="relative min-h-screen overflow-x-hidden text-white">
      <BackgroundEffects />

      <PwaUpdatePrompt />
      <ScrollToTop />
      <ScrollToHash />
      <SyncManager />

      <Navbar />

      <main className="relative z-10">
        <Routes>
          {/* Home: authenticated admins go directly to Invoice */}
          <Route path="/" element={<HomeEntry />} />

          {/* Admin Authentication */}
          <Route
            path="/login"
            element={
              <GuestRoute>
                <Login />
              </GuestRoute>
            }
          />

          <Route
            path="/forgot-password"
            element={
              <GuestRoute>
                <ForgotPassword />
              </GuestRoute>
            }
          />

          <Route
            path="/reset-password"
            element={
              <GuestRoute>
                <ResetPassword />
              </GuestRoute>
            }
          />

          {/* Public Receipt Verification */}
          <Route
            path="/verify/:id"
            element={<VerifyReceipt />}
          />

          {/* Protected Admin Pages */}
          <Route
            path="/invoice"
            element={
              <ProtectedRoute>
                <AdminLayout>
                  <Invoice />
                </AdminLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/receipts"
            element={
              <ProtectedRoute>
                <AdminLayout>
                  <ReceiptHistory />
                </AdminLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <AdminLayout>
                  <Settings />
                </AdminLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/change-password"
            element={
              <ProtectedRoute>
                <AdminLayout>
                  <ChangePassword />
                </AdminLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/password"
            element={
              <ProtectedRoute>
                <AdminLayout>
                  <ChangePassword />
                </AdminLayout>
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>

      {!hideFooter && <Footer />}
    </div>
  );
};

export default App;
