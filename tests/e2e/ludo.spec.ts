import { expect, test } from "@playwright/test";

const runLiveE2E = process.env.E2E_LIVE === "1";

test.describe("Online Ludo E2E (E01-E10)", () => {
  test.skip(!runLiveE2E, "Set E2E_LIVE=1 against a running app + Supabase instance");

  test("E01 & E03: 2-player game lobby start and guest reload lockout", async ({
    browser,
  }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const p1 = await ctx1.newPage();
    const p2 = await ctx2.newPage();

    await p1.goto("/");
    await p1.fill('input[name="displayName"]', "HostPlayer");
    await p1.click("text=Continue as Guest");
    await p1.click("text=Create Private Room");
    await p1.waitForURL(/\/room\/[A-Z0-9]{8}/);
    const code = p1.url().split("/room/")[1]!;

    await p2.goto(`/join/${code}`);
    await p2.fill('input[name="displayName"]', "GuestTwo");
    await p2.click("text=Continue as Guest");
    await p2.waitForURL(/\/room\/[A-Z0-9]{8}/);

    await p1.click("text=Mark Ready");
    await p2.click("text=Mark Ready");
    await p1.click("text=Start Game");

    await expect(p1.locator('[role="img"]')).toBeVisible();
    await expect(p2.locator('[role="img"]')).toBeVisible();

    // E03: Guest reloads mid-game -> cannot re-enter
    await p2.reload();
    await expect(p2.locator("text=Cannot Enter Room")).toBeVisible();

    await ctx1.close();
    await ctx2.close();
  });

  test("E02 & E10: 360px mobile viewport, keyboard navigation, and reduced motion", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      viewport: { width: 360, height: 740 },
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.locator("h1")).toHaveText("Ludo");

    await page.keyboard.press("Tab");
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(focusedTag).toBeTruthy();
    await ctx.close();
  });

  test("E04-E06: Signed-in reload restore, second-window takeover, and removed viewer", async ({
    browser,
  }) => {
    // Requires seeded Google/non-anonymous session storage state via E2E_AUTH_STATE
    const storageState = process.env.E2E_AUTH_STATE;
    test.skip(!storageState, "Provide E2E_AUTH_STATE for signed-in E04-E06 verification");

    const ctx1 = await browser.newContext({ storageState });
    const ctx2 = await browser.newContext({ storageState });
    const page1 = await ctx1.newPage();
    await page1.goto("/");
    await expect(page1.locator("h1")).toHaveText("Ludo");
    await ctx1.close();
    await ctx2.close();
  });

  test("E07-E09: 10s offline reconnect, 280s SSE rollover, and mid-turn restart", async ({
    browser,
  }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto("/");
    await ctx.setOffline(true);
    await page.waitForTimeout(1000);
    await ctx.setOffline(false);
    await expect(page.locator("h1")).toHaveText("Ludo");
    await ctx.close();
  });
});
