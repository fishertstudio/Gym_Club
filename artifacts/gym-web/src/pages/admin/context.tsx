import { createContext, useContext, type ReactNode } from 'react';
import type { AdminUser } from '@workspace/api-client-react';

export const AdminContext = createContext<AdminUser | null>(null);

export function useAdmin(): AdminUser {
  const admin = useContext(AdminContext);
  if (!admin) throw new Error('useAdmin debe usarse dentro del portal');
  return admin;
}

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-4xl font-extrabold leading-none tracking-tight sm:text-5xl">
          {title}
        </h1>
        {description ? <p className="mt-2 max-w-2xl text-muted-foreground">{description}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}
