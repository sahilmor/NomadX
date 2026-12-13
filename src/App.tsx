import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import LoadingSpinner from "./components/LoadingSpinner";
import Header from "./components/Header";
import Footer from "./components/Footer";
import Index from "./pages/Index";

// Route-level code splitting: the landing page no longer ships the map,
// budget and trip-editor code to first-time visitors.
const Dashboard = lazy(() => import("./pages/Dashboard"));
const TripCreator = lazy(() => import("./pages/TripCreator"));
const TripDetail = lazy(() => import("./pages/TripDetail"));
const MyTrips = lazy(() => import("./pages/MyTrips"));
const PrintSummary = lazy(() => import("./pages/PrintSummary"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Friends = lazy(() => import("./pages/Friends"));
const Inspirations = lazy(() => import("./pages/Inspiration"));
const InspirationDetail = lazy(() => import("./pages/InspirationDetail"));
const PublicTrip = lazy(() => import("./pages/PublicTrip"));
const JoinTrip = lazy(() => import("./pages/JoinTrip"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Privacy = lazy(() => import("./pages/Legal").then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import("./pages/Legal").then((m) => ({ default: m.Terms })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const MainLayout = () => (
  <>
    <Header />
    <main className="pt-16">
      <Suspense fallback={<LoadingSpinner fullscreen text="Loading..." />}>
        <Outlet />
      </Suspense>
    </main>
    <Footer />
  </>
);

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <BrowserRouter>
          <AuthProvider>
            <Suspense fallback={<LoadingSpinner fullscreen text="Loading..." />}>
              <Routes>
                <Route element={<MainLayout />}>
                  <Route path="/" element={<Index />} />
                  {/* Public: templates are an acquisition page, share links are read-only */}
                  <Route path="/inspirations" element={<Inspirations />} />
                  <Route path="/inspirations/:id" element={<InspirationDetail />} />
                  <Route path="/t/:publicId" element={<PublicTrip />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/terms" element={<Terms />} />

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
                  </Route>
                </Route>

                {/* Auth-style pages without the main header */}
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/join/:code" element={<JoinTrip />} />

                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
