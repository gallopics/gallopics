import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { ClerkProvider } from "@clerk/clerk-react"
import { QueryClientProvider } from "@tanstack/react-query"

import "./index.css"

import { initAnalytics } from "@/lib/analytics"
import { takeCheckoutSessionIdFromUrl } from "@/lib/checkoutSession"
import { queryClient } from "@/data/queryClient"
import { Toaster } from "@/components/ui/toast"

import App from "./App.tsx"

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

// Before analytics: Stripe's checkout session id must not reach page views
takeCheckoutSessionIdFromUrl()
// Google Tag Manager; loads nothing unless VITE_GTM_ID is set
initAnalytics()

async function unregisterServiceWorkers() {
  if (!("serviceWorker" in navigator)) {
    return
  }

  const registrations = await navigator.serviceWorker.getRegistrations()
  await Promise.all(
    registrations.map((registration) => registration.unregister())
  )
}

unregisterServiceWorkers().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      {clerkPublishableKey ? (
        <ClerkProvider publishableKey={clerkPublishableKey}>
          <QueryClientProvider client={queryClient}>
            <Toaster>
              <App />
            </Toaster>
          </QueryClientProvider>
        </ClerkProvider>
      ) : (
        <div className="p-6">Missing `VITE_CLERK_PUBLISHABLE_KEY`.</div>
      )}
    </StrictMode>
  )
})
