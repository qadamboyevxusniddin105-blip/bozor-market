import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage.tsx'
import CartPage from './pages/CartPage.tsx'
import CheckoutPage from './pages/CheckoutPage.tsx'
import OrderPage from './pages/OrderPage.tsx'
import NotFoundPage from './pages/NotFoundPage.tsx'
import { useCatalog } from './store/catalog.ts'
import { LoadingScreen } from './components/ui/LoadingScreen.tsx'
import { RequireAccount } from './components/RequireAccount.tsx'
import { useAuth } from './store/auth.ts'
import AuthPage from './pages/AuthPage.tsx'

const StorePage = lazy(() => import('./pages/StorePage.tsx'))

export default function App() {
  const load = useCatalog((s) => s.load)
  const initAuth = useAuth((s) => s.init)
  useEffect(() => {
    void load()
    void initAuth()
  }, [load, initAuth])
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route
        path="/store"
        element={
          <RequireAccount>
            <Suspense fallback={<LoadingScreen label="Opening the store doors…" />}>
              <StorePage />
            </Suspense>
          </RequireAccount>
        }
      />
      <Route path="/cart" element={<CartPage />} />
      <Route
        path="/checkout"
        element={
          <RequireAccount>
            <CheckoutPage />
          </RequireAccount>
        }
      />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/order/:id" element={<OrderPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
