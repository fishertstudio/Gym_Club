import { lazy, Suspense, type ReactNode } from 'react';
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { getGetAdminMeQueryKey } from '@workspace/api-client-react';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { RegisterProvider } from '@/components/register-modal';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { readError } from '@/lib/format';
import { SiteProvider } from '@/lib/site';
import Cuenta from '@/pages/cuenta';
import Home from '@/pages/home';
import { Privacidad, Terminos } from '@/pages/legal';
import NotFound from '@/pages/not-found';
import Registro from '@/pages/registro';

const AdminApp = lazy(() => import('@/pages/admin/admin-app'));

const adminMeKey = getGetAdminMeQueryKey();

const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({
    // Una sesión administrativa vencida devuelve al inicio de sesión.
    onError: (error, query) => {
      const key = String(query.queryKey[0]);
      if (
        readError(error).status === 401 &&
        key.startsWith('/api/admin') &&
        key !== adminMeKey[0]
      ) {
        void queryClient.invalidateQueries({ queryKey: adminMeKey });
      }
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) => {
        const status = readError(error).status;
        return (status === undefined || status >= 500) && count < 2;
      },
    },
  },
});

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Suspense fallback={<div className="min-h-[100dvh]" aria-busy="true" />}>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/registro" component={Registro} />
          <Route path="/cuenta" component={Cuenta} />
          <Route path="/privacidad" component={Privacidad} />
          <Route path="/terminos" component={Terminos} />
          <Route path="/admin/*?" component={AdminApp} />
          <Route component={NotFound} />
        </Switch>
      </Suspense>
    </RoutedErrorBoundary>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <SiteProvider>
            <RegisterProvider>
              <Router />
            </RegisterProvider>
          </SiteProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
