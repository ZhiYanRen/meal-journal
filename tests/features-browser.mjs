import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export async function verifyMealFeatures(browser, base) {
  const context = await browser.newContext({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
  });
  const errors = [];
  context.on("page", (page) =>
    page.on("pageerror", (error) => errors.push(error.message)),
  );
  const page = await context.newPage();
  try {
    await page.goto(base);
    await expect(page.locator(".inline-meal")).toHaveCount(3);
    await expect(page.locator(".body-panel")).toContainText("只填一次");
    const today = await page.evaluate(() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    });
    for (const [meal, first] of [
      ["早餐", "三色燕麦45克，2勺酒酿"],
      ["午餐", "馒头130克"],
      ["晚餐", "黄米馒头90克"],
    ]) {
      await page
        .getByRole("button", { name: meal + "照片、备注及更多", exact: true })
        .click();
      await page
        .getByRole("button", { name: "套用" + meal + "参考文字", exact: true })
        .click();
      await expect(page.locator("#nutrient-carbs")).toHaveValue(first);
      if (meal === "早餐") {
        await expect(page.locator("#nutrient-fiber")).toHaveValue("3条蔬菜粉");
        await page.locator("#nutrient-carbs").fill("三色燕麦50克");
        await page
          .getByRole("button", { name: "套用早餐参考文字", exact: true })
          .click();
        await page
          .getByRole("button", { name: "取消", exact: true })
          .last()
          .click();
        await expect(page.locator("#nutrient-carbs")).toHaveValue(
          "三色燕麦50克",
        );
      }
      await page.getByRole("button", { name: "保存记录", exact: true }).click();
      await expect(page.locator("#editor")).not.toBeVisible();
    }
    await expect(page.locator(".journal-entry")).toHaveCount(3);
    await expect(
      page
        .locator(".journal-card")
        .first()
        .locator("[data-inline-field=carbs]"),
    ).toHaveValue("三色燕麦50克");
    await expect(
      page
        .locator(".journal-card")
        .last()
        .locator("[data-inline-field=protein]"),
    ).toHaveValue("蟹柳75克");
    await page.reload();
    await expect(
      page
        .locator(".journal-card")
        .first()
        .locator("[data-inline-field=carbs]"),
    ).toHaveValue("三色燕麦50克");
    const body = page.locator(".inline-body");
    await body
      .getByRole("button", { name: "保存身高体重", exact: true })
      .click();
    await expect(body.locator(".inline-error")).toContainText(
      "请填写身高和体重",
    );
    await body.getByLabel("身高（厘米）：", { exact: true }).fill("168.5");
    await body.getByLabel("体重（公斤）：", { exact: true }).fill("-1");
    await body
      .getByRole("button", { name: "保存身高体重", exact: true })
      .click();
    await expect(body.locator(".inline-error")).toContainText("体重");
    await body.getByLabel("体重（公斤）：", { exact: true }).fill("61.2");
    await body
      .getByRole("button", { name: "保存身高体重", exact: true })
      .click();
    await page
      .locator("#confirmation")
      .getByRole("button", { name: "取消", exact: true })
      .click();
    await expect(
      body.getByLabel("体重（公斤）：", { exact: true }),
    ).toHaveValue("61.2");
    await page.evaluate(() => {
      window.originalProfileAdd = IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add = function (...args) {
        if (this.name === "profile")
          throw new DOMException("测试存储空间不足", "QuotaExceededError");
        return window.originalProfileAdd.apply(this, args);
      };
    });
    await body
      .getByRole("button", { name: "保存身高体重", exact: true })
      .click();
    await page.getByRole("button", { name: "保存并锁定", exact: true }).click();
    await expect(body.locator(".inline-error")).toContainText("未能保存");
    await expect(
      body.getByLabel("体重（公斤）：", { exact: true }),
    ).toHaveValue("61.2");
    await page.evaluate(() => {
      IDBObjectStore.prototype.add = window.originalProfileAdd;
    });
    await body
      .getByRole("button", { name: "保存身高体重", exact: true })
      .click();
    await page.getByRole("button", { name: "保存并锁定", exact: true }).click();
    await expect(page.locator(".body-panel")).toContainText("61.2");
    await expect(page.locator(".body-panel input")).toHaveCount(0);
    for (const [name, width, height] of [
      ["ipad-landscape", 1180, 820],
      ["ipad-portrait", 820, 1180],
      ["phone", 390, 844],
      ["phone-landscape", 844, 390],
      ["pc", 1440, 1000],
      ["small-phone", 320, 740],
    ]) {
      await page.setViewportSize({ width, height });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        name + " structured overflow",
      );
      await page.screenshot({
        path: `work/structured-${name}.png`,
        fullPage: true,
        animations: "disabled",
      });
      await page.locator(".journal-card").first().locator(".entry-row").click();
      await expect(page.locator("#nutrient-carbs")).toHaveValue("三色燕麦50克");
      await page
        .getByRole("button", { name: "保存记录", exact: true })
        .scrollIntoViewIfNeeded();
      await expect(
        page.getByRole("button", { name: "保存记录", exact: true }),
      ).toBeInViewport();
      await page.keyboard.press("Escape");
    }
    await page.getByRole("link", { name: "我的手帐", exact: true }).click();
    await expect(page.locator(".body-history-row")).toHaveCount(0);
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "导出备份", exact: true }).click();
    const download = await pending;
    await download.saveAs("work/structured.backup.json");
    const backup = JSON.parse(
      await readFile("work/structured.backup.json", "utf8"),
    );
    assert.equal(backup.version, 3);
    assert.equal(backup.entries.length, 3);
    assert.equal(backup.bodyRecords.length, 0);
    assert.equal(backup.bodyProfile.weight, 61.2);
    assert.equal(
      backup.entries.find((e) => e.meal === "breakfast").nutrients.carbs,
      "三色燕麦50克",
    );
    const restore = await browser.newContext(),
      restored = await restore.newPage();
    await restored.goto(base);
    await restored.getByRole("link", { name: "我的手帐", exact: true }).click();
    await restored.locator("#backup-file").setInputFiles({
      name: "v2.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(backup)),
    });
    await restored
      .getByRole("button", { name: "合并导入", exact: true })
      .click();
    await expect(restored.locator("#backup-status")).toContainText(
      "已导入 3 条",
    );
    await expect(restored.locator(".body-history-row")).toHaveCount(0);
    await restored.getByRole("link", { name: "今日打卡", exact: true }).click();
    await expect(restored.locator(".body-panel")).toContainText("61.2");
    await expect(
      restored
        .locator(".journal-card")
        .first()
        .locator("[data-inline-field=carbs]"),
    ).toHaveValue("三色燕麦50克");
    await restored.getByRole("link", { name: "日历回看", exact: true }).click();
    await expect(restored.locator(".nutrient-list")).toHaveCount(3);
    await expect(restored.locator(".body-panel")).toHaveCount(0);
    await expect(restored.locator(".detail-entry")).toHaveCount(3);
    await restore.close();
    await page.getByRole("link", { name: "今日打卡", exact: true }).click();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator(".body-panel")).toContainText("61.2");
    await expect(page.locator(".body-panel input")).toHaveCount(0);
    await context.setOffline(false);
    assert.deepEqual(errors, []);
    // Seed the actual old IndexedDB schema, then verify the new app migrates it in place.
    const legacy = await browser.newContext(),
      oldPage = await legacy.newPage();
    await oldPage.goto(new URL("assets/logo.svg", base).href);
    await oldPage.evaluate(
      ({ today }) =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open("meal-journal", 2);
          req.onupgradeneeded = () => {
            req.result.createObjectStore("entries", { keyPath: "id" });
            req.result.createObjectStore("training", { keyPath: "date" });
            req.result.createObjectStore("body", { keyPath: "date" });
          };
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const db = req.result,
              tx = db.transaction(["entries", "body"], "readwrite");
            tx.objectStore("body").put({
              date: today,
              height: 169,
              weight: 63,
              updatedAt: new Date().toISOString(),
            });
            tx.objectStore("entries").put({
              id: "legacy-meal",
              date: today,
              time: "08:00",
              meal: "breakfast",
              note: "升级前的早餐",
              photo: "",
              feeling: "",
              updatedAt: new Date().toISOString(),
            });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => reject(tx.error);
          };
        }),
      { today },
    );
    await oldPage.goto(base);
    await expect(
      oldPage.getByRole("button", {
        name: "编辑早餐：升级前的早餐",
        exact: true,
      }),
    ).toBeVisible();
    await expect(oldPage.locator(".inline-body")).toBeVisible();
    await oldPage.getByRole("link", { name: "我的手帐", exact: true }).click();
    await expect(oldPage.locator(".body-history-row")).toContainText("63");
    await oldPage.getByRole("link", { name: "今日打卡", exact: true }).click();
    await oldPage.evaluate(async () => {
      const store = await import("./store.js");
      const domain = await import("./domain.js");
      const before = await store.readAll();
      if (before.bodyRecords.length !== 1 || before.bodyProfile !== null)
        throw Error("legacy records lost");
      const stamp = new Date().toISOString();
      await store.saveBodyProfile({
        height: 170,
        weight: 65,
        updatedAt: stamp,
      });
      await store.importBackup(
        domain.validateBackup({
          format: "meal-journal",
          version: 3,
          entries: [],
          trainingDays: [],
          bodyRecords: before.bodyRecords,
          bodyProfile: { height: 180, weight: 80, updatedAt: stamp },
        }),
      );
      const after = await store.readAll();
      if (after.bodyProfile.weight !== 65 || after.bodyRecords.length !== 1)
        throw Error("import overwrote profile or lost history");
    });
    await expect(
      oldPage.getByRole("button", {
        name: "编辑早餐：升级前的早餐",
        exact: true,
      }),
    ).toBeVisible();
    await legacy.close();
    console.log(
      "Feature checks passed: editable reference templates, structured-only meals, one-time immutable profile, quota retry, v3 restore, v2 database migration with legacy history, 6 viewports, offline.",
    );
  } finally {
    await context.close();
  }
}
