import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  getGetSiteInfoQueryKey,
  useGetSiteInfo,
  type Branch,
  type SiteInfo,
} from '@workspace/api-client-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { applyBrandTheme } from '@/lib/theme';
import { readError } from '@/lib/format';

interface SiteContextValue {
  site: SiteInfo;
  branchId: string;
  branch: Branch | undefined;
  setBranchId: (id: string) => void;
}

const SiteContext = createContext<SiteContextValue | null>(null);
const BRANCH_KEY = 'sede-preferida';

function readStoredBranch(): string | null {
  try {
    return localStorage.getItem(BRANCH_KEY);
  } catch {
    return null;
  }
}

export function SiteProvider({ children }: { children: ReactNode }) {
  const query = useGetSiteInfo({
    query: { queryKey: getGetSiteInfoQueryKey(), staleTime: 5 * 60_000 },
  });
  const site = query.data;
  const [chosen, setChosen] = useState<string | null>(readStoredBranch);

  useLayoutEffect(() => {
    if (site) applyBrandTheme(site.brand);
  }, [site]);

  const setBranchId = useCallback((id: string) => {
    setChosen(id);
    try {
      localStorage.setItem(BRANCH_KEY, id);
    } catch {
      // Sin almacenamiento disponible: la sede se conserva solo en esta visita.
    }
  }, []);

  const value = useMemo<SiteContextValue | null>(() => {
    if (!site) return null;
    const find = (id: string | null) => site.branches.find((b) => b.id === id);
    const branch = find(chosen) ?? find(site.brand.defaultBranchId) ?? site.branches[0];
    return { site, branch, branchId: branch?.id ?? '', setBranchId };
  }, [site, chosen, setBranchId]);

  if (value) return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;

  if (query.isError) {
    return (
      <main className="flex min-h-[100dvh] items-end p-6 sm:p-12">
        <div className="max-w-xl">
          <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight">
            No pudimos abrir el sitio
          </h1>
          <p className="mt-4 text-lg text-muted-foreground" data-testid="text-site-error">
            {readError(query.error).message}
          </p>
          <Button
            className="mt-8"
            size="lg"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            data-testid="button-retry-site"
          >
            Reintentar
          </Button>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col p-5 sm:p-8" aria-busy="true" aria-label="Cargando">
      <div className="flex justify-between">
        <Skeleton className="h-9 w-44" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="mt-auto space-y-4 pb-16">
        <Skeleton className="h-14 w-full max-w-3xl sm:h-20" />
        <Skeleton className="h-14 w-3/4 max-w-xl sm:h-20" />
        <Skeleton className="h-5 w-full max-w-md" />
      </div>
    </div>
  );
}

export function useSite(): SiteContextValue {
  const value = useContext(SiteContext);
  if (!value) throw new Error('useSite debe usarse dentro de SiteProvider');
  return value;
}

export function usePageTitle(page?: string) {
  const { site } = useSite();
  const name = site.brand.name;
  useEffect(() => {
    document.title = page ? `${page} | ${name}` : name;
  }, [page, name]);
}
