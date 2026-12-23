import { test, expect } from "@playwright/test";
import { getDirectAudioUrl } from "../../src/lib/audio";

test("background audio accepts secure direct URLs and rejects unsupported sources", () => {
  const audioUrl = "https://cdn.example.com/music.mp3?token=public";
  expect(getDirectAudioUrl(` ${audioUrl} `)).toBe(audioUrl);
  expect(getDirectAudioUrl("http://cdn.example.com/music.mp3")).toBeNull();
  expect(getDirectAudioUrl("https://youtube.com/watch?v=example")).toBeNull();
  expect(getDirectAudioUrl("https://user:password@cdn.example.com/music.mp3")).toBeNull();
  expect(getDirectAudioUrl("javascript:alert(1)")).toBeNull();
});

test("home renders the profile form and join form", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "N🚫 FILTERS" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Un party game da 3 a 8 giocatori" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Crea Stanza" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unisciti" })).toBeVisible();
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
