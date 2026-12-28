import { useState, type ComponentType } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Plug,
  ShieldCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { Link, Route, Switch, useLocation } from 'wouter';
import {
  getGetAdminMeQueryKey,
  getGetSiteInfoQueryKey,
  getListPlansQueryKey,
  useGetAdminMe,
  useLogoutAdmin,
  type AdminUser,
  type AdminUserRole,
} from '@workspace/api-client-react';
import { LoadError } from '@/components/feedback';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { ROLE_LABEL, readError } from '@/lib/format';
import { usePageTitle } from '@/lib/site';
import { cn } from '@/lib/utils';
import { AdminLoginScreen } from './admin-login';
import { AdminContext } from './context';
import Bitacora from './bitacora';
import Dashboard from './dashboard';
import Equipo from './equipo';
import Integraciones from './integraciones';
import Planes from './planes';
import Seguridad, { PasswordForm } from './seguridad';
import Socios from './socios';

interface Section {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  page: ComponentType;
  roles: AdminUserRole[];
}

const ALL: AdminUserRole[] = ['super_admin', 'reception_admin', 'readonly_analyst'];
const SECTIONS: Section[] = [
  { href: '/admin', label: 'Resumen', icon: LayoutDashboard, page: Dashboard, roles: ALL },
  { href: '/admin/socios', label: 'Socios', icon: Users, page: Socios, roles: ALL },
  { href: '/admin/planes', label: 'Planes', icon: CreditCard, page: Planes, roles: ['super_admin'] },
  {
    href: '/admin/bitacora',
    label: 'Bitácora',
    icon: ClipboardList,
    page: Bitacora,
    roles: ['super_admin', 'readonly_analyst'],
  },
  { href: '/admin/equipo', label: 'Equipo', icon: UserCog, page: Equipo, roles: ['super_admin'] },
  {
    href: '/admin/integraciones',
    label: 'Integraciones',
    icon: Plug,
    page: Integraciones,
    roles: ['super_admin'],
  },
  {
    href: '/admin/seguridad',
    label: 'Mi seguridad',
    icon: ShieldCheck,
    page: Seguridad,
    roles: ALL,
  },
];

function useSignOut() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const logout = useLogoutAdmin();
  const signOut = () =>
    logout.mutate(undefined, {
      onSuccess: () => {
        // Borra los datos administrativos y conserva solo el contenido público.
        const keep: string[] = [getGetSiteInfoQueryKey()[0], getListPlansQueryKey()[0]];
        const meKey = getGetAdminMeQueryKey();
        queryClient.removeQueries({
          predicate: (q) =>
            !keep.includes(String(q.queryKey[0])) && q.queryKey[0] !== meKey[0],
        });
        navigate('/admin');
        void queryClient.resetQueries({ queryKey: meKey });
      },
      onError: (error) =>
        toast({
          variant: 'destructive',
          title: 'No se pudo cerrar la sesión',
          description: readError(error).message,
        }),
    });
  return { signOut, pending: logout.isPending };
}

function SideNav({ admin, onNavigate }: { admin: AdminUser; onNavigate?: () => void }) {
  const [location] = useLocation();
  const { signOut, pending } = useSignOut();
  return (
    <div className="flex h-full flex-col">
      <Link href="/admin" onClick={onNavigate} className="px-5 py-5" data-testid="link-admin-home">
        <Logo />
      </Link>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Portal administrativo">
        {SECTIONS.filter((s) => s.roles.includes(admin.role)).map(({ href, label, icon: Icon }) => {
          const active = location === href;
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-md px-3 text-[0.9375rem] font-medium transition-colors',
                active
                  ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                  : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground',
              )}
              data-testid={`link-admin-${href.split('/')[2] ?? 'resumen'}`}
            >
              <Icon className="size-[1.125rem]" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-sidebar-border p-5">
        <p className="truncate font-semibold" data-testid="text-admin-name">
          {admin.name}
        </p>
        <p className="text-sm text-muted-foreground" data-testid="text-admin-role">
          {ROLE_LABEL[admin.role]}
        </p>
        <Button
          variant="outline"
          className="mt-4 w-full"
          onClick={signOut}
          disabled={pending}
          data-testid="button-admin-logout"
        >
          <LogOut /> {pending ? 'Cerrando' : 'Cerrar sesión'}
        </Button>
      </div>
    </div>
  );
}

function Denied() {
  return (
    <div className="max-w-xl py-10">
      <h1 className="font-display text-4xl font-bold tracking-tight">
        Esta sección no está disponible para ti
      </h1>
      <p className="mt-3 text-muted-foreground">
        La dirección no existe o tu rol no tiene permiso para verla.
      </p>
      <Button asChild className="mt-6">
        <Link href="/admin" data-testid="link-back-dashboard">
          Volver al resumen
        </Link>
      </Button>
    </div>
  );
}

function Shell({ admin }: { admin: AdminUser }) {
  const [menu, setMenu] = useState(false);
  return (
    <AdminContext.Provider value={admin}>
      <div className="min-h-[100dvh] lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-[100dvh] border-r border-sidebar-border bg-sidebar lg:block">
          <SideNav admin={admin} />
        </aside>
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-sidebar px-4 lg:hidden">
          <Logo />
          <Sheet open={menu} onOpenChange={setMenu}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="Abrir menú"
                data-testid="button-admin-menu"
              >
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[18rem] bg-sidebar p-0">
              <SheetTitle className="sr-only">Menú administrativo</SheetTitle>
              <SheetDescription className="sr-only">Secciones del portal</SheetDescription>
              <SideNav admin={admin} onNavigate={() => setMenu(false)} />
            </SheetContent>
          </Sheet>
        </header>
        <main className="min-w-0 px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
          <Switch>
            {SECTIONS.filter((s) => s.roles.includes(admin.role)).map((s) => (
              <Route key={s.href} path={s.href} component={s.page} />
            ))}
            <Route component={Denied} />
          </Switch>
        </main>
      </div>
    </AdminContext.Provider>
  );
}

function ForcedPassword({ admin }: { admin: AdminUser }) {
  const { signOut, pending } = useSignOut();
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-lg flex-col justify-center px-4 py-12">
      <Logo />
      <h1 className="mt-12 font-display text-5xl font-extrabold leading-[0.95] tracking-tight">
        Cambia tu contraseña
      </h1>
      <p className="mb-8 mt-4 text-lg text-muted-foreground">
        {admin.name}, tu contraseña actual es temporal. Crea una propia para entrar al portal.
      </p>
      <PasswordForm />
      <Button
        variant="ghost"
        className="mt-4 self-start"
        onClick={signOut}
        disabled={pending}
        data-testid="button-forced-logout"
      >
        <LogOut /> Cerrar sesión
      </Button>
    </main>
  );
}

export default function AdminApp() {
  usePageTitle('Portal Admin');
  const me = useGetAdminMe({
    query: { queryKey: getGetAdminMeQueryKey(), retry: false, staleTime: 60_000 },
  });

  if (me.isError && readError(me.error).status === 401) return <AdminLoginScreen />;
  if (me.data) {
    return me.data.mustChangePassword ? <ForcedPassword admin={me.data} /> : <Shell admin={me.data} />;
  }
  if (me.isError) {
    return (
      <main className="mx-auto flex min-h-[100dvh] max-w-2xl flex-col justify-center p-5">
        <LoadError
          title="El portal no responde"
          error={me.error}
          onRetry={() => void me.refetch()}
        />
      </main>
    );
  }
  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-[16.5rem_1fr]" aria-busy="true">
      <div className="hidden space-y-3 border-r border-border p-5 lg:block">
        <Skeleton className="mb-8 h-9 w-full" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-11" />
        ))}
      </div>
      <div className="space-y-6 p-6 lg:p-10">
        <Skeleton className="h-12 w-56" />
        <Skeleton className="h-36" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
