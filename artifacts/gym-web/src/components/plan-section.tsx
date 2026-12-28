import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useListPlans, type Plan } from '@workspace/api-client-react';
import { LoadError } from '@/components/feedback';
import { useRegister } from '@/components/register-modal';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCop } from '@/lib/format';
import { cn } from '@/lib/utils';

/** La barra carga un disco por cada beneficio real del plan. */
function LoadedBar({
  plan,
  active,
  onActive,
}: {
  plan: Plan;
  active: number;
  onActive: (index: number) => void;
}) {
  return (
    <div className="flex h-52 items-center overflow-hidden sm:h-72 lg:h-80">
      <span className="knurl h-3 flex-1 sm:h-4" aria-hidden="true" />
      <span className="h-14 w-2.5 rounded-[2px] bg-muted-foreground sm:h-20 sm:w-4" aria-hidden="true" />
      <div key={plan.id} className="flex h-full items-center gap-[2px] sm:gap-1">
        {plan.benefits.map((benefit, i) => {
          const on = i === active;
          return (
            <button
              key={`${i}-${benefit}`}
              type="button"
              onMouseEnter={() => onActive(i)}
              onFocus={() => onActive(i)}
              onClick={() => onActive(i)}
              aria-label={`Beneficio ${i + 1}: ${benefit}`}
              aria-pressed={on}
              className={cn(
                'relative w-[1.35rem] animate-plate rounded-[4px] border-x font-mono text-[0.65rem] transition-colors sm:w-9 sm:rounded-md sm:text-xs lg:w-12',
                on
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-input bg-secondary text-muted-foreground hover:bg-accent',
              )}
              style={{ height: `${Math.max(44, 100 - i * 6)}%`, animationDelay: `${i * 55}ms` }}
              data-testid={`button-plate-${plan.id}-${i}`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <span className="h-6 w-2 rounded-[2px] bg-muted-foreground sm:h-9 sm:w-3" aria-hidden="true" />
      <span className="h-4 w-6 rounded-r-[3px] bg-input sm:h-6 sm:w-20 lg:w-32" aria-hidden="true" />
    </div>
  );
}

function PlanColumn({ plan, onLoad }: { plan: Plan; onLoad: () => void }) {
  const register = useRegister();
  const hot = plan.highlighted;
  return (
    <article
      onMouseEnter={onLoad}
      className={cn(
        'flex flex-col rounded-md p-6 sm:p-8',
        hot ? 'bg-primary text-primary-foreground lg:-my-5 lg:py-13' : 'border border-border bg-card',
      )}
      data-testid={`card-plan-${plan.id}`}
    >
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-2xl font-bold tracking-tight">{plan.name}</h3>
        {plan.badge ? (
          <span
            className={cn(
              'rounded-[3px] px-2.5 py-1 text-xs font-bold',
              hot ? 'bg-primary-foreground text-primary' : 'bg-foreground text-background',
            )}
            data-testid={`badge-plan-${plan.id}`}
          >
            {plan.badge}
          </span>
        ) : null}
      </div>
      <p className={cn('mt-3', hot ? 'opacity-85' : 'text-muted-foreground')}>{plan.description}</p>
      <p className="mt-7" data-testid={`text-price-${plan.id}`}>
        <span className="block font-display text-5xl font-extrabold leading-none tracking-tight tabular-nums">
          {formatCop(plan.priceCop)}
        </span>
        <span className={cn('mt-1 block text-sm', hot ? 'opacity-85' : 'text-muted-foreground')}>
          COP, {plan.billingPeriod}
        </span>
      </p>
      <ul className={cn('my-8 border-t', hot ? 'border-primary-foreground/25' : 'border-border')}>
        {plan.benefits.map((benefit, i) => (
          <li
            key={`${i}-${benefit}`}
            className={cn(
              'flex gap-3 border-b py-3',
              hot ? 'border-primary-foreground/25' : 'border-border',
            )}
          >
            <Check className={cn('mt-0.5 size-5 shrink-0', !hot && 'text-ink')} aria-hidden="true" />
            {benefit}
          </li>
        ))}
      </ul>
      <Button
        size="lg"
        variant={hot ? 'secondary' : 'outline'}
        className={cn(
          'mt-auto w-full',
          hot && 'border-transparent bg-background text-foreground',
        )}
        onClick={() => register(plan.id)}
        data-testid={`button-register-plan-${plan.id}`}
      >
        Registrarme con {plan.name}
      </Button>
    </article>
  );
}

export function PlanSection() {
  const plans = useListPlans();
  const [chosen, setChosen] = useState<string | null>(null);
  const [plate, setPlate] = useState(0);
  const list = plans.data ?? [];
  const current = list.find((p) => p.id === chosen) ?? list.find((p) => p.highlighted) ?? list[0];

  const load = (id: string) => {
    if (id === current?.id) return;
    setChosen(id);
    setPlate(0);
  };

  return (
    <section id="planes" className="py-20 sm:py-28">
      <div className="mx-auto max-w-[90rem] px-4 sm:px-8">
        <div className="grid items-end gap-5 lg:grid-cols-[1.6fr_1fr]">
          <h2 className="max-w-3xl font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.03em] sm:text-7xl">
            Cada beneficio es un disco en la barra
          </h2>
          <p className="max-w-md text-lg text-muted-foreground lg:pb-2">
            Cambia de plan y mira cuánto carga cada uno. Toca un disco para saber qué incluye.
          </p>
        </div>
      </div>

      {plans.isLoading ? (
        <div className="mx-auto mt-12 max-w-[90rem] space-y-6 px-4 sm:px-8" aria-busy="true">
          <Skeleton className="h-56 w-full" />
          <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr_1fr]">
            <Skeleton className="h-[30rem]" />
            <Skeleton className="h-[30rem]" />
            <Skeleton className="h-[30rem]" />
          </div>
        </div>
      ) : plans.isError ? (
        <div className="mx-auto mt-12 max-w-[90rem] px-4 sm:px-8">
          <LoadError error={plans.error} onRetry={() => void plans.refetch()} />
        </div>
      ) : current ? (
        <>
          <div className="mt-10 sm:mt-14">
            <div className="mx-auto max-w-[90rem] px-4 sm:px-8">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Plan en la barra">
                {list.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={p.id === current.id}
                    onClick={() => load(p.id)}
                    className={cn(
                      'min-h-11 rounded-md border px-4 text-sm font-semibold transition-colors',
                      p.id === current.id
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-input hover:border-foreground',
                    )}
                    data-testid={`button-load-plan-${p.id}`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-6 pr-4 sm:pr-8">
              <LoadedBar plan={current} active={plate} onActive={setPlate} />
            </div>
            <p
              className="mx-auto mt-5 flex min-h-16 max-w-[90rem] items-baseline gap-4 px-4 font-display text-2xl font-bold leading-tight tracking-tight sm:px-8 sm:text-3xl"
              aria-live="polite"
              data-testid="text-active-benefit"
            >
              <span className="text-ink tabular-nums">
                {current.benefits.length ? `${plate + 1}/${current.benefits.length}` : ''}
              </span>
              {current.benefits[plate] ?? current.name}
            </p>
          </div>
          <div
            className={cn(
              'mx-auto mt-12 grid max-w-[90rem] gap-4 px-4 sm:px-8 lg:mt-16',
              list.length === 3 && 'lg:grid-cols-3',
              list.length === 2 && 'lg:grid-cols-2',
              list.length > 3 && 'md:grid-cols-2 xl:grid-cols-4',
            )}
          >
            {list.map((p) => (
              <PlanColumn key={p.id} plan={p} onLoad={() => load(p.id)} />
            ))}
          </div>
          <p className="mx-auto mt-12 max-w-[90rem] px-4 sm:px-8">
            <a
              href="#preguntas"
              className="inline-flex items-center gap-2 py-2 font-semibold underline-offset-4 hover:underline"
              data-testid="link-plan-questions"
            >
              Resolver dudas sobre los planes <ArrowRight className="size-4" />
            </a>
          </p>
        </>
      ) : (
        <p className="mx-auto mt-12 max-w-[90rem] px-4 text-lg text-muted-foreground sm:px-8">
          No hay planes publicados en este momento.
        </p>
      )}
    </section>
  );
}
