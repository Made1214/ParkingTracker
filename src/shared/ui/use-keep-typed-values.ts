"use client";
import { useLayoutEffect, useRef } from "react";

type Field = HTMLInputElement | HTMLTextAreaElement;

/** Escribe como lo haría el navegador, para que React vea un cambio. */
function retype(field: Field, typed: string) {
  const prototype =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  field.value = field.defaultValue;
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(field, typed);
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Conserva lo que se escribió antes de que React tomara el control de la
 * página. React no se entera de esos cambios: el campo los muestra, pero el
 * estado sigue vacío y el siguiente render los borra. Al montar el formulario
 * se le vuelven a anunciar.
 */
export function useKeepTypedValues() {
  const ref = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    for (const field of ref.current?.elements ?? []) {
      if (field instanceof HTMLTextAreaElement) {
        if (field.value !== field.defaultValue) retype(field, field.value);
      } else if (field instanceof HTMLInputElement) {
        if (field.type === "checkbox") {
          if (field.checked === field.defaultChecked) continue;
          field.checked = field.defaultChecked;
          field.click();
        } else if (
          !["hidden", "file", "radio", "submit", "button"].includes(
            field.type,
          ) &&
          field.value !== field.defaultValue
        )
          retype(field, field.value);
      }
    }
  }, []);
  return ref;
}
