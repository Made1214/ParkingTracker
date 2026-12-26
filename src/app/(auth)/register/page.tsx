import type { Metadata } from "next";
import { AuthScreen } from "@/features/auth";
import { authMetadata } from "@/shared/lib/site";
import { safeNext } from "@/shared/lib/utils";

// Sin sesión, un enlace de invitación llega aquí: WhatsApp lee estos metadatos.
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}): Promise<Metadata> {
  return authMetadata(safeNext((await searchParams).next), "Crear cuenta");
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <AuthScreen mode="register" next={safeNext((await searchParams).next)} />
  );
}
