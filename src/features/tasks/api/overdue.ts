/** Una tarea está vencida si tiene fecha límite pasada y no se completó (E8.F3.T2). */
export function isOverdue(
  dueAt: string | null,
  status: "pending" | "in_progress" | "done",
  now: number,
) {
  return !!dueAt && status !== "done" && Date.parse(dueAt) < now;
}

/**
 * Orden de la lista (E8.F3.T2): primero las vencidas, de la más atrasada a la
 * más reciente; luego las demás abiertas y al final las completadas. Dentro de
 * cada grupo se conserva el orden recibido.
 */
export function sortTasks<
  T extends { status: string; overdue: boolean; dueAt: string | null },
>(tasks: T[]) {
  const rank = (task: T) => (task.overdue ? 0 : task.status === "done" ? 2 : 1);
  return [...tasks].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.overdue ? Date.parse(a.dueAt ?? "") - Date.parse(b.dueAt ?? "") : 0),
  );
}
