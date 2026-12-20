import { lazy, Suspense, useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from 'react-router-dom';
import { ContentProvider, useContent } from './context/ContentContext';
import { OrdersProvider } from './context/OrdersContext';
import { RfqProvider } from './context/RfqContext';
import { CompareProvider } from './context/CompareContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { RfqDrawer } from './components/RfqDrawer';
import { CompareBar } from './components/CompareBar';
import { Toast } from './components/Toast';
import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { ProductPage } from './pages/ProductPage';
import { VendorsPage } from './pages/VendorsPage';
import { BomPage } from './pages/BomPage';
import { ComparePage } from './pages/ComparePage';
import { DeliveryPage } from './pages/DeliveryPage';
import { NewsPage } from './pages/NewsPage';
import { AboutPage } from './pages/AboutPage';
import { ContactsPage } from './pages/ContactsPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { LEGACY_CATEGORY_REDIRECTS } from './data/categories';

const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, search]);
  return null;
}

function LegacyCategoryOrSlug() {
  const { categorySlug } = useParams<{ categorySlug: string }>();
  if (categorySlug && /^\d+$/.test(categorySlug)) {
    const target = LEGACY_CATEGORY_REDIRECTS[categorySlug] ?? '/catalog';
    return <Navigate to={target} replace />;
  }
  return <CatalogPage />;
}

function LegacyProductRedirect() {
  const { products } = useContent();
  const { legacyProductId } = useParams<{ legacyProductId: string }>();
  const numericId = legacyProductId ? parseInt(legacyProductId, 10) : NaN;
  const matched = Number.isFinite(numericId)
    ? products.find((p) => p.legacyId === numericId)
    : undefined;
  if (matched) {
    return <Navigate to={`/product/${matched.slug}`} replace />;
  }
  return <Navigate to="/catalog" replace />;
}

export function App() {
  const routerBase =
    import.meta.env.BASE_URL === '/' ? '/' : import.meta.env.BASE_URL.replace(/\/$/, '');

  return (
    <ContentProvider>
      <OrdersProvider>
        <RfqProvider>
          <CompareProvider>
            <BrowserRouter basename={routerBase}>
              <ScrollToTop />
              <div className="min-h-screen flex flex-col bg-[#F6F7FA] text-[#0F172A]">
                <Header />
                <main className="flex-1">
                  <Suspense
                    fallback={
                      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 text-sm text-[#475569]">
                        Загрузка раздела...
                      </div>
                    }
                  >
                    <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/catalog" element={<CatalogPage />} />
                      <Route path="/catalog/:categorySlug" element={<LegacyCategoryOrSlug />} />
                      <Route path="/catalog/:legacyCatId/:legacyProductId" element={<LegacyProductRedirect />} />
                      <Route path="/product/:slug" element={<ProductPage />} />
                      <Route path="/vendors" element={<VendorsPage />} />
                      <Route path="/proizvoditeli" element={<Navigate to="/vendors" replace />} />
                      <Route path="/bom" element={<Navigate to="/quick-order" replace />} />
                      <Route path="/quick-order" element={<BomPage />} />
                      <Route path="/compare" element={<ComparePage />} />
                      <Route path="/delivery" element={<DeliveryPage />} />
                      <Route path="/news" element={<NewsPage />} />
                      <Route path="/about" element={<AboutPage />} />
                      <Route path="/contacts" element={<ContactsPage />} />
                      <Route path="/privacy" element={<PrivacyPage />} />
                      <Route path="/admin" element={<AdminPage />} />
                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </Suspense>
                </main>
                <Footer />
                <CompareBar />
                <RfqDrawer />
                <Toast />
              </div>
            </BrowserRouter>
          </CompareProvider>
        </RfqProvider>
      </OrdersProvider>
    </ContentProvider>
  );
}

export default App;
