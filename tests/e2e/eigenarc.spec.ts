import { test, expect } from "@playwright/test";

test.describe("EigenArc Core User Journey", () => {
  test("completes a full Review → Prove → Understand → Retain cycle", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText("Configurable Retry Limit")).toBeVisible();

    // Start the daily challenge
    await page.getByRole("link", { name: /Start review/i }).click();
    await expect(page).toHaveURL(/\/challenge\/retry-count-zero/);

    // Stage 1: Select line 8, choose verdict, enter reasoning
    await page.getByRole("button", { name: "Select line 8" }).click();
    await page.getByRole("radio", { name: "Request changes" }).click();
    await page
      .getByLabel(/Explain your reasoning/i)
      .fill("0 is falsy, so || overrides it to 3 instead of keeping 0.");

    // Commit judgment (pick visible button for mobile or desktop)
    const commitBtn = page
      .locator("button:visible", { hasText: /Commit judgment/i })
      .first();
    await commitBtn.click();

    // Stage 2: Select prediction and run deterministic test
    await expect(
      page.getByText(/Test an edge case against real execution/i)
    ).toBeVisible();
    await page.getByRole("button", { name: /Returns 3/i }).click();
    const runBtn = page
      .locator("button:visible", { hasText: /Run test/i })
      .first();
    await runBtn.click();

    await expect(page.getByText("Test failed")).toBeVisible();
    await expect(page.getByText(/Expected 0 retries/i)).toBeVisible();

    // Proceed to Stage 3: Understand
    const understandBtn = page
      .locator("button:visible", {
        hasText: /Understand why|See explanation/i,
      })
      .first();
    await understandBtn.click();

    await expect(
      page.getByText("Nullish Coalescing vs. Falsy Fallback")
    ).toBeVisible();

    // Finish review
    const finishBtn = page
      .locator("button:visible", { hasText: /Finish review/i })
      .first();
    await finishBtn.click();
    await expect(page.getByText("Review saved")).toBeVisible();

    // Verify persistence in History
    await page.goto("/history");
    await expect(page.getByText("Configurable Retry Limit")).toBeVisible();
  });

  test("has no horizontal page overflow across required viewports", async ({
    page,
  }) => {
    const widths = [320, 375, 390, 430, 768, 1024, 1440];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow detected at ${width}px on /`).toBe(
        false
      );

      await page.goto("/challenge/retry-count-zero");
      const challengeOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth
      );
      expect(
        challengeOverflow,
        `Horizontal overflow detected at ${width}px on /challenge`
      ).toBe(false);
    }
  });
});
