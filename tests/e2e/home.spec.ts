import { test, expect } from "@playwright/test";
import { parseBackgroundMedia } from "../../src/lib/audio";

test("background media accepts direct audio and normalizes valid YouTube links", () => {
  const audioUrl = "https://cdn.example.com/music.mp3?token=public";
  expect(parseBackgroundMedia(` ${audioUrl} `)).toEqual({ kind: "audio", url: audioUrl });
  expect(parseBackgroundMedia("https://youtu.be/abcDEF_1234?t=30")).toEqual({
    kind: "youtube",
    url: "https://www.youtube.com/watch?v=abcDEF_1234",
    videoId: "abcDEF_1234",
  });
  expect(parseBackgroundMedia("https://www.youtube.com/watch?v=abcDEF_1234")).toEqual({
    kind: "youtube",
    url: "https://www.youtube.com/watch?v=abcDEF_1234",
    videoId: "abcDEF_1234",
  });
  expect(parseBackgroundMedia("http://cdn.example.com/music.mp3")).toBeNull();
  expect(parseBackgroundMedia("https://youtube.com/watch?v=short")).toBeNull();
  expect(parseBackgroundMedia("https://user:password@cdn.example.com/music.mp3")).toBeNull();
  expect(parseBackgroundMedia("javascript:alert(1)")).toBeNull();
});

test("home renders the profile form and join form", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "N🚫 FILTERS" })).toBeVisible();
  await expect(page.getByText("3–8 giocatori · accesso ospite")).toBeVisible();
  await expect(page.getByRole("button", { name: "Crea stanza" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unisciti" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Come si gioca" })).toBeVisible();
  await expect(page.locator('summary[aria-label="Account (facoltativo)"]')).toBeVisible();
});

test("room invitations include a generated Open Graph image", async ({ request }) => {
  const response = await request.get("/room/ABCD");
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain('property="og:image"');
  expect(html).toContain("/opengraph-image");

  const image = await request.get("/opengraph-image");
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toContain("image/png");
});

test("account registration remains optional and starts with email verification", async ({ page }) => {
  await page.goto("/");
  await page.locator('summary[aria-label="Account (facoltativo)"]').click();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByRole("button", { name: "Invia email di verifica" })).toBeVisible();
  await expect(page.getByLabel("Password")).toHaveCount(0);
});

test("forgot password requests a recovery link without exposing account existence", async ({ page }) => {
  let recoveryRequested = false;
  await page.route("**/auth/v1/recover*", async (route) => {
    recoveryRequested = true;
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await page.goto("/");
  await page.locator('summary[aria-label="Account (facoltativo)"]').click();
  await page.getByRole("button", { name: "Accedi", exact: true }).first().click();
  await page.getByRole("button", { name: "Hai dimenticato la password?" }).click();
  await expect(page.getByLabel("Email account")).toBeVisible();
  await page.getByLabel("Email account").fill("player@example.com");
  await page.getByRole("button", { name: "Invia link di recupero" }).click();
  await expect(page.getByRole("status")).toContainText("Se l'indirizzo è registrato");
  await expect(page.getByLabel("Password")).toHaveCount(0);
  expect(recoveryRequested).toBe(true);
});

test("home help explains the game in three steps", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Come si gioca" }).click();
  await expect(page.getByRole("dialog", { name: "Come si gioca" })).toBeVisible();
  await expect(page.getByText("Bastano tre passaggi.")).toBeVisible();
});

test("expired email verification links show recovery guidance and clean the URL", async ({ page }) => {
  await page.goto("/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired&sb=");
  await expect(page.locator("p[role='alert']")).toContainText("Il link è scaduto o è già stato usato");
  await expect(page).toHaveURL(/\/$/);
});

test("home join form fits a narrow mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");
  await expect(page.getByRole("textbox", { name: "Codice stanza" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unisciti" })).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
});

test("TV route renders the connection state", async ({ page }) => {
  await page.goto("/tv/00000000-0000-0000-0000-000000000000", { waitUntil: "domcontentloaded" });
  await expect(page.getByText(/Connessione alla partita|Schermata TV non valida/)).toBeVisible({
    timeout: 10_000,
  });
});
