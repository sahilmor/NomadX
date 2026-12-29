import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useLayoutEffect } from "react";
import { BrowserRouter, Routes, Route, Outlet, useMatch, useLocation, useNavigationType } from "react-router-dom";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import NotFound from "./pages/NotFound";
import ProtectedRoute from "./components/ProtectedRoute";
import LoadingSpinner from "./components/LoadingSpinner";
import PageErrorBoundary from "./components/PageErrorBoundary";
import { AuthProvider } from "@/contexts/AuthContext";
import Header from "./components/Header"; // Import the Header
import Footer from "./components/Footer";


// Route-level code splitting: the landing/login pages ship without Leaflet
// and the trip screens, which load on demand.
const Dashboard = lazy(() => import("./pages/Dashboard"));
const JoinTrip = lazy(() => import("./pages/JoinTrip"));
const TripCreator = lazy(() => import("./pages/TripCreator"));
const Notifications = lazy(() => import("./pages/Notifications"));
const PrintSummary = lazy(() => import("./pages/PrintSummary"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const TripDetail = lazy(() => import("./pages/TripDetail"));
const MyTrips = lazy(() => import("./pages/MyTrips"));
const Friends = lazy(() => import("./pages/Friends"));
const PublicTrip = lazy(() => import("./pages/PublicTrip"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Legal = lazy(() => import("./pages/Legal"));

const queryClient = new QueryClient();

// Every on-demand page needs this around it: without it, opening one blanks the app.
const Page = () => {
  const { pathname } = useLocation();
  const how = useNavigationType();
  // New pages open at the top. Going back keeps the browser's own position.
  useLayoutEffect(() => {
    if (how !== "POP") window.scrollTo(0, 0);
  }, [pathname, how]);
  return (
    <PageErrorBoundary path={pathname}>
      <Suspense fallback={<LoadingSpinner text="Loading..." />}>
        <Outlet />
      </Suspense>
    </PageErrorBoundary>
  );
};

// Create a layout component to wrap pages with the header
const MainLayout = () => {
  const onTrip = useMatch("/my-trips/:tripId");
  const onLanding = useLocation().pathname === "/";
  return (
    <>
      <Header />
      {/* Padding to avoid content hiding behind the fixed header */}
      <main className={onLanding ? "" : "min-h-screen pt-14 sm:pt-16"}>
        <Page />
      </main>
      {/* The trip page is a full-height map with its own bottom bar on phones. */}
      {!onTrip && <Footer />}
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Routes with the main floating header */}
            <Route element={<MainLayout />}>
              <Route path="/" element={<Index />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/my-trips" element={<MyTrips />} />
                <Route path="/trip/new" element={<TripCreator />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/my-trips/:tripId/summary" element={<PrintSummary />} />
                <Route path="/my-trips/:tripId" element={<TripDetail />} />
                <Route path="/friends" element={<Friends />} />
                <Route path="/join/:code" element={<JoinTrip />} />
              </Route>

              {/* Public share links — no auth, but still branded */}
              <Route path="/t/:publicId" element={<PublicTrip />} />
              <Route path="/privacy" element={<Legal />} />
              <Route path="/terms" element={<Legal />} />
            </Route>

            {/* Auth routes can have their own layout (without the main header) */}
            <Route element={<Page />}>
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ResetPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;