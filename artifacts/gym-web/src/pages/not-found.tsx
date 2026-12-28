import { Link } from 'wouter';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] flex-col justify-end p-5 pb-16 sm:p-12">
      <div className="mb-10 flex h-28 items-center" aria-hidden="true">
        <span className="knurl -ml-12 h-3 w-1/2" />
        <span className="h-14 w-3 rounded-[2px] bg-muted-foreground" />
        <span className="h-4 w-28 rounded-r-[3px] bg-input" />
      </div>
      <h1 className="max-w-3xl font-display text-6xl font-extrabold leading-[0.88] tracking-[-0.04em] sm:text-8xl">
        Barra vacía. Esta página no existe
      </h1>
      <p className="mt-5 text-lg text-muted-foreground">Revisa la dirección o vuelve al inicio.</p>
      <div className="mt-8">
        <Button asChild size="lg">
          <Link href="/" data-testid="link-back-home">
            Volver al inicio
          </Link>
        </Button>
      </div>
    </main>
  );
}
