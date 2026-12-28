import { forwardRef, type ComponentProps, type ReactNode } from 'react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { ChevronDown } from 'lucide-react';
import type { Branch } from '@workspace/api-client-react';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export const NativeSelect = forwardRef<
  HTMLSelectElement,
  ComponentProps<'select'> & { wrapperClassName?: string }
>(({ className, wrapperClassName, children, ...props }, ref) => (
  <span className={cn('relative block', wrapperClassName)}>
    <select
      ref={ref}
      className={cn(
        'h-11 w-full appearance-none truncate rounded-md border border-input bg-background/60 pl-3 pr-9 text-base transition-colors hover:border-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
    </select>
    <ChevronDown
      className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 opacity-60"
      aria-hidden="true"
    />
  </span>
));
NativeSelect.displayName = 'NativeSelect';

export function BranchOptions({ branches }: { branches: Branch[] }) {
  const cities = [...new Set(branches.map((b) => b.city))];
  return cities.map((city) => (
    <optgroup key={city} label={city}>
      {branches
        .filter((b) => b.city === city)
        .map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
    </optgroup>
  ));
}

interface BaseField<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  hint?: ReactNode;
  optional?: boolean;
  className?: string;
}

function LabelText({ label, optional }: { label: string; optional?: boolean }) {
  return (
    <FormLabel className="text-sm font-semibold">
      {label}
      {optional ? <span className="ml-1.5 font-normal text-muted-foreground">(opcional)</span> : null}
    </FormLabel>
  );
}

export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  hint,
  optional,
  className,
  ...input
}: BaseField<T> &
  Omit<ComponentProps<'input'>, 'name' | 'value' | 'onChange' | 'onBlur' | 'ref' | 'className'>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <LabelText label={label} optional={optional} />
          <FormControl>
            <Input {...input} {...field} data-testid={`input-${name}`} />
          </FormControl>
          {hint ? <FormDescription>{hint}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function SelectField<T extends FieldValues>({
  control,
  name,
  label,
  hint,
  optional,
  className,
  placeholder,
  children,
}: BaseField<T> & { placeholder?: string; children: ReactNode }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <LabelText label={label} optional={optional} />
          <FormControl>
            <NativeSelect {...field} data-testid={`select-${name}`}>
              {placeholder ? (
                <option value="" disabled>
                  {placeholder}
                </option>
              ) : null}
              {children}
            </NativeSelect>
          </FormControl>
          {hint ? <FormDescription>{hint}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
