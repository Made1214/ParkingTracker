import { expect, test } from "@playwright/test";
import { login, seed, upcomingEventPath } from "./helpers";

test("lo escrito antes de que cargue la app no se pierde", async ({
  browser,
}) => {
  // El service worker serviría los scripts sin pasar por `route`.
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  await login(page, seed.admin.email);
  const path = await upcomingEventPath(page);

  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await released;
    await route.continue();
  });
  await page.goto(`${path}?section=votaciones`, { waitUntil: "commit" });
  const question = page.getByLabel("¿Qué quieren decidir?");
  // Sin `fill`: WebKit no muestra el formulario mientras los scripts están
  // retenidos, y en un campo oculto no se puede escribir con el teclado.
  await question.evaluate((input: HTMLInputElement) => {
    input.value = "¿Playa o montaña?";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(question).toHaveValue("¿Playa o montaña?");
  release();

  // Que aparezca otra opción prueba que React ya responde y volvió a pintar.
  await expect(async () => {
    await page.getByRole("button", { name: "Agregar opción" }).click();
    await expect(page.getByLabel("Opción 3", { exact: true })).toBeVisible({
      timeout: 1_000,
    });
  }).toPass();
  await expect(question).toHaveValue("¿Playa o montaña?");
  await context.close();
});
