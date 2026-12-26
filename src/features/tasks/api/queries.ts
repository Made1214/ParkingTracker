import "server-only";
import { cache } from "react";
import { requireUser } from "@/features/auth";

export async function getTasks(groupId: string, eventId: string) {
  const { supabase, user } = await requireUser();
  const [tasks, members, event] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .eq("group_id", groupId)
      .eq("event_id", eventId)
      .order("created_at"),
    supabase
      .from("group_members")
      .select("user_id, role, profiles(display_name)")
      .eq("group_id", groupId),
    supabase
      .from("events")
      .select("starts_at, ends_at")
      .eq("id", eventId)
      .eq("group_id", groupId)
      .maybeSingle(),
  ]);
  if (tasks.error || members.error || event.error || !event.data)
    throw new Error("No se pudieron cargar las tareas.");
  return {
    tasks: tasks.data,
    members: members.data,
    event: event.data,
    user,
    // Hora del servidor para marcar tareas vencidas sin desfase al hidratar.
    now: Date.now(),
  };
}

/**
 * Progreso de tareas de una salida. Lo piden la pestaña y el resumen del plan;
 * `cache` evita repetir la consulta en la misma petición.
 */
export const getTaskProgress = cache(async function getTaskProgress(
  groupId: string,
  eventId: string,
) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("tasks")
    .select("status")
    .eq("group_id", groupId)
    .eq("event_id", eventId);
  if (error) throw new Error("No se pudieron cargar las tareas.");
  return {
    done: data.filter((task) => task.status === "done").length,
    total: data.length,
  };
});
