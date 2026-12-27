import "server-only";
import { requireUser } from "@/features/auth";
import { amountToCents as cents } from "./expense-form";

// Combina el resumen de Postgres, los saldos y los gastos de la salida.
export async function getExpenses(groupId: string, eventId: string) {
  const { supabase, user } = await requireUser(
    `/groups/${groupId}/events/${eventId}`,
  );
  const [members, expenses, balances, debts, event, summary, attendance] =
    await Promise.all([
      supabase
        .from("group_members")
        .select("user_id, role, profiles(display_name)")
        .eq("group_id", groupId),
      supabase
        .from("expenses")
        .select(
          "id, description, amount, category, paid_by, created_by, created_at, receipt_id, expense_splits(user_id, share_amount, settled), expense_guest_shares(guest_id)",
        )
        .eq("group_id", groupId)
        .eq("event_id", eventId)
        .order("created_at", { ascending: false }),
      supabase.rpc("get_event_balances", { p_event_id: eventId }),
      supabase.rpc("get_event_debts", { p_event_id: eventId }),
      supabase
        .from("events")
        .select("status")
        .eq("group_id", groupId)
        .eq("id", eventId)
        .single(),
      getExpenseSummary(groupId, eventId),
      supabase
        .from("event_attendance")
        .select("user_id")
        .eq("group_id", groupId)
        .eq("event_id", eventId)
        .eq("status", "going"),
    ]);
  if (
    members.error ||
    expenses.error ||
    balances.error ||
    debts.error ||
    event.error
  )
    throw new Error("No se pudieron cargar los gastos.");

  const names = new Map(
    members.data.map((m) => [
      m.user_id,
      m.user_id === user.id ? "Tú" : (m.profiles?.display_name ?? "Miembro"),
    ]),
  );
  const name = (id: string) => names.get(id) ?? "Ex miembro";
  const isAdmin = members.data.some(
    (m) => m.user_id === user.id && m.role === "admin",
  );
  const myBalance =
    balances.data.find((b) => b.user_id === user.id)?.net_amount ?? 0;

  return {
    userId: user.id,
    open: event.data.status !== "cancelled",
    members: members.data
      .map((m) => ({ id: m.user_id, name: name(m.user_id) }))
      .sort((a, b) =>
        a.id === user.id
          ? -1
          : b.id === user.id
            ? 1
            : a.name.localeCompare(b.name),
      ),
    // Quienes confirmaron: selección inicial del reparto (E8.F1.T2). Si la
    // consulta falla, el formulario parte de todo el grupo.
    attending: (attendance.data ?? [])
      .map((row) => row.user_id)
      .filter((id) => names.has(id)),
    totalCents: summary.totalCents,
    perPersonCents: summary.perPersonCents,
    count: summary.count,
    myBalanceCents: cents(myBalance),
    balances: balances.data
      .map((b) => ({
        id: b.user_id,
        name: name(b.user_id),
        cents: cents(b.net_amount),
      }))
      .filter((b) => b.cents !== 0)
      .sort((a, b) => b.cents - a.cents),
    debts: debts.data.map((d) => ({
      debtor: d.debtor,
      creditor: d.creditor,
      debtorName: name(d.debtor),
      creditorName: name(d.creditor),
      cents: cents(d.amount),
      canSettle: isAdmin || d.debtor === user.id || d.creditor === user.id,
      mine: d.debtor === user.id,
    })),
    expenses: expenses.data.map((e) => ({
      id: e.id,
      description: e.description,
      category: e.category,
      cents: cents(e.amount),
      payer: name(e.paid_by),
      people: e.expense_splits.length + e.expense_guest_shares.length,
      receiptId: e.receipt_id,
      canEdit:
        event.data.status !== "cancelled" &&
        !e.receipt_id &&
        !e.expense_guest_shares.length &&
        !e.expense_splits.some((s) => s.settled && s.user_id !== e.paid_by) &&
        (isAdmin || e.created_by === user.id),
      paidBy: e.paid_by,
      shares: e.expense_splits.map((s) => ({
        userId: s.user_id,
        cents: cents(s.share_amount),
      })),
      // Los gastos de una factura se corrigen desde la factura (la base de
      // datos tampoco deja borrarlos sueltos).
      canDelete: !e.receipt_id && (isAdmin || e.created_by === user.id),
    })),
  };
}

/** Total y promedio por participante para el resumen del plan. */
export async function getExpenseSummary(groupId: string, eventId: string) {
  const { supabase } = await requireUser(
    `/groups/${groupId}/events/${eventId}`,
  );
  const { data, error } = await supabase
    .from("event_expense_summary")
    .select("total_amount, participant_count, expense_count")
    .eq("group_id", groupId)
    .eq("event_id", eventId)
    .maybeSingle();
  if (error) throw new Error("No se pudieron cargar los gastos.");
  const totalCents = cents(data?.total_amount ?? 0);
  const people = data?.participant_count ?? 0;
  return {
    totalCents,
    perPersonCents: people ? Math.round(totalCents / people) : 0,
    count: data?.expense_count ?? 0,
  };
}
