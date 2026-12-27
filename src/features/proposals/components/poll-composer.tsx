"use client";

import { useActionState, useId, useState } from "react";
import {
  CalendarDays,
  Check,
  CirclePlus,
  ListChecks,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/shared/ui/button";
import { useKeepTypedValues } from "@/shared/ui/use-keep-typed-values";
import type { ActionState } from "@/shared/lib/forms";
import { createPoll } from "../api/actions";
import styles from "./decisions.module.css";

export function PollComposer({
  groupId,
  eventId,
  standalone = false,
}: {
  groupId: string;
  eventId: string;
  /** Tarjeta propia, siempre abierta (columna lateral de Votos). */
  standalone?: boolean;
}) {
  const id = useId();
  const form = useKeepTypedValues();
  const [expanded, setExpanded] = useState(standalone);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState([
    { id: 0, value: "" },
    { id: 1, value: "" },
  ]);
  const [nextId, setNextId] = useState(2);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [multiple, setMultiple] = useState(false);
  const [scheduled, setScheduled] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (previous: ActionState, data: FormData) => {
      data.set(
        "options",
        options
          .map((option) => option.value.trim())
          .filter(Boolean)
          .join("\n"),
      );
      data.set("closes_at", scheduled && date && time ? date + "T" + time : "");
      const result = await createPoll(previous, data);
      if (result.success) {
        setQuestion("");
        setOptions([
          { id: 0, value: "" },
          { id: 1, value: "" },
        ]);
        setNextId(2);
        setDate("");
        setTime("");
        setMultiple(false);
        setScheduled(false);
        setExpanded(standalone);
      }
      return result;
    },
    {},
  );
  return (
    <div className={standalone ? styles.composerCard : styles.createArea}>
      {standalone && <h2 id={id + "-title"}>Nueva votación</h2>}
      {!standalone && (
        <button
          type="button"
          className={styles.createTrigger}
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded(!expanded)}
          disabled={pending}
        >
          <span className={styles.triggerIcon}>
            <Plus size={19} aria-hidden="true" />
          </span>
          <span>
            <strong>Crear una votación</strong>
            <small>Haz una pregunta y deja que el grupo decida</small>
          </span>
          {expanded ? (
            <X size={18} aria-hidden="true" />
          ) : (
            <span className={styles.triggerAction}>
              Crear <span aria-hidden="true">→</span>
            </span>
          )}
        </button>
      )}
      {expanded && (
        <form
          ref={form}
          id={id}
          action={formAction}
          className={styles.pollComposer}
          aria-busy={pending}
          onReset={(event) => event.preventDefault()}
        >
          <input type="hidden" name="group_id" value={groupId} />
          <input type="hidden" name="event_id" value={eventId} />
          <fieldset className={styles.composerFields} disabled={pending}>
            <label className={styles.field} htmlFor={id + "-question"}>
              <span>¿Qué quieren decidir?</span>
              <input
                className="input"
                id={id + "-question"}
                name="question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                maxLength={200}
                required
                placeholder="Por ejemplo, ¿a dónde vamos a comer?"
              />
            </label>
            <div className={styles.formGroup}>
              <div className={styles.fieldHeading}>
                <span>
                  <ListChecks size={16} aria-hidden="true" /> Opciones de
                  respuesta
                </span>
                <small>{options.length}/10</small>
              </div>
              <p className={styles.hint}>
                Agrega al menos dos opciones para elegir.
              </p>
              <div className={styles.optionInputs}>
                {options.map((option, index) => (
                  <div className={styles.optionInput} key={option.id}>
                    <span aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <input
                      className="input"
                      aria-label={"Opción " + (index + 1)}
                      value={option.value}
                      onChange={(event) =>
                        setOptions((current) =>
                          current.map((item) =>
                            item.id === option.id
                              ? { ...item, value: event.target.value }
                              : item,
                          ),
                        )
                      }
                      maxLength={100}
                      required={index < 2}
                      placeholder={"Opción " + (index + 1)}
                    />
                    {options.length > 2 && (
                      <button
                        type="button"
                        className={styles.removeOption}
                        aria-label={"Eliminar opción " + (index + 1)}
                        onClick={() =>
                          setOptions((current) =>
                            current.filter((item) => item.id !== option.id),
                          )
                        }
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {options.length < 10 && (
                <button
                  type="button"
                  className={styles.addOption}
                  onClick={() => {
                    setOptions((current) => [
                      ...current,
                      { id: nextId, value: "" },
                    ]);
                    setNextId(nextId + 1);
                  }}
                >
                  <CirclePlus size={16} aria-hidden="true" /> Agregar opción
                </button>
              )}
            </div>
            <div className={styles.formGroup}>
              <div className={styles.fieldHeading}>
                <span>
                  <CalendarDays size={16} aria-hidden="true" /> Cierre de la
                  votación
                </span>
              </div>
              <p className={styles.hint}>
                Sin fecha, seguirá abierta hasta que se cierre manualmente o
                termine el evento.
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={scheduled}
                  onChange={(event) => setScheduled(event.target.checked)}
                />{" "}
                Programar cierre · hora de Panamá
              </label>
              <div className={styles.dateFields}>
                <label className={styles.field}>
                  Fecha
                  <input
                    className="input"
                    type="date"
                    required={scheduled}
                    disabled={!scheduled}
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                </label>
                <label className={styles.field}>
                  Hora
                  <input
                    className="input"
                    type="time"
                    required={scheduled}
                    disabled={!scheduled}
                    value={time}
                    onChange={(event) => setTime(event.target.value)}
                  />
                </label>
              </div>
            </div>
            <label className={styles.multipleChoice}>
              <span>
                <strong>Permitir varias opciones</strong>
                <small>Cada persona podrá elegir más de una respuesta.</small>
              </span>
              <input
                type="checkbox"
                name="allow_multiple"
                checked={multiple}
                onChange={(event) => setMultiple(event.target.checked)}
              />
              <span className={styles.switch} aria-hidden="true" />
            </label>
            {state.error && (
              <p className="message error" role="alert">
                {state.error}
              </p>
            )}
            <div className={styles.composerActions}>
              {!standalone && (
                <button
                  className={styles.cancel}
                  type="button"
                  onClick={() => setExpanded(false)}
                >
                  Cancelar
                </button>
              )}
              <Button type="submit" disabled={pending}>
                {pending ? (
                  "Creando…"
                ) : (
                  <>
                    <Check size={16} aria-hidden="true" /> Publicar votación
                  </>
                )}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
      {(standalone || !expanded) && state.success && (
        <p className="message success" role="status">
          {state.success}
        </p>
      )}
    </div>
  );
}
