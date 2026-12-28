import { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, MapPin } from 'lucide-react';
import type { Branch, Zone } from '@workspace/api-client-react';
import { PlanSection } from '@/components/plan-section';
import { PublicLayout, SectionLink } from '@/components/public-layout';
import { useRegister } from '@/components/register-modal';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { usePageTitle, useSite } from '@/lib/site';
import { cn } from '@/lib/utils';

const image = (name: string) => `${import.meta.env.BASE_URL}images/${name}.jpg`;
const wrap = 'mx-auto max-w-[90rem] px-4 sm:px-8';

function isWeekendInColombia(): boolean {
  const day = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: 'America/Bogota',
  }).format(new Date());
  return day === 'Sat' || day === 'Sun';
}

function Hero() {
  const { site, branch } = useSite();
  const register = useRegister();
  const { heroTitle, heroSubtitle } = site.brand;
  const weekend = isWeekendInColombia();
  const long = heroTitle.length > 44;

  return (
    <section className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-card">
      <img
        src={image('hero')}
        alt=""
        fetchPriority="high"
        className="absolute inset-0 size-full object-cover object-[72%_30%] lg:left-auto lg:w-[78%] lg:object-[60%_35%]"
      />
      <div
        className="absolute inset-0 bg-linear-to-t from-background via-background/70 to-background/30 lg:bg-linear-to-r lg:from-background lg:via-background/75 lg:to-transparent"
        aria-hidden="true"
      />
      <div
        className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-background to-transparent"
        aria-hidden="true"
      />

      <div className={cn(wrap, 'relative mt-auto w-full pb-10 pt-36')}>
        <h1
          className={cn(
            'max-w-[14ch] animate-rise font-display font-extrabold tracking-[-0.04em]',
            long
              ? 'max-w-[18ch] text-[clamp(2.75rem,6.6vw,6.75rem)] leading-[0.92]'
              : 'text-[clamp(3.25rem,9vw,9rem)] leading-[0.92]',
          )}
          data-testid="text-hero-title"
        >
          {heroTitle}
        </h1>
        <p className="mt-6 max-w-xl animate-rise text-lg leading-relaxed text-foreground/90 [animation-delay:90ms] sm:text-xl">
          {heroSubtitle}
        </p>
        <div className="mt-8 flex animate-rise flex-wrap items-center gap-x-6 gap-y-3 [animation-delay:160ms]">
          <Button
            size="lg"
            className="max-sm:w-full"
            onClick={() => register()}
            data-testid="button-hero-register"
          >
            Registrarme <ArrowRight />
          </Button>
          <SectionLink
            id="planes"
            className="inline-flex items-center gap-2 py-3 font-semibold underline-offset-8 hover:underline"
          >
            Comparar planes <ArrowDown className="size-4" />
          </SectionLink>
          <SectionLink
            id="sedes"
            className="inline-flex items-center gap-2 py-3 font-semibold underline-offset-8 hover:underline"
          >
            Buscar sede <MapPin className="size-4" />
          </SectionLink>
        </div>
      </div>

      {branch ? (
        <div className="relative border-t border-foreground/20 bg-background/80">
          <dl
            className={cn(
              wrap,
              'grid grid-cols-2 gap-x-6 gap-y-4 py-5 text-sm lg:grid-cols-[1.4fr_1fr_1fr]',
            )}
            data-testid="text-hero-branch"
          >
            <div className="max-lg:col-span-2">
              <dt className="text-muted-foreground">Tu sede en {branch.city}</dt>
              <dd className="mt-0.5 text-base font-semibold">
                {branch.name}, {branch.address}
              </dd>
            </div>
            <div>
              <dt className={weekend ? 'text-muted-foreground' : 'font-semibold text-ink'}>
                {weekend ? 'Entre semana' : 'Hoy, entre semana'}
              </dt>
              <dd className="mt-0.5 text-base font-semibold tabular-nums">{branch.weekdayHours}</dd>
            </div>
            <div>
              <dt className={weekend ? 'font-semibold text-ink' : 'text-muted-foreground'}>
                {weekend ? 'Hoy, fin de semana' : 'Fin de semana'}
              </dt>
              <dd className="mt-0.5 text-base font-semibold tabular-nums">{branch.weekendHours}</dd>
            </div>
          </dl>
        </div>
      ) : null}
    </section>
  );
}

const ZONE_IMAGES: [RegExp, string][] = [
  [/cardio|correr|trote|cinta/i, 'cardio'],
  [/grup|clase|funcional|cycling|spinning|yoga|hiit/i, 'grupo'],
  [/vest|locker|ducha|spa|recupera|sauna|h[uú]med|bienestar/i, 'vestier'],
  [/fuerza|peso|muscul|potencia/i, 'fuerza'],
];

function zoneImage(zone: Zone): string {
  const byTitle = ZONE_IMAGES.find(([re]) => re.test(zone.title));
  const match = byTitle ?? ZONE_IMAGES.find(([re]) => re.test(zone.description));
  return match?.[1] ?? 'detalle';
}

function Zones() {
  const { zones } = useSite().site;
  const [active, setActive] = useState(0);
  const current = zones[active] ? zoneImage(zones[active]) : 'fuerza';

  return (
    <section id="zonas" className="border-y border-border bg-card">
      <div className="grid lg:grid-cols-2">
        <div className="relative hidden bg-background lg:block">
          <div className="sticky top-[4.5rem] h-[calc(100dvh-4.5rem)] overflow-hidden">
            {['fuerza', 'cardio', 'grupo', 'vestier', 'detalle'].map((name) => (
              <img
                key={name}
                src={image(name)}
                alt=""
                loading="lazy"
                className={cn(
                  'absolute inset-0 size-full object-cover transition-opacity duration-500',
                  name === current ? 'opacity-100' : 'opacity-0',
                )}
              />
            ))}
          </div>
        </div>
        <div className="px-4 py-20 sm:px-8 sm:py-28 lg:px-16">
          <h2 className="max-w-lg font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.03em] sm:text-6xl">
            Un espacio para cada parte del entrenamiento
          </h2>
          <ul className="mt-12">
            {zones.map((zone, i) => (
              <li key={zone.id} className="border-t border-border last:border-b">
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onClick={() => setActive(i)}
                  aria-pressed={i === active}
                  className="group w-full py-6 text-left lg:py-7"
                  data-testid={`button-zone-${zone.id}`}
                >
                  <span
                    className={cn(
                      'block font-display text-3xl font-bold leading-none tracking-tight transition-transform duration-300 sm:text-4xl',
                      i === active && 'lg:translate-x-3 lg:text-ink',
                    )}
                  >
                    {zone.title}
                  </span>
                  <span className="mt-3 block max-w-lg text-base leading-relaxed text-muted-foreground">
                    {zone.description}
                  </span>
                  {i === active ? (
                    <img
                      src={image(zoneImage(zone))}
                      alt=""
                      loading="lazy"
                      className="mt-5 aspect-[16/10] w-full rounded-md bg-background object-cover lg:hidden"
                    />
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function BranchCard({ branch, selected }: { branch: Branch; selected: boolean }) {
  const { setBranchId } = useSite();
  const register = useRegister();
  return (
    <article
      className={cn(
        'flex flex-col rounded-md border p-6 transition-colors sm:p-8',
        selected ? 'border-ink bg-card' : 'border-border',
      )}
      data-testid={`card-branch-${branch.id}`}
    >
      <div className="flex items-start justify-between gap-4">
        <h3 className="font-display text-3xl font-bold leading-none tracking-tight">{branch.name}</h3>
        <span className="shrink-0 text-sm text-muted-foreground">{branch.city}</span>
      </div>
      <p className="mt-4 font-medium">{branch.address}</p>
      <p className="mt-1 text-muted-foreground">{branch.reference}</p>
      <dl className="mt-6 grid gap-px overflow-hidden rounded-sm bg-border text-sm sm:grid-cols-2">
        <div className="bg-background p-4">
          <dt className="text-muted-foreground">Lunes a viernes</dt>
          <dd className="mt-1 text-base font-semibold tabular-nums">{branch.weekdayHours}</dd>
        </div>
        <div className="bg-background p-4">
          <dt className="text-muted-foreground">Fin de semana</dt>
          <dd className="mt-1 text-base font-semibold tabular-nums">{branch.weekendHours}</dd>
        </div>
      </dl>
      <ul className="mb-7 mt-6 flex flex-wrap gap-x-4 gap-y-1.5 text-sm" aria-label="Servicios">
        {branch.services.map((service) => (
          <li key={service} className="flex items-center gap-2">
            <span className="size-1.5 bg-primary" aria-hidden="true" />
            {service}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-wrap gap-2">
        <Button
          variant={selected ? 'default' : 'outline'}
          onClick={() => register(undefined, branch.id)}
          data-testid={`button-register-branch-${branch.id}`}
        >
          Registrarme aquí
        </Button>
        <Button
          variant="ghost"
          onClick={() => setBranchId(branch.id)}
          disabled={selected}
          data-testid={`button-choose-branch-${branch.id}`}
        >
          {selected ? 'Es tu sede' : 'Elegir como mi sede'}
        </Button>
      </div>
    </article>
  );
}

function Branches() {
  const { site, branchId } = useSite();
  const [city, setCity] = useState('');
  const cities = [...new Set(site.branches.map((b) => b.city))];
  const visible = site.branches.filter((b) => !city || b.city === city);
  return (
    <section id="sedes" className={cn(wrap, 'py-20 sm:py-28')}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h2 className="max-w-2xl font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.03em] sm:text-7xl">
          Cerca de la oficina o de la casa
        </h2>
        {cities.length > 1 ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por ciudad">
            {['', ...cities].map((c) => (
              <button
                key={c || 'todas'}
                type="button"
                aria-pressed={city === c}
                onClick={() => setCity(c)}
                className={cn(
                  'min-h-11 rounded-md border px-4 text-sm font-semibold transition-colors',
                  city === c
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-input hover:border-foreground',
                )}
                data-testid={`button-city-${c || 'todas'}`}
              >
                {c || 'Todas'}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-2">
        {visible.map((b) => (
          <BranchCard key={b.id} branch={b} selected={b.id === branchId} />
        ))}
      </div>
    </section>
  );
}

function Results() {
  const { testimonials, metrics } = useSite().site;
  const [index, setIndex] = useState(0);
  const current = testimonials[index];
  return (
    <section id="resultados" className="bg-foreground text-background">
      <div className={cn(wrap, 'py-20 sm:py-28')}>
        <h2 className="sr-only">Resultados y testimonios</h2>
        <dl className="flex flex-wrap gap-x-14 gap-y-8 border-b border-background/20 pb-12 sm:pb-16">
          {metrics.map((m, i) => (
            <div key={m.label} className="flex flex-col-reverse justify-end" data-testid={`text-metric-${i}`}>
              <dt className="mt-1 max-w-52 leading-snug text-background/75">{m.label}</dt>
              <dd
                className={cn(
                  'font-display font-extrabold leading-[0.85] tracking-[-0.04em] tabular-nums',
                  i === 0 ? 'text-7xl sm:text-9xl' : 'text-5xl sm:text-7xl',
                )}
              >
                {m.value}
              </dd>
            </div>
          ))}
        </dl>
        {current ? (
          <div className="mt-12 grid gap-10 sm:mt-16 lg:grid-cols-[1fr_20rem] lg:gap-20">
            <figure key={index} className="animate-rise" aria-live="polite">
              <blockquote className="font-display text-3xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
                {current.quote}
              </blockquote>
              <figcaption className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
                <span>
                  <strong className="block">{current.name}</strong>
                  <span className="text-background/75">{current.role}</span>
                </span>
                <span className="rounded-[3px] bg-primary px-3 py-1.5 font-semibold text-primary-foreground">
                  {current.result}
                </span>
              </figcaption>
            </figure>
            {testimonials.length > 1 ? (
              <div role="group" aria-label="Elegir testimonio">
                {testimonials.map((t, i) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-pressed={i === index}
                    className={cn(
                      'block w-full border-t border-background/20 py-4 text-left transition-opacity last:border-b',
                      i === index ? 'font-bold' : 'opacity-70 hover:opacity-100',
                    )}
                    data-testid={`button-testimonial-${i}`}
                  >
                    {t.name}
                    <span className="block text-sm font-normal">{t.role}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Questions() {
  const { faqs, brand } = useSite().site;
  const register = useRegister();
  return (
    <>
      <section
        id="preguntas"
        className={cn(wrap, 'grid gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_1.7fr] lg:gap-20')}
      >
        <div>
          <h2 className="font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.03em]">
            Antes de firmar
          </h2>
          <p className="mt-5 text-muted-foreground">
            Si tu pregunta es sobre un plan para tu empresa, escríbenos a{' '}
            <a
              href={`mailto:${brand.contactEmail}`}
              className="break-all font-semibold text-foreground underline underline-offset-4"
              data-testid="link-faq-email"
            >
              {brand.contactEmail}
            </a>
            .
          </p>
        </div>
        <Accordion type="single" collapsible className="border-t border-border">
          {faqs.map((faq, i) => (
            <AccordionItem key={faq.question} value={String(i)}>
              <AccordionTrigger
                className="py-6 text-left text-lg font-semibold hover:no-underline sm:text-xl"
                data-testid={`button-faq-${i}`}
              >
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="max-w-2xl pb-7 text-base leading-relaxed text-muted-foreground">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
      <section className="relative overflow-hidden bg-card">
        <img
          src={image('detalle')}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover opacity-50"
        />
        <div
          className="absolute inset-0 bg-linear-to-r from-background via-background/70 to-transparent"
          aria-hidden="true"
        />
        <div className={cn(wrap, 'relative py-24 sm:py-36')}>
          <h2 className="max-w-3xl font-display text-6xl font-extrabold leading-[0.88] tracking-[-0.04em] sm:text-8xl">
            La barra está lista
          </h2>
          <Button
            size="lg"
            className="mt-9"
            onClick={() => register()}
            data-testid="button-closing-register"
          >
            Registrarme <ArrowRight />
          </Button>
        </div>
      </section>
    </>
  );
}

export default function Home() {
  usePageTitle();
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return (
    <PublicLayout overlay>
      <Hero />
      <PlanSection />
      <Zones />
      <Branches />
      <Results />
      <Questions />
    </PublicLayout>
  );
}
