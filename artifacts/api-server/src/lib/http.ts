export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

type Schema<T> = { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[] }[] } } };

export function validate<T>(schema: Schema<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((i) => i.path.join(".")))].filter(Boolean);
    throw new HttpError(400, `Datos inválidos${fields.length ? `: ${fields.join(", ")}` : ""}`);
  }
  return result.data;
}

/** Quita caracteres de control y marcado; las consultas ya van parametrizadas. */
export function clean(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim();
}
