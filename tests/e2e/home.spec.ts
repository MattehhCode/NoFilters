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
  await expect(page.getByRole("heading", { name: "Un party game da 3 a 8 giocatori" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Crea Stanza" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unisciti" })).toBeVisible();
  await expect(page.getByText("Account (facoltativo)")).toBeVisible();
});

test("account registration remains optional and starts with email verification", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Account (facoltativo)").click();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByRole("button", { name: "Invia email di verifica" })).toBeVisible();
  await expect(page.getByLabel("Password")).toHaveCount(0);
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
