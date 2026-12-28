/**
 * CONFIGURACIÓN CENTRAL DE LA MARCA
 * Cambia aquí nombre, logo, colores, sede por defecto, sedes y textos.
 * Los PRECIOS y planes se editan desde /admin > Planes (estos son solo la carga inicial).
 * Contenido de demostración: reemplaza sedes, testimonios, cifras y textos legales antes de publicar.
 */
export const siteConfig = {
  demoContent: true,
  brand: {
    name: "[NOMBRE DEL GYM]",
    logoUrl: null as string | null, // Ej. "/logo.svg" (archivo en artifacts/gym-web/public)
    tagline: "Rendimiento para quienes lideran",
    heroTitle: "Entrena con la exigencia de tu trabajo",
    heroSubtitle: "Sedes equipadas, horarios extendidos y convenios para empresas que cuidan a su gente.",
    accentColor: "#C6F432",
    backgroundColor: "#0D0E10",
    surfaceColor: "#17191D",
    defaultBranchId: "bogota-chico",
    contactEmail: "contacto@example.com",
  },
  branches: [
    { id: "bogota-chico", name: "Sede Chicó", city: "Bogotá", address: "Dirección de ejemplo, Calle 93", reference: "Cerca del Parque de la 93", weekdayHours: "Lunes a viernes 5:00 a. m. - 10:00 p. m.", weekendHours: "Sábados, domingos y festivos 7:00 a. m. - 4:00 p. m.", services: ["Fuerza", "Cardio", "Funcional", "Clases grupales", "Evaluación física", "Vestuarios"] },
    { id: "medellin-poblado", name: "Sede El Poblado", city: "Medellín", address: "Dirección de ejemplo, Carrera 43A", reference: "Zona Milla de Oro", weekdayHours: "Lunes a viernes 5:00 a. m. - 10:00 p. m.", weekendHours: "Sábados y domingos 7:00 a. m. - 3:00 p. m.", services: ["Fuerza", "Cardio", "Funcional", "Clases grupales", "Vestuarios"] },
    { id: "cali-norte", name: "Sede Granada", city: "Cali", address: "Dirección de ejemplo, Avenida 9 Norte", reference: "Barrio Granada", weekdayHours: "Lunes a viernes 5:30 a. m. - 9:30 p. m.", weekendHours: "Sábados 7:00 a. m. - 2:00 p. m.", services: ["Fuerza", "Cardio", "Funcional", "Evaluación física", "Vestuarios"] },
  ],
  zones: [
    { id: "fuerza", title: "Fuerza", description: "Racks, peso libre y máquinas guiadas para progresar con técnica." },
    { id: "cardio", title: "Cardio", description: "Caminadoras, bicicletas, remos y elípticas con monitoreo de esfuerzo." },
    { id: "funcional", title: "Funcional", description: "Zona abierta para potencia, movilidad y acondicionamiento." },
    { id: "clases", title: "Clases grupales", description: "Ciclismo, HIIT, yoga y pilates en horarios antes y después de oficina." },
    { id: "evaluacion", title: "Evaluación física", description: "Valoración inicial de composición corporal, movilidad y objetivos." },
    { id: "vestuarios", title: "Vestuarios", description: "Duchas y lockers para llegar a la oficina sin contratiempos." },
    { id: "convenios", title: "Convenios empresariales", description: "Tarifas corporativas, reportes de uso y acompañamiento para equipos." },
  ],
  testimonials: [
    { name: "Testimonio de ejemplo A", role: "Gerente comercial", quote: "Entreno antes de las siete y llego a la primera reunión con la cabeza despejada.", result: "3 sesiones por semana" },
    { name: "Testimonio de ejemplo B", role: "Líder de talento humano", quote: "El convenio fue fácil de activar y el equipo lo adoptó como beneficio propio.", result: "Convenio corporativo" },
    { name: "Testimonio de ejemplo C", role: "Desarrolladora", quote: "La evaluación inicial me dio un plan claro y medible.", result: "Plan de fuerza" },
  ],
  metrics: [
    { value: "3", label: "ciudades (dato de ejemplo)" },
    { value: "17 h", label: "de operación diaria entre semana (ejemplo)" },
    { value: "40+", label: "clases por semana (ejemplo)" },
    { value: "25", label: "empresas aliadas (ejemplo)" },
  ],
  faqs: [
    { question: "¿Cómo me registro?", answer: "Pulsa Registrarme, escanea el código QR o abre el formulario en este navegador." },
    { question: "¿Cuándo queda activa mi membresía?", answer: "Tu cuenta se crea de inmediato en estado pendiente de pago. La activación la confirma recepción." },
    { question: "¿Puedo entrenar en varias sedes?", answer: "Sí, con los planes Multisede y Corporativo." },
    { question: "¿Cómo funciona el convenio empresarial?", answer: "Regístrate en el plan Corporativo y nuestro equipo te contactará para validar el convenio." },
    { question: "¿Qué pasa si pierdo mi código de acceso?", answer: "Recepción puede generar uno nuevo y el anterior deja de funcionar." },
  ],
  privacyPolicy: [
    { title: "Responsable del tratamiento", body: "[NOMBRE DEL GYM] es responsable de los datos personales que registras. Borrador: completar razón social, NIT y domicilio." },
    { title: "Finalidades", body: "Gestionar tu membresía, control de acceso, comunicaciones del servicio y obligaciones legales." },
    { title: "Derechos (Ley 1581 de 2012, habeas data)", body: "Puedes conocer, actualizar, rectificar y suprimir tus datos, o revocar la autorización, escribiendo al correo de contacto." },
    { title: "Seguridad y conservación", body: "Aplicamos control de acceso por roles, cifrado en tránsito y registro de auditoría. Conservamos los datos mientras exista la relación contractual o lo exija la ley." },
  ],
  terms: [
    { title: "Membresía", body: "La cuenta creada en línea queda pendiente de pago hasta su confirmación. Texto de borrador sujeto a revisión legal." },
    { title: "Uso de las instalaciones", body: "El socio debe cumplir el reglamento de la sede y declarar condiciones de salud relevantes antes de entrenar." },
    { title: "Credenciales", body: "El ID de socio y el código de acceso son personales e intransferibles." },
  ],
  goals: ["Ganar fuerza", "Perder grasa", "Mejorar resistencia", "Salud y bienestar", "Rehabilitación y movilidad"],
  registration: {
    initialStatus: "pendiente_pago" as "activo" | "pendiente_pago",
    qrSingleUse: true,
  },
};

/** Carga inicial de planes (solo si la tabla está vacía). Precios de ejemplo. */
export const defaultPlans = [
  { id: "base", sortOrder: 1, name: "Base", description: "Acceso a tu sede principal.", priceCop: 89900, billingPeriod: "mes", badge: null, benefits: ["Una sede", "Zonas de fuerza y cardio", "Vestuarios", "Evaluación inicial"], highlighted: false },
  { id: "multisede", sortOrder: 2, name: "Multisede Full", description: "Todas las sedes y todas las clases.", priceCop: 129900, billingPeriod: "mes", badge: "Más elegido", benefits: ["Todas las sedes", "Clases grupales ilimitadas", "Zona funcional", "Evaluación física trimestral", "Invitado dos veces al mes"], highlighted: true },
  { id: "corporativo", sortOrder: 3, name: "Corporativo", description: "Para equipos con convenio empresarial.", priceCop: 99900, billingPeriod: "persona / mes", badge: "Empresas", benefits: ["Todas las sedes", "Clases grupales", "Reportes de uso para la empresa", "Jornadas de bienestar"], highlighted: false },
];
