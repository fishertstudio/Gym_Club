import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, X } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  getGetDashboardQueryKey,
  getListPlansQueryKey,
  useListPlans,
  useUpdatePlan,
  type Plan,
} from '@workspace/api-client-react';
import { EmptyState, FormError, LoadError, RowsSkeleton } from '@/components/feedback';
import { TextField } from '@/components/fields';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { formatCop } from '@/lib/format';
import { PageHeader } from './context';

const schema = z.object({
  name: z.string().trim().min(2, 'Mínimo 2 caracteres.').max(60, 'Máximo 60 caracteres.'),
  description: z.string().trim().min(2, 'Mínimo 2 caracteres.').max(300, 'Máximo 300 caracteres.'),
  priceCop: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Escribe el valor en pesos, sin puntos ni decimales.')
    .refine((v) => Number(v) <= 100_000_000, 'El máximo es 100.000.000.'),
  billingPeriod: z.string().trim().min(1, 'Escribe el periodo.').max(40, 'Máximo 40 caracteres.'),
  badge: z.string().trim().max(40, 'Máximo 40 caracteres.'),
  benefits: z
    .array(
      z.object({
        value: z
          .string()
          .trim()
          .min(1, 'Escribe el beneficio o quítalo.')
          .max(120, 'Máximo 120 caracteres.'),
      }),
    )
    .max(12),
  highlighted: z.boolean(),
});
type Values = z.infer<typeof schema>;

function PlanForm({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const update = useUpdatePlan();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: plan.name,
      description: plan.description,
      priceCop: String(plan.priceCop),
      billingPeriod: plan.billingPeriod,
      badge: plan.badge ?? '',
      benefits: plan.benefits.map((value) => ({ value })),
      highlighted: plan.highlighted,
    },
  });
  const benefits = useFieldArray({ control: form.control, name: 'benefits' });

  const submit = form.handleSubmit((v) =>
    update.mutate(
      {
        planId: plan.id,
        data: {
          name: v.name,
          description: v.description,
          priceCop: Number(v.priceCop),
          billingPeriod: v.billingPeriod,
          badge: v.badge || null,
          benefits: v.benefits.map((b) => b.value),
          highlighted: v.highlighted,
        },
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: getListPlansQueryKey() });
          void queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
          toast({ title: 'Plan actualizado', description: 'El cambio ya se ve en el sitio.' });
          onClose();
        },
      },
    ),
  );

  return (
    <Form {...form}>
      <form noValidate onSubmit={submit} className="grid gap-5 sm:grid-cols-2" data-testid="form-plan">
        <TextField control={form.control} name="name" label="Nombre" maxLength={60} />
        <TextField control={form.control} name="badge" label="Etiqueta" optional maxLength={40} />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem className="sm:col-span-2">
              <FormLabel className="font-semibold">Descripción</FormLabel>
              <FormControl>
                <Textarea {...field} rows={3} maxLength={300} data-testid="input-description" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <TextField
          control={form.control}
          name="priceCop"
          label="Precio en COP"
          inputMode="numeric"
          maxLength={9}
        />
        <TextField control={form.control} name="billingPeriod" label="Periodo de cobro" maxLength={40} />
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-sm font-semibold">
            Beneficios{' '}
            <span className="font-normal text-muted-foreground">({benefits.fields.length} de 12)</span>
          </legend>
          <div className="space-y-2">
            {benefits.fields.map((item, i) => (
              <FormField
                key={item.id}
                control={form.control}
                name={`benefits.${i}.value`}
                render={({ field }) => (
                  <FormItem>
                    <div className="flex gap-2">
                      <FormControl>
                        <Input
                          {...field}
                          maxLength={120}
                          aria-label={`Beneficio ${i + 1}`}
                          data-testid={`input-benefit-${i}`}
                        />
                      </FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="shrink-0"
                        onClick={() => benefits.remove(i)}
                        aria-label={`Quitar beneficio ${i + 1}`}
                        data-testid={`button-remove-benefit-${i}`}
                      >
                        <X />
                      </Button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            disabled={benefits.fields.length >= 12}
            onClick={() => benefits.append({ value: '' })}
            data-testid="button-add-benefit"
          >
            <Plus /> Agregar beneficio
          </Button>
        </fieldset>
        <FormField
          control={form.control}
          name="highlighted"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between gap-4 space-y-0 border-y border-border py-4 sm:col-span-2">
              <FormLabel className="font-semibold">Destacar en la comparación de planes</FormLabel>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  data-testid="switch-highlighted"
                />
              </FormControl>
            </FormItem>
          )}
        />
        <div className="space-y-5 sm:col-span-2">
          <FormError error={update.error} />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={update.isPending}
              data-testid="button-cancel-plan"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={update.isPending} data-testid="button-save-plan">
              {update.isPending ? 'Guardando' : 'Guardar plan'}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}

export default function Planes() {
  const plans = useListPlans();
  const [editing, setEditing] = useState<Plan | null>(null);
  return (
    <>
      <PageHeader title="Planes" description="Lo que guardes aquí se publica de inmediato en el sitio." />
      {plans.isError ? (
        <LoadError error={plans.error} onRetry={() => void plans.refetch()} />
      ) : !plans.data ? (
        <RowsSkeleton rows={3} />
      ) : plans.data.length === 0 ? (
        <EmptyState title="No hay planes">
          <p>El sitio no tiene planes configurados.</p>
        </EmptyState>
      ) : (
        <ul className="border-t border-border">
          {plans.data.map((plan) => (
            <li
              key={plan.id}
              className="grid gap-x-8 gap-y-4 border-b border-border py-7 lg:grid-cols-[1.1fr_1.5fr_auto]"
              data-testid={`row-plan-${plan.id}`}
            >
              <div>
                <h2 className="font-display text-2xl font-bold leading-tight tracking-tight">
                  {plan.name}
                </h2>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{formatCop(plan.priceCop)}</p>
                <p className="text-sm text-muted-foreground">COP, {plan.billingPeriod}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                  {plan.badge ? (
                    <span className="rounded-[3px] bg-foreground px-2 py-1 text-background">
                      {plan.badge}
                    </span>
                  ) : null}
                  {plan.highlighted ? (
                    <span className="rounded-[3px] bg-primary px-2 py-1 text-primary-foreground">
                      Destacado
                    </span>
                  ) : null}
                </div>
              </div>
              <div>
                <p>{plan.description}</p>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {plan.benefits.map((b, i) => (
                    <li key={`${i}-${b}`}>{b}</li>
                  ))}
                </ul>
              </div>
              <Button
                variant="outline"
                className="justify-self-start"
                onClick={() => setEditing(plan)}
                data-testid={`button-edit-plan-${plan.id}`}
              >
                <Pencil /> Editar
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-2xl" data-testid="dialog-edit-plan">
          <DialogTitle>Editar plan</DialogTitle>
          <DialogDescription className="mb-2 text-base">
            Cada beneficio aparece como un disco en la barra del sitio.
          </DialogDescription>
          {editing ? <PlanForm key={editing.id} plan={editing} onClose={() => setEditing(null)} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
