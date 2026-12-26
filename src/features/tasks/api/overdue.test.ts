import { describe, expect, it } from "vitest";
import { isOverdue, sortTasks } from "./overdue";

const now = Date.parse("2026-11-12T15:00:00Z");

describe("isOverdue", () => {
  it("marca las tareas abiertas con fecha pasada", () => {
    expect(isOverdue("2026-11-12T14:59:00Z", "pending", now)).toBe(true);
    expect(isOverdue("2026-11-01T00:00:00Z", "in_progress", now)).toBe(true);
  });
  it("no marca las completadas, las futuras ni las que no tienen fecha", () => {
    expect(isOverdue("2026-11-01T00:00:00Z", "done", now)).toBe(false);
    expect(isOverdue("2026-11-12T15:01:00Z", "pending", now)).toBe(false);
    expect(isOverdue(null, "pending", now)).toBe(false);
  });
});

describe("sortTasks", () => {
  const task = (
    id: string,
    status: string,
    overdue = false,
    dueAt: string | null = null,
  ) => ({ id, status, overdue, dueAt });
  it("pone las vencidas primero y las completadas al final", () => {
    const tasks = [
      task("hecha", "done"),
      task("abierta-1", "pending"),
      task("vencida-reciente", "pending", true, "2026-11-12T00:00:00Z"),
      task("abierta-2", "in_progress"),
      task("vencida-antigua", "in_progress", true, "2026-11-01T00:00:00Z"),
    ];
    expect(sortTasks(tasks).map((t) => t.id)).toEqual([
      "vencida-antigua",
      "vencida-reciente",
      "abierta-1",
      "abierta-2",
      "hecha",
    ]);
    expect(tasks[0].id).toBe("hecha");
  });
});
