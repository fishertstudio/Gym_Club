import { Link } from 'wouter';
import type { LegalSection } from '@workspace/api-client-react';
import { PublicLayout } from '@/components/public-layout';
import { usePageTitle, useSite } from '@/lib/site';

function LegalPage({
  title,
  sections,
  other,
}: {
  title: string;
  sections: LegalSection[];
  other: { href: string; label: string };
}) {
  usePageTitle(title);
  const { brand } = useSite().site;
  return (
    <PublicLayout>
      <div className="mx-auto max-w-[90rem] px-4 py-14 sm:px-8 sm:py-20">
        <h1 className="max-w-4xl font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.03em] sm:text-7xl">
          {title}
        </h1>
        <div className="mt-12 grid gap-12 lg:grid-cols-[18rem_1fr] lg:gap-20">
          <nav className="self-start border-t border-border pt-4 lg:sticky lg:top-24" aria-label="Contenido">
            <ol>
              {sections.map((s, i) => (
                <li key={s.title}>
                  <a
                    href={`#seccion-${i + 1}`}
                    className="block py-1.5 text-muted-foreground hover:text-foreground"
                    data-testid={`link-legal-${i}`}
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="max-w-[68ch]">
            {sections.map((s, i) => (
              <section key={s.title} id={`seccion-${i + 1}`} className="mb-11">
                <h2 className="font-display text-3xl font-bold leading-tight tracking-tight">
                  {s.title}
                </h2>
                <p className="mt-3 whitespace-pre-line text-lg leading-relaxed text-foreground/85">
                  {s.body}
                </p>
              </section>
            ))}
            <div className="flex flex-wrap gap-x-8 gap-y-2 border-t border-border pt-6 font-semibold">
              <Link
                href={other.href}
                className="py-2 underline underline-offset-4"
                data-testid="link-other-legal"
              >
                {other.label}
              </Link>
              <a
                href={`mailto:${brand.contactEmail}`}
                className="break-all py-2 underline underline-offset-4"
                data-testid="link-legal-email"
              >
                {brand.contactEmail}
              </a>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function Privacidad() {
  return (
    <LegalPage
      title="Privacidad y habeas data"
      sections={useSite().site.privacyPolicy}
      other={{ href: '/terminos', label: 'Leer los términos y condiciones' }}
    />
  );
}

export function Terminos() {
  return (
    <LegalPage
      title="Términos y condiciones"
      sections={useSite().site.terms}
      other={{ href: '/privacidad', label: 'Leer la política de privacidad' }}
    />
  );
}
