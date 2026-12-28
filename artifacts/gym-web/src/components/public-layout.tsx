import { useEffect, useState, type ReactNode } from 'react';
import { MapPin, Menu } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { BranchOptions, NativeSelect } from '@/components/fields';
import { Logo } from '@/components/logo';
import { useRegister } from '@/components/register-modal';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useSite } from '@/lib/site';
import { cn } from '@/lib/utils';

const SECTIONS = [
  { id: 'planes', label: 'Planes' },
  { id: 'zonas', label: 'Zonas' },
  { id: 'sedes', label: 'Sedes' },
  { id: 'resultados', label: 'Resultados' },
  { id: 'preguntas', label: 'Preguntas' },
];

export function SectionLink({
  id,
  className,
  children,
  onNavigate,
}: {
  id: string;
  className?: string;
  children: ReactNode;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={`/#${id}`}
      className={className}
      onClick={() => {
        onNavigate?.();
        // Espera a que se cierre el menú o se monte la portada.
        setTimeout(() => document.getElementById(id)?.scrollIntoView(), 80);
      }}
      data-testid={`link-section-${id}`}
    >
      {children}
    </Link>
  );
}

function BranchPicker({ id, className }: { id: string; className?: string }) {
  const { site, branchId, setBranchId } = useSite();
  return (
    <div className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">
        Tu sede
      </label>
      <MapPin
        className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-ink"
        aria-hidden="true"
      />
      <NativeSelect
        id={id}
        value={branchId}
        onChange={(e) => setBranchId(e.target.value)}
        className="pl-9 text-sm font-medium"
        data-testid={`select-${id}`}
      >
        <BranchOptions branches={site.branches} />
      </NativeSelect>
    </div>
  );
}

function Header({ overlay }: { overlay: boolean }) {
  const register = useRegister();
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 border-b transition-colors duration-300',
        overlay && !scrolled ? 'border-transparent' : 'border-border bg-background',
      )}
    >
      <div className="mx-auto flex h-[4.5rem] max-w-[90rem] items-center gap-4 px-4 sm:px-8">
        <Link href="/" className="min-w-0" data-testid="link-home" aria-label="Ir al inicio">
          <Logo />
        </Link>
        <nav className="ml-6 hidden items-center xl:flex" aria-label="Principal">
          {SECTIONS.map((s) => (
            <SectionLink
              key={s.id}
              id={s.id}
              className="px-3 py-3 text-sm font-medium text-foreground/85 underline-offset-8 transition-colors hover:text-foreground hover:underline"
            >
              {s.label}
            </SectionLink>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          <BranchPicker id="nav-branch" className="hidden w-48 md:block" />
          <Link
            href="/cuenta"
            className="hidden px-2 py-3 text-sm font-medium hover:underline xl:block"
            data-testid="link-account"
          >
            Mi cuenta
          </Link>
          <Link
            href="/admin"
            className="hidden px-2 py-3 text-xs text-muted-foreground hover:text-foreground xl:block"
            data-testid="link-admin"
          >
            Portal Admin
          </Link>
          <Button
            onClick={() => register()}
            className="px-4 sm:px-5"
            data-testid="button-nav-register"
          >
            Registrarme
          </Button>
          <Sheet open={menu} onOpenChange={setMenu}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="xl:hidden"
                aria-label="Abrir menú"
                data-testid="button-open-menu"
              >
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent className="flex w-full flex-col overflow-y-auto sm:max-w-md">
              <SheetTitle className="sr-only">Menú</SheetTitle>
              <SheetDescription className="sr-only">Secciones del sitio y sede</SheetDescription>
              <nav className="mt-12 flex flex-col" aria-label="Menú móvil">
                {SECTIONS.map((s) => (
                  <SectionLink
                    key={s.id}
                    id={s.id}
                    onNavigate={() => setMenu(false)}
                    className="border-b border-border pb-3 pt-4 font-display text-4xl font-bold tracking-tight"
                  >
                    {s.label}
                  </SectionLink>
                ))}
              </nav>
              <div className="mt-6">
                <p className="mb-2 text-sm text-muted-foreground">Tu sede</p>
                <BranchPicker id="menu-branch" />
              </div>
              <div className="mt-auto flex justify-between pt-8 text-sm">
                <Link
                  href="/cuenta"
                  className="py-3 font-semibold"
                  onClick={() => setMenu(false)}
                  data-testid="link-menu-account"
                >
                  Mi cuenta
                </Link>
                <Link
                  href="/admin"
                  className="py-3 text-muted-foreground"
                  onClick={() => setMenu(false)}
                  data-testid="link-menu-admin"
                >
                  Portal Admin
                </Link>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  const { site } = useSite();
  const { brand, branches } = site;
  const cities = [...new Set(branches.map((b) => b.city))];
  const link = 'inline-block py-1.5 text-muted-foreground hover:text-foreground hover:underline';
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto grid max-w-[90rem] gap-10 px-4 py-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-muted-foreground">{brand.tagline}</p>
          <a
            href={`mailto:${brand.contactEmail}`}
            className="mt-3 inline-block break-all py-1.5 font-semibold underline-offset-4 hover:underline"
            data-testid="link-contact-email"
          >
            {brand.contactEmail}
          </a>
        </div>
        <div>
          <h2 className="mb-2 font-semibold">Ciudades</h2>
          <ul>
            {cities.map((city) => (
              <li key={city}>
                <SectionLink id="sedes" className={link}>
                  {city}
                </SectionLink>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-2 font-semibold">Legal</h2>
          <ul>
            <li>
              <Link href="/privacidad" className={link} data-testid="link-privacy">
                Privacidad y habeas data
              </Link>
            </li>
            <li>
              <Link href="/terminos" className={link} data-testid="link-terms">
                Términos y condiciones
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="mb-2 font-semibold">Acceso</h2>
          <ul>
            <li>
              <Link href="/cuenta" className={link} data-testid="link-footer-account">
                Mi cuenta
              </Link>
            </li>
            <li>
              <Link href="/admin" className={link} data-testid="link-footer-admin">
                Portal Admin
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <p className="mx-auto max-w-[90rem] px-4 pb-8 text-sm text-muted-foreground sm:px-8">
        {new Date().getFullYear()} {brand.name}
      </p>
    </footer>
  );
}

export function PublicLayout({
  children,
  overlay = false,
}: {
  children: ReactNode;
  overlay?: boolean;
}) {
  const [location] = useLocation();
  useEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location]);
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header overlay={overlay} />
      <main className={cn('flex-1', !overlay && 'pt-[4.5rem]')}>{children}</main>
      <Footer />
    </div>
  );
}
