import { Fragment, lazy, Suspense, useEffect } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router"
import {
  EventMeta,
  NoIndexMeta,
  PhotographerMeta,
  PhotoMeta,
  StaticPageMeta,
} from "@/seo/RouteMeta"

import { AuthProvider } from "@/context/AuthContext"
import { CartProvider } from "@/context/CartContext"
import { PhotographerProvider } from "@/context/PhotographerContext"
import { useWorkspace, WorkspaceProvider } from "@/context/WorkspaceContext"
import { AuthModal } from "@/components/AuthModal"
import { ContactSupportModal } from "@/components/ContactSupportModal"
import { PageState } from "@/components/PageState"
import { ProtectedRoute } from "@/components/ProtectedRoute"
import ScrollToTop from "@/components/ScrollToTop"
// Shell for all workspace pages: kept eager so it appears immediately on auth
import { PhotographerLayout } from "@/pages/pg/PhotographerLayout"

// Pages are added here as they are migrated from the old app.
const ComingSoonPage = lazy(() =>
  import("@/pages/ComingSoonPage").then((m) => ({
    default: m.ComingSoonPage,
  }))
)
const EventsPage = lazy(() =>
  import("@/pages/EventsPage").then((m) => ({ default: m.EventsPage }))
)
const EventProfile = lazy(() =>
  import("@/pages/EventProfile").then((m) => ({ default: m.EventProfile }))
)
const PhotographerProfile = lazy(() =>
  import("@/pages/PhotographerProfile").then((m) => ({
    default: m.PhotographerProfile,
  }))
)
const Cart = lazy(() =>
  import("@/pages/Cart").then((m) => ({ default: m.Cart }))
)
const CheckoutSuccess = lazy(() =>
  import("@/pages/CheckoutSuccess").then((m) => ({
    default: m.CheckoutSuccess,
  }))
)
const ImageProfile = lazy(() =>
  import("@/pages/ImageProfile").then((m) => ({ default: m.ImageProfile }))
)
const PendingApproval = lazy(() =>
  import("@/pages/pg/PendingApproval").then((m) => ({
    default: m.PendingApproval,
  }))
)
const EventsList = lazy(() =>
  import("@/pages/pg/EventsList").then((m) => ({ default: m.EventsList }))
)
const EventDetail = lazy(() =>
  import("@/pages/pg/event-detail/EventDetail").then((m) => ({
    default: m.EventDetail,
  }))
)
const AdminEventDetail = lazy(() =>
  import("@/pages/pg/AdminEventDetail").then((m) => ({
    default: m.AdminEventDetail,
  }))
)
const SoldPhotos = lazy(() =>
  import("@/pages/pg/SoldPhotos").then((m) => ({ default: m.SoldPhotos }))
)
const Photographers = lazy(() =>
  import("@/pages/pg/Photographers").then((m) => ({ default: m.Photographers }))
)
const UploadPage = lazy(() =>
  import("@/pages/pg/UploadPage").then((m) => ({ default: m.UploadPage }))
)
const OnboardingProfile = lazy(() =>
  import("@/pages/pg/onboarding/OnboardingProfile").then((m) => ({
    default: m.OnboardingProfile,
  }))
)
const PhotographerBilling = lazy(() =>
  import("@/pages/pg/Billing").then((m) => ({
    default: m.PhotographerBilling,
  }))
)
const Receipts = lazy(() =>
  import("@/pages/pg/Receipts").then((m) => ({ default: m.Receipts }))
)
const Settings = lazy(() =>
  import("@/pages/pg/Settings").then((m) => ({ default: m.Settings }))
)
const FAQPage = lazy(() =>
  import("@/pages/FAQPage").then((m) => ({ default: m.FAQPage }))
)
const PrivacyPage = lazy(() =>
  import("@/pages/PrivacyPage").then((m) => ({ default: m.PrivacyPage }))
)
const TermsPage = lazy(() =>
  import("@/pages/TermsPage").then((m) => ({ default: m.TermsPage }))
)
const ClockPage = lazy(() =>
  import("@/pages/ClockPage").then((m) => ({ default: m.ClockPage }))
)

// Workspace pages, served under both /pg and /admin (same pages, role-checked)
/** Admins see all public photos of an event; photographers manage their own */
function EventDetailRoute() {
  const { isAdmin } = useWorkspace()
  return isAdmin ? <AdminEventDetail /> : <EventDetail />
}

const workspacePages = [
  { path: "events", element: <EventsList /> },
  { path: "events/:eventId", element: <EventDetailRoute /> },
  { path: "sold", element: <SoldPhotos /> },
  { path: "receipts", element: <Receipts /> },
  { path: "billing", element: <PhotographerBilling /> },
]

const showComingSoon =
  import.meta.env.VITE_SHOW_COMING_SOON === "true" ||
  (import.meta.env.PROD && import.meta.env.VITE_SHOW_COMING_SOON !== "false")

function App() {
  useEffect(() => {
    // Ensure app boot always lands clean: no search overlay/scroll-lock leftovers
    document.body.style.overflow = ""
    document.body.classList.remove("isSearchMode")
  }, [])

  return (
    <CartProvider>
      <AuthProvider>
        <PhotographerProvider>
          <BrowserRouter>
            <WorkspaceProvider>
              <ScrollToTop />
              <Suspense fallback={null}>
                <Routes>
                  <Route
                    path="/"
                    element={
                      <>
                        <StaticPageMeta page="home" />
                        {showComingSoon ? <ComingSoonPage /> : <EventsPage />}
                      </>
                    }
                  />
                  <Route
                    path="/event/:eventId"
                    element={
                      <>
                        <EventMeta />
                        <EventProfile />
                      </>
                    }
                  />
                  <Route
                    path="/photographer/:id"
                    element={
                      <>
                        <PhotographerMeta />
                        <PhotographerProfile />
                      </>
                    }
                  />
                  <Route
                    path="/photo/:id"
                    element={
                      <>
                        <PhotoMeta />
                        <ImageProfile />
                      </>
                    }
                  />
                  <Route
                    path="/cart"
                    element={
                      <>
                        <NoIndexMeta />
                        <Cart />
                      </>
                    }
                  />
                  <Route
                    path="/cart/success"
                    element={
                      <>
                        <NoIndexMeta />
                        <CheckoutSuccess />
                      </>
                    }
                  />
                  {/* Photographer / admin workspace */}
                  <Route
                    element={
                      <ProtectedRoute>
                        <PhotographerLayout />
                      </ProtectedRoute>
                    }
                  >
                    {["/pg", "/admin"].map((base) => (
                      <Fragment key={base}>
                        {workspacePages.map((page) => (
                          <Route
                            key={page.path}
                            path={`${base}/${page.path}`}
                            element={page.element}
                          />
                        ))}
                      </Fragment>
                    ))}
                    <Route path="/pg/settings" element={<Settings />} />
                    {/* Admin only */}
                    <Route
                      path="/admin/photographers"
                      element={<Photographers />}
                    />
                  </Route>
                  {/* Full-screen upload (outside the workspace layout) */}
                  {["/pg", "/admin"].map((base) => (
                    <Route
                      key={base}
                      path={`${base}/upload`}
                      element={
                        <ProtectedRoute>
                          <UploadPage />
                        </ProtectedRoute>
                      }
                    />
                  ))}
                  <Route
                    path="/pg"
                    element={<Navigate to="/pg/events" replace />}
                  />
                  <Route
                    path="/admin"
                    element={<Navigate to="/admin/events" replace />}
                  />
                  <Route
                    path="/pg/onboarding/profile"
                    element={
                      <ProtectedRoute>
                        <OnboardingProfile />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/pg/pending-approval"
                    element={
                      <ProtectedRoute>
                        <PendingApproval />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/comingsoon"
                    element={
                      <>
                        <NoIndexMeta />
                        <ComingSoonPage />
                      </>
                    }
                  />
                  <Route
                    path="/faq"
                    element={
                      <>
                        <StaticPageMeta page="faq" />
                        <FAQPage />
                      </>
                    }
                  />
                  <Route
                    path="/privacy"
                    element={
                      <>
                        <StaticPageMeta page="privacy" />
                        <PrivacyPage />
                      </>
                    }
                  />
                  <Route
                    path="/terms"
                    element={
                      <>
                        <StaticPageMeta page="terms" />
                        <TermsPage />
                      </>
                    }
                  />
                  <Route
                    path="/clock"
                    element={
                      <>
                        <StaticPageMeta page="clock" />
                        <ClockPage />
                      </>
                    }
                  />
                  <Route
                    path="*"
                    element={
                      <>
                        <NoIndexMeta />
                        <PageState
                          title="Page not found"
                          description="This page doesn't exist or may have moved."
                        />
                      </>
                    }
                  />
                </Routes>
              </Suspense>
              {/* App-wide dialogs, rendered once: open them with their handles */}
              <AuthModal />
              <ContactSupportModal />
            </WorkspaceProvider>
          </BrowserRouter>
        </PhotographerProvider>
      </AuthProvider>
    </CartProvider>
  )
}

export default App
