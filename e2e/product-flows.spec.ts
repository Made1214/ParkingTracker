import { expect, test } from "@playwright/test";
import {
  fillNewEvent,
  groupUrl,
  login,
  seed,
  upcomingEventPath,
} from "./helpers";

test("crea y elimina un borrador desde el detalle", async ({ page }) => {
  await login(page, seed.admin.email);
  const title = `Borrador ${Date.now()}`;
  await fillNewEvent(page, title, 7);
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.getByText("Eliminar borrador", { exact: true }).click();
  await page.getByRole("button", { name: "Confirmar eliminación" }).click();
  await page.waitForURL(`**${groupUrl}`);
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
});

test("gestiona invitados sin abrir el lector de facturas", async ({ page }) => {
  await login(page, seed.admin.email);
  await page.goto(`${await upcomingEventPath(page)}?section=gastos`);
  await page.getByText("Invitados de la salida", { exact: true }).click();
  const name = `Invitado ${Date.now()}`;
  const add = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Añadir invitado" }) });
  await add.getByLabel("Nombre", { exact: true }).fill(name);
  await add.getByRole("button", { name: "Añadir invitado" }).click();
  await page.getByText(name, { exact: true }).click();
  const rename = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Guardar nombre" }) });
  await rename.getByLabel("Nombre", { exact: true }).fill(`${name} editado`);
  await rename.getByRole("button", { name: "Guardar nombre" }).click();
  await expect(
    page.getByText(`${name} editado`, { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Eliminar invitado" }).click();
  await expect(page.getByText(`${name} editado`, { exact: true })).toHaveCount(
    0,
  );
});

test("crea y reclama una tarea, y permite editarla y eliminarla", async ({
  page,
}) => {
  await login(page, seed.admin.email);
  await page.goto(`${await upcomingEventPath(page)}?section=tareas`);
  const title = `Tarea ${Date.now()}`;
  await page.getByRole("button", { name: "Añadir tarea" }).click();
  const form = page.getByRole("form", { name: "Añadir tarea" });
  await form.getByLabel("¿Qué hace falta?").fill(title);
  await form.getByRole("button", { name: "Añadir tarea" }).click();
  const row = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await row.getByRole("button", { name: "Asignarme" }).click();
  await expect(row.getByRole("button", { name: "Asignarme" })).toHaveCount(0);
  await row.getByRole("button", { name: `Editar: ${title}` }).click();
  await row.getByLabel("Título", { exact: true }).fill(`${title} editada`);
  await row.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByRole("heading", { name: `${title} editada` }),
  ).toBeVisible();
  await page.getByRole("button", { name: `Editar: ${title} editada` }).click();
  await page.getByRole("button", { name: "Eliminar tarea" }).click();
  await expect(
    page.getByRole("heading", { name: `${title} editada` }),
  ).toHaveCount(0);
});

test("ordena las tareas vencidas, filtra las propias y cuenta las abiertas", async ({
  page,
}) => {
  await login(page, seed.admin.email);
  await fillNewEvent(page, `Tareas ${Date.now()}`, 95);
  await page.getByRole("button", { name: "Publicar evento" }).click();
  await page.waitForURL(/\/events\/[0-9a-f-]+/);
  await page.goto(`${new URL(page.url()).pathname}?section=tareas`);
  const form = page.getByRole("form", { name: "Añadir tarea" });
  const titles = page
    .getByRole("list", { name: "Tareas del evento" })
    .getByRole("heading");
  for (const { title, due, mine } of [
    { title: "Hielo", due: "", mine: true },
    { title: "Carbón", due: "2026-01-02T10:00", mine: false },
  ]) {
    await page.getByRole("button", { name: "Añadir tarea" }).click();
    await form.getByLabel("¿Qué hace falta?").fill(title);
    await form.getByLabel("Fecha límite (opcional)").fill(due);
    if (mine)
      await form
        .getByLabel("Responsable")
        .selectOption({ label: "Ana Torres (tú)" });
    await form.getByRole("button", { name: "Añadir tarea" }).click();
    await expect(form).toHaveCount(0);
  }
  await expect(titles).toHaveText(["Carbón", "Hielo"]);
  const tab = page
    .getByRole("navigation", { name: "Secciones de la salida" })
    .getByRole("link", { name: /^Tareas/ });
  await expect(tab).toContainText("2");

  await page.getByRole("button", { name: "Completar: Carbón" }).click();
  await expect(titles).toHaveText(["Hielo", "Carbón"]);
  await expect(tab).toContainText("1");

  await page.getByRole("button", { name: /^Mis tareas/ }).click();
  await expect(titles).toHaveText(["Hielo"]);
});
