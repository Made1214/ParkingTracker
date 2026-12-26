import type { Metadata } from "next";

/** Datos públicos del sitio: metadatos, páginas legales y SEO. */
export const site = {
  name: "Parking Tracker",
  title: "Parking Tracker · Planes con tu gente",
  description:
    "Organiza salidas con tu grupo: quién va, qué se hace, cuánto puso cada quien y las fotos del día, en un solo lugar privado.",
  locale: "es_PA",
  /** Fecha de la última revisión de privacidad y términos. */
  legalUpdatedAt: "12 de noviembre de 2026",
};

// Al redefinir openGraph y twitter, Next descarta la imagen heredada.
const shareImage = { url: "/opengraph-image", width: 1200, height: 630 };

/**
 * Vista previa de un enlace de invitación. Quien rastrea el enlace no tiene
 * sesión, así que no se nombra al grupo: su nombre es privado y el código por
 * sí solo no autoriza a verlo.
 */
export const inviteMetadata: Metadata = {
  title: "Te invitaron a un grupo",
  description:
    "Únete a tu grupo en Parking Tracker para ver las próximas salidas, votar y repartir los gastos.",
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: site.locale,
    images: [shareImage],
    title: `Te invitaron a un grupo en ${site.name}`,
    description:
      "Únete para ver las próximas salidas, votar y repartir los gastos.",
  },
  twitter: {
    card: "summary_large_image",
    images: [shareImage],
    title: `Te invitaron a un grupo en ${site.name}`,
    description:
      "Únete para ver las próximas salidas, votar y repartir los gastos.",
  },
};

/** Metadatos de acceso: la invitación si el destino es `/join/<código>`. */
export function authMetadata(next: string, title: string): Metadata {
  return next.startsWith("/join/") ? inviteMetadata : { title };
}

/** Correo de contacto para privacidad y soporte (opcional). */
export function contactEmail() {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/** Rutas públicas que pueden indexarse. Todo lo demás requiere sesión. */
export const publicRoutes = ["/login", "/register", "/privacy", "/terms"];
