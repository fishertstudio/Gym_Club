import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useListPlans, type Member, type MemberInput } from '@workspace/api-client-react';
import { FormError } from '@/components/feedback';
import { BranchOptions, SelectField, TextField } from '@/components/fields';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { STATUS_LABEL } from '@/lib/format';
import { useSite } from '@/lib/site';

const schema = z.object({
  fullName: z.string().trim().min(3, 'Mínimo 3 caracteres.').max(100, 'Máximo 100 caracteres.'),
  email: z.string().trim().max(160, 'Máximo 160 caracteres.').email('Escribe un correo válido.'),
  phone: z
    .string()
    .trim()
    .min(7, 'Mínimo 7 dígitos.')
    .max(20, 'Máximo 20 caracteres.')
    .regex(/^\+?[\d\s()-]+$/, 'Usa solo números, espacios y el signo +.'),
  documentId: z.string().trim().max(30, 'Máximo 30 caracteres.'),
  branchId: z.string().min(1, 'Elige una sede.'),
  planId: z.string().min(1, 'Elige un plan.'),
  goal: z.string().min(1, 'Elige un objetivo.').max(80),
  status: z.enum(['activo', 'pendiente_pago', 'suspendido']),
});

export function MemberForm({
  member,
  onSubmit,
  onCancel,
  pending,
  error,
}: {
  member?: Member;
  onSubmit: (values: MemberInput) => void;
  onCancel: () => void;
  pending: boolean;
  error: unknown;
}) {
  const { site, branchId } = useSite();
  const plans = useListPlans();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: member?.fullName ?? '',
      email: member?.email ?? '',
      phone: member?.phone ?? '',
      documentId: member?.documentId ?? '',
      branchId: member?.branchId ?? branchId,
      planId: member?.planId ?? '',
      goal: member?.goal ?? '',
      status: member?.status ?? 'pendiente_pago',
    },
  });
  const goals =
    member && !site.goals.includes(member.goal) ? [member.goal, ...site.goals] : site.goals;

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((v) => onSubmit(v))}
        className="grid gap-5 sm:grid-cols-2"
        data-testid="form-member"
      >
        <TextField
          control={form.control}
          name="fullName"
          label="Nombre completo"
          maxLength={100}
          className="sm:col-span-2"
        />
        <TextField control={form.control} name="email" label="Correo" type="email" maxLength={160} />
        <TextField control={form.control} name="phone" label="Teléfono" type="tel" maxLength={20} />
        <TextField
          control={form.control}
          name="documentId"
          label="Documento"
          optional
          maxLength={30}
        />
        <SelectField control={form.control} name="status" label="Estado">
          {Object.entries(STATUS_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <SelectField
          control={form.control}
          name="planId"
          label="Plan"
          placeholder={plans.isLoading ? 'Cargando planes' : 'Elige un plan'}
        >
          {plans.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectField>
        <SelectField control={form.control} name="branchId" label="Sede" placeholder="Elige una sede">
          <BranchOptions branches={site.branches} />
        </SelectField>
        <SelectField
          control={form.control}
          name="goal"
          label="Objetivo"
          placeholder="Elige un objetivo"
          className="sm:col-span-2"
        >
          {goals.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </SelectField>
        <div className="space-y-5 sm:col-span-2">
          <FormError error={error} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onCancel}
              disabled={pending}
              data-testid="button-cancel-member"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={pending} data-testid="button-save-member">
              {pending ? 'Guardando' : member ? 'Guardar cambios' : 'Crear socio'}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}
