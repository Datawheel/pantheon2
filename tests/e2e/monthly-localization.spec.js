import {expect, test} from "@playwright/test";

test("Dutch monthly feature links to the translated November article", async ({page}) => {
  await page.goto("/nl", {waitUntil: "domcontentloaded"});
  const feature = page.locator(".monthly-callout");
  await expect(feature).toHaveAttribute("href", "/nl/monthly/2026/november");
  await expect(feature).toContainText("Een keizerin, een senator en een nieuwe 007");
  await expect(feature.locator(".monthly-callout-description")).toHaveCSS("color", "rgb(54, 54, 54)");

  await feature.click();
  await expect(page.locator(".monthly-hero-headline")).toHaveText("Een keizerin, een senator en een nieuwe 007");
  await expect(page.locator("#big-story + .monthly-editorial a").first()).toHaveAttribute(
    "href", "/nl/profile/person/Empress_Elisabeth_of_Austria",
  );
  await expect(async () => {
    await page.getByRole("button", {name: "Grootste dalingen"}).click();
    await expect(page.locator(".monthly-table tbody tr").first()).toContainText("Christa Pike", {timeout: 1000});
  }).toPass({timeout: 10000});
  await page.getByRole("textbox", {name: "Doorzoek het archief"}).fill("Christa Pike");
  await expect(page.locator(".monthly-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".monthly-table tbody tr")).toContainText("Christa Pike");
});

test("Portuguese news submenu uses the same labels on desktop, mobile and in the footer", async ({page}) => {
  await page.goto("/pt/monthly/2026/november", {waitUntil: "domcontentloaded"});
  const desktop = page.locator("#navigation");
  await desktop.locator(".news-link").hover();

  async function checkLinks(container) {
    const daily = container.getByRole("link", {name: "Edição diária", exact: true});
    const monthly = container.getByRole("link", {name: "Edição mensal", exact: true});
    await expect(daily).toBeVisible();
    await expect(daily).toHaveAttribute("href", "/pt/news");
    await expect(monthly).toBeVisible();
    await expect(monthly).toHaveAttribute("href", "/pt/monthly");
  }

  await checkLinks(desktop);
  await checkLinks(page.locator(".global-footer"));
  await page.setViewportSize({width: 390, height: 844});
  await desktop.locator(".nav-btn").click();
  await checkLinks(page.locator(".mobileNavigation"));
});
