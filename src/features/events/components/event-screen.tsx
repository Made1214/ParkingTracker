import { Suspense } from "react";
import Link from "next/link";
import { AlignLeft, Camera, Clock3, MapPin, PencilLine } from "lucide-react";
import { AttendancePanel } from "@/features/rsvp";
import {
  PollComposer,
  ProposalsPanel,
  PollsPanel,
  getLivePoll,
} from "@/features/proposals";
import { TasksPanel, getTaskProgress } from "@/features/tasks";
import { SchedulePanel } from "@/features/schedule";
import { CommentsPanel } from "@/features/comments";
import { GalleryPanel } from "@/features/gallery";
import {
  ExpensesPanel,
  formatMoney,
  getExpenseSummary,
} from "@/features/expenses";
import { Breadcrumbs } from "@/shared/ui/breadcrumbs";
import { Card } from "@/shared/ui/card";
import { Motion } from "@/shared/ui/motion";
import { panamaTime, shortDate } from "@/shared/lib/utils";
import { getEvent } from "../api/queries";
import { statusLabels } from "./event-list";
import { ManageEvent } from "./manage-event";
import { EventCover } from "./event-cover";
import { EventTabs } from "./event-tabs";
import { PanelBoundary } from "./panel-boundary";
import styles from "./event-screen.module.css";

const sections = [
  { value: "plan", label: "Plan" },
  { value: "votaciones", label: "Votos" },
  { value: "gastos", label: "Gastos" },
  { value: "tareas", label: "Tareas" },
  { value: "fotos", label: "Fotos" },
  { value: "comentarios", label: "Comentarios" },
] as const;

// Compone el detalle de la salida y muestra el panel de la pestaña activa.
export async function EventScreen({
  groupId,
  eventId,
  section,
  comments,
  photos,
}: {
  groupId: string;
  eventId: string;
  section?: string | string[];
  /** `?comentarios=`: cursor de los hilos anteriores. */
  comments?: string | string[];
  photos?: string | string[];
}) {
  const [
    { event, groupName, organizer, user, canRespond, canManage },
    live,
    tasks,
  ] = await Promise.all([
    getEvent(groupId, eventId),
    getLivePoll(groupId, eventId),
    // El contador es un extra: si falla, la salida se muestra sin él.
    getTaskProgress(groupId, eventId).catch(() => ({ done: 0, total: 0 })),
  ]);
  const active =
    sections.find((item) => item.value === section)?.value ?? "plan";
  const eventUrl = `/groups/${groupId}/events/${eventId}`;
  const open = event.status === "published";
  const sameDay = shortDate(event.starts_at) === shortDate(event.ends_at);

  return (
    <>
      {event.cover_public_id && (
        <EventCover
          key={event.updated_at}
          groupId={groupId}
          eventId={eventId}
          revision={event.updated_at}
        />
      )}
      <header className={styles.hero}>
        <Breadcrumbs
          items={[
            { label: "Inicio", href: "/groups" },
            { label: groupName, href: `/groups/${groupId}` },
            { label: event.title },
          ]}
        />
        <p className={styles.eyebrow}>
          {open && <span className="status-beacon" aria-hidden="true" />}
          {statusLabels[event.status].toUpperCase()}
          {organizer && ` · ORGANIZA ${organizer.toUpperCase()}`}
        </p>
        <h1>{event.title}</h1>
        <div className={styles.heroFoot}>
          <ul className={styles.meta}>
            <li>
              <Clock3 size={18} aria-hidden="true" />
              {shortDate(event.starts_at)} · {panamaTime(event.starts_at)} –{" "}
              {sameDay
                ? panamaTime(event.ends_at)
                : `${shortDate(event.ends_at)} ${panamaTime(event.ends_at)}`}
              <span className={styles.tz}>hora de Panamá</span>
            </li>
            <li>
              <MapPin size={18} aria-hidden="true" />
              {event.location || "Lugar por confirmar"}
            </li>
          </ul>
          {canManage && (
            <Link href={`${eventUrl}#gestionar`} className={styles.heroAction}>
              <PencilLine size={16} aria-hidden="true" /> Editar o cancelar
            </Link>
          )}
        </div>
      </header>

      <EventTabs
        sections={sections}
        active={active}
        eventUrl={eventUrl}
        pollCount={live.openCount}
        openTasks={tasks.total - tasks.done}
        eventId={eventId}
        userId={user.id}
      />

      {event.status === "cancelled" && (
        <aside className={styles.cancelBanner} aria-label="Salida cancelada">
          <strong>Esta salida se canceló.</strong>
          {event.cancel_reason && (
            <p>
              Motivo: <q>{event.cancel_reason}</q>
            </p>
          )}
        </aside>
      )}
      {event.status === "finished" && active !== "fotos" && (
        <aside
          className={styles.photoBanner}
          aria-label="Recuerdo de la salida"
        >
          <div className={styles.photoBannerContent}>
            <span className={styles.photoBannerIcon} aria-hidden="true">
              <Camera size={24} />
            </span>
            <p className={styles.photoBannerText}>
              ¡La salida terminó! Sube tus fotos para guardar el recuerdo del
              grupo.
            </p>
          </div>
          <Link
            href={`${eventUrl}?section=fotos`}
            className={styles.photoBannerAction}
          >
            ¡Sube tus fotos!
          </Link>
        </aside>
      )}

      {active === "plan" && (
        <>
          <div className={styles.planGrid}>
            <div className={styles.planMain}>
              <PanelBoundary label="cronograma">
                <Suspense fallback={<PanelSkeleton label="cronograma" />}>
                  <SchedulePanel groupId={groupId} eventId={eventId} />
                </Suspense>
              </PanelBoundary>
              {event.description && (
                <Card className={styles.notes}>
                  <h2>
                    <AlignLeft size={16} aria-hidden="true" /> Notas del plan
                  </h2>
                  <p>{event.description}</p>
                </Card>
              )}
              {canManage && (
                <div id="gestionar" className={styles.manage}>
                  <ManageEvent event={event} />
                </div>
              )}
            </div>
            <aside className={styles.planSide}>
              <AttendancePanel
                groupId={groupId}
                eventId={eventId}
                userId={user.id}
                open={canRespond}
              />
              {live.poll && (
                <Motion>
                  <Link
                    href={`${eventUrl}?section=votaciones`}
                    className={styles.livePoll}
                  >
                    <span className={styles.liveLabel}>
                      <span className="status-beacon" aria-hidden="true" />
                      VOTACIÓN EN VIVO
                    </span>
                    <h2>{live.poll.question}</h2>
                    <ul>
                      {live.poll.options.slice(0, 3).map((option) => (
                        <li key={option.id}>
                          <span>
                            {option.label}
                            <strong data-count>{option.percent}%</strong>
                          </span>
                          <span className={styles.bar} aria-hidden="true">
                            <span
                              data-grow="x"
                              style={{ width: `${option.percent}%` }}
                            />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Link>
                </Motion>
              )}
              <PanelBoundary label="el resumen" quiet>
                <Suspense fallback={null}>
                  <PlanStats groupId={groupId} eventId={eventId} />
                </Suspense>
              </PanelBoundary>
            </aside>
          </div>
        </>
      )}
      {active === "votaciones" && (
        <div className={styles.panels}>
          <PanelBoundary label="votaciones">
            <Suspense fallback={<PanelSkeleton label="votaciones" />}>
              <PollsPanel groupId={groupId} eventId={eventId} open={open} />
            </Suspense>
          </PanelBoundary>
          <div className={styles.side}>
            {open && (
              <PollComposer groupId={groupId} eventId={eventId} standalone />
            )}
            <PanelBoundary label="propuestas">
              <Suspense fallback={<PanelSkeleton label="propuestas" />}>
                <ProposalsPanel
                  groupId={groupId}
                  eventId={eventId}
                  open={open}
                />
              </Suspense>
            </PanelBoundary>
          </div>
        </div>
      )}
      {active === "gastos" && (
        <PanelBoundary label="gastos">
          <Suspense fallback={<PanelSkeleton label="gastos" />}>
            <ExpensesPanel groupId={groupId} eventId={eventId} />
          </Suspense>
        </PanelBoundary>
      )}
      {active === "fotos" && (
        <PanelBoundary label="fotos">
          <Suspense fallback={<PanelSkeleton label="fotos" />}>
            <GalleryPanel
              groupId={groupId}
              eventId={eventId}
              cursor={Array.isArray(photos) ? photos[0] : photos}
            />
          </Suspense>
        </PanelBoundary>
      )}
      {active === "comentarios" && (
        <PanelBoundary label="comentarios">
          <Suspense fallback={<PanelSkeleton label="comentarios" />}>
            <CommentsPanel
              groupId={groupId}
              eventId={eventId}
              cursor={Array.isArray(comments) ? comments[0] : comments}
            />
          </Suspense>
        </PanelBoundary>
      )}
      {active === "tareas" && (
        <PanelBoundary label="tareas">
          <Suspense fallback={<PanelSkeleton label="tareas" />}>
            <TasksPanel groupId={groupId} eventId={eventId} readOnly={!open} />
          </Suspense>
        </PanelBoundary>
      )}
    </>
  );
}

async function PlanStats({
  groupId,
  eventId,
}: {
  groupId: string;
  eventId: string;
}) {
  const [tasks, expenses] = await Promise.all([
    getTaskProgress(groupId, eventId),
    getExpenseSummary(groupId, eventId),
  ]);
  const eventUrl = `/groups/${groupId}/events/${eventId}`;
  return (
    <Motion>
      <div className={styles.stats}>
        <Link href={`${eventUrl}?section=tareas`} className={styles.stat}>
          <span className="eyebrow">TAREAS</span>
          <strong data-count="first">
            {tasks.done}/{tasks.total}
          </strong>
          <span className={styles.bar} aria-hidden="true">
            <span
              data-grow="x"
              style={{
                width: `${tasks.total ? (tasks.done / tasks.total) * 100 : 0}%`,
              }}
            />
          </span>
        </Link>
        <Link href={`${eventUrl}?section=gastos`} className={styles.stat}>
          <span className="eyebrow">GASTOS</span>
          <strong data-count>{formatMoney(expenses.totalCents)}</strong>
          <span className="small muted">
            {expenses.count
              ? `${formatMoney(expenses.perPersonCents)} por persona`
              : "Sin gastos aún"}
          </span>
        </Link>
      </div>
    </Motion>
  );
}

function PanelSkeleton({ label }: { label: string }) {
  return (
    <div
      className={styles.skeleton}
      role="status"
      aria-label={`Cargando ${label}`}
    >
      <span className="sr-only">Cargando {label}...</span>
      <div aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
