import { expect, test } from "@playwright/test";
import { fillNewEvent, login, seed, upcomingEventPath } from "./helpers";

test("registra dos gastos seguidos y permite retirarlos", async ({ page }) => {
  await login(page, seed.admin.email);
  await page.goto(`${await upcomingEventPath(page)}?section=gastos`);
  // Los gastos con edición repiten estas etiquetas.
  const form = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Guardar gasto" }) });
  const description = form.getByLabel("Descripción", { exact: true });
  const amount = form.getByLabel("Monto (USD)", { exact: true });
  const stamp = Date.now();

  for (const name of [`Hielo ${stamp}`, `Carbón ${stamp}`]) {
    await description.fill(name);
    await amount.fill("19.00");
    await page.getByRole("button", { name: "Guardar gasto" }).click();
    const expense = page.getByRole("listitem").filter({ hasText: name });
    await expect(expense).toBeVisible();
    await expect(expense).toContainText("19.00");
    await expense.getByLabel(`Opciones de ${name}`).click();
    const updated = `${name} editado`;
    await expense.getByLabel("Descripción", { exact: true }).fill(updated);
    await expense.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(expense.getByText(updated, { exact: true })).toBeVisible();
    await expense.getByRole("button", { name: "Eliminar gasto" }).click();
    await expect(expense).toHaveCount(0);
  }
});

test("salda una cadena de tres personas con las transferencias sugeridas", async ({
  page,
}) => {
  await login(page, seed.admin.email);
  // Muy adelante: las demás pruebas usan la primera salida por empezar.
  await fillNewEvent(page, `Cadena ${Date.now()}`, 90);
  await page.getByRole("button", { name: "Publicar evento" }).click();
  await page.waitForURL(/\/events\/[0-9a-f-]+/);
  await page.goto(`${new URL(page.url()).pathname}?section=gastos`);

  // Luis debe 100 a Ana y Ana debe 40 a Sofía.
  const form = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Guardar gasto" }) });
  for (const { name, amount, payer, participant } of [
    { name: "Casa", amount: "100.00", payer: "Tú", participant: /Luis/ },
    {
      name: "Comida",
      amount: "40.00",
      payer: "Sofía Ramírez",
      participant: /Tú/,
    },
  ]) {
    await form.getByLabel("Descripción", { exact: true }).fill(name);
    await form.getByLabel("Monto (USD)", { exact: true }).fill(amount);
    await form
      .getByRole("combobox", { name: "Pagó" })
      .selectOption({ label: payer });
    for (const box of await form.getByRole("checkbox").all())
      await box.uncheck();
    await form.getByRole("checkbox", { name: participant }).check();
    await form.getByRole("button", { name: "Guardar gasto" }).click();
    await expect(page.getByLabel(`Opciones de ${name}`)).toBeVisible();
  }

  const debts = page.getByRole("listitem").filter({
    has: page.getByRole("button", { name: "Marcar saldado" }),
  });
  await expect(debts).toHaveCount(2);
  await debts
    .filter({ hasText: "60.00" })
    .getByRole("button", { name: "Marcar saldado" })
    .click();
  await expect(debts).toHaveCount(1);
  await expect(debts).toContainText("40.00");
  await debts.getByRole("button", { name: "Marcar saldado" }).click();
  await expect(page.getByText("Todo el mundo está a mano.")).toBeVisible();
});

test("el reparto personalizado no se guarda hasta que cuadra", async ({
  page,
}) => {
  await login(page, seed.admin.email);
  await fillNewEvent(page, `Reparto ${Date.now()}`, 100);
  await page.getByRole("button", { name: "Publicar evento" }).click();
  await page.waitForURL(/\/events\/[0-9a-f-]+/);
  await page.goto(`${new URL(page.url()).pathname}?section=gastos`);
  const save = page.getByRole("button", { name: "Guardar gasto" });
  const form = page.locator("form").filter({ has: save });
  await form.getByLabel("Descripción", { exact: true }).fill("Bote");
  await form.getByLabel("Monto (USD)", { exact: true }).fill("30.00");
  for (const box of await form.getByRole("checkbox").all()) await box.uncheck();
  await expect(save).toBeDisabled();
  await form.getByRole("checkbox", { name: /Tú/ }).check();
  await form.getByRole("checkbox", { name: /Luis/ }).check();
  await form.getByRole("radio", { name: "Personalizado" }).click();
  await form.getByLabel("Monto de Tú").fill("10");
  await expect(save).toBeDisabled();
  await form
    .getByRole("button", { name: "Repartir lo que falta ($20.00)" })
    .click();
  await expect(form.getByLabel(/Monto de Luis/)).toHaveValue("20.00");
  await save.click();
  await expect(page.getByLabel("Opciones de Bote")).toBeVisible();
});
