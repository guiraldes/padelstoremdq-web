import { Suspense, lazy, useEffect } from "react";
import VisitorBanner from "./components/VisitorBanner";
import { ChristmasTree, SantaSleigh, Snowfall } from "./components/Christmas";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { CartProvider } from "./context/CartContext";
import { AccountProvider } from "./context/AccountContext";
import { CurrencyProvider } from "./context/CurrencyContext";
import Header from "./components/Header";
import Footer from "./components/Footer";
import CartDrawer from "./components/CartDrawer";
import WhatsAppFab from "./components/WhatsAppFab";
import HomeViewSwitch from "./components/HomeViewSwitch";
import { useHomeView } from "./lib/homeView";
import Home from "./pages/Home";

const HomeSimple = lazy(() => import("./pages/HomeSimple"));
const Shop = lazy(() => import("./pages/Shop"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const Offers = lazy(() => import("./pages/Offers"));
const Season = lazy(() => import("./pages/Season"));
const Advisor = lazy(() => import("./pages/Advisor"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Brands = lazy(() => import("./pages/Brands"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Account = lazy(() => import("./pages/Account"));

function ScrollToTop() {
  const [location] = useLocation();

  useEffect(() => {
    if (location.includes("#")) return;
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location]);

  return null;
}

function PageFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="h-10 w-10 animate-spin rounded-full border border-ivory/15 border-t-gold" />
    </div>
  );
}

/** Inicio: la página pro es la entrada; la simple es opcional. */
function HomePage() {
  return useHomeView() === "simple" ? <HomeSimple /> : <Home />;
}

/** Decoración de temporada: la página simple va sin nada que tape los productos. */
function SeasonDecor() {
  const [location] = useLocation();
  const view = useHomeView();
  if (location === "/" && view === "simple") return null;
  return (
    <>
      <Snowfall />
      <SantaSleigh />
      <ChristmasTree />
    </>
  );
}

function Router() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Switch>
        <Route path="/" component={HomePage} />
        <Route path="/tienda" component={Shop} />
        <Route path="/tienda/:categoria" component={Shop} />
        <Route path="/producto/:slug" component={ProductDetail} />
        <Route path="/ofertas" component={Offers} />
        <Route path="/marcas" component={Brands} />
        <Route path="/asesor" component={Advisor} />
        <Route path="/nosotros" component={About} />
        <Route path="/contacto" component={Contact} />
        <Route path="/cuenta" component={Account} />
        <Route path="/temporada" component={Season} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark" switchable>
        <CurrencyProvider>
        <TooltipProvider>
          <AccountProvider>
          <CartProvider>
            <Toaster />
            <ScrollToTop />
            <div className="flex min-h-screen flex-col">
              <VisitorBanner />
              <HomeViewSwitch />
              <Header />
              <main className="flex-1">
                <Router />
              </main>
              <Footer />
              <CartDrawer />
              <WhatsAppFab />
              <SeasonDecor />
            </div>
          </CartProvider>
          </AccountProvider>
        </TooltipProvider>
        </CurrencyProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
