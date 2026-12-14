import { test, expect } from "@playwright/test";
import { getYouTubeVideoId } from "../../src/lib/youtube";

test("YouTube background accepts supported video links and rejects other hosts", () => {
  expect(getYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  expect(getYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  expect(getYouTubeVideoId("https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
  expect(getYouTubeVideoId("javascript:alert(1)")).toBeNull();
});

test("home renders the profile form and join form", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "N🚫 FILTERS" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Crea Stanza" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unisciti" })).toBeVisible();
});

test("TV route renders the connection state", async ({ page }) => {
  await page.goto("/tv/00000000-0000-0000-0000-000000000000");
  await expect(page.getByText(/Connessione alla partita|Schermata TV non valida/)).toBeVisible({
    timeout: 10_000,
  });
});
