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
    await expect(page.locator(".reference-preview")).toHaveCount(3);
    await expect(page.locator(".body-panel")).toContainText("未记录");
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
        .getByRole("button", { name: "记录" + meal, exact: true })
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
    await expect(page.locator(".journal-card").first()).toContainText(
      "三色燕麦50克",
    );
    await expect(page.locator(".journal-card").last()).toContainText(
      "蟹柳75克",
    );
    await page.reload();
    await expect(page.locator(".journal-card").first()).toContainText(
      "三色燕麦50克",
    );
    await page
      .getByRole("button", { name: "记录身高体重", exact: true })
      .click();
    await page.getByRole("button", { name: "保存记录", exact: true }).click();
    await expect(page.locator("#form-error")).toContainText("至少填写");
    await page.locator("#body-height").fill("168.5");
    await page.locator("#body-weight").fill("61.2");
    await page.getByRole("button", { name: "保存记录", exact: true }).click();
    await expect(page.locator(".body-panel")).toContainText("168.5");
    await expect(page.locator(".body-panel")).toContainText("61.2");
    await page
      .getByRole("button", { name: "编辑身高体重", exact: true })
      .click();
    await page.locator("#body-weight").fill("-1");
    await page.getByRole("button", { name: "保存记录", exact: true }).click();
    await expect(page.locator("#body-weight")).toBeFocused();
    await page.locator("#body-weight").fill("61");
    await page.evaluate(() => {
      window.bodyOriginalPut = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === "body")
          throw new DOMException("测试存储空间不足", "QuotaExceededError");
        return window.bodyOriginalPut.apply(this, args);
      };
    });
    await page.getByRole("button", { name: "保存记录", exact: true }).click();
    await expect(page.locator("#form-error")).toContainText("未能保存");
    await expect(page.locator("#body-weight")).toHaveValue("61");
    await page.evaluate(() => {
      IDBObjectStore.prototype.put = window.bodyOriginalPut;
    });
    await page.getByRole("button", { name: "保存记录", exact: true }).click();
    await page
      .getByRole("button", { name: "编辑身高体重", exact: true })
      .click();
    const other = await context.newPage();
    await other.goto(base);
    await other
      .getByRole("button", { name: "编辑身高体重", exact: true })
      .click();
    await other.locator("#body-weight").fill("60.9");
    await other.getByRole("button", { name: "保存记录", exact: true }).click();
    await expect(other.locator("#editor")).not.toBeVisible();
    await page.locator("#body-weight").fill("60.8");
    await page.getByRole("button", { name: "保存记录", exact: true }).click();
    await expect(page.locator("#form-error")).toContainText("其他标签页");
    await expect(page.locator("#body-weight")).toHaveValue("60.8");
    await page.getByRole("button", { name: "关闭记录窗口" }).click();
    await page.getByRole("button", { name: "放弃修改", exact: true }).click();
    await other.close();
    const yesterday = await page.evaluate(() => {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    });
    if (!(await page.locator(`[data-date="${yesterday}"]`).count()))
      await page.getByRole("button", { name: "上一周", exact: true }).click();
    await page.locator(`[data-date="${yesterday}"]`).click();
    await expect(page.locator(".body-panel")).toContainText("未记录");
    await page
      .getByRole("button", { name: "记录身高体重", exact: true })
      .click();
    await expect(page.locator("#body-height")).toHaveValue("");
    await page.locator("#body-height").fill("168");
    await page.locator("#body-weight").fill("62");
    await page.getByRole("button", { name: "保存记录", exact: true }).click();
    await page.getByRole("button", { name: "回到今天", exact: true }).click();
    await expect(page.locator(".body-panel")).toContainText("60.9");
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
      await page
        .getByRole("button", { name: "编辑身高体重", exact: true })
        .click();
      await page.locator("#body-weight").focus();
      await page
        .getByRole("button", { name: "保存记录", exact: true })
        .scrollIntoViewIfNeeded();
      await expect(
        page.getByRole("button", { name: "保存记录", exact: true }),
      ).toBeInViewport();
      await page.keyboard.press("Escape");
      await expect(page.locator("#editor")).not.toBeVisible();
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
    await expect(page.locator(".body-history-row")).toHaveCount(2);
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "导出备份", exact: true }).click();
    const download = await pending;
    await download.saveAs("work/structured.backup.json");
    const backup = JSON.parse(
      await readFile("work/structured.backup.json", "utf8"),
    );
    assert.equal(backup.version, 2);
    assert.equal(backup.entries.length, 3);
    assert.equal(backup.bodyRecords.length, 2);
    assert.equal(
      backup.entries.find((e) => e.meal === "breakfast").nutrients.carbs,
      "三色燕麦50克",
    );
    const restore = await browser.newContext(),
      restored = await restore.newPage();
    await restored.goto(base);
    await restored.getByRole("link", { name: "我的手帐", exact: true }).click();
    await restored
      .locator("#backup-file")
      .setInputFiles({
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
    await expect(restored.locator(".body-history-row")).toHaveCount(2);
    await restored.getByRole("link", { name: "今日打卡", exact: true }).click();
    await expect(restored.locator(".body-panel")).toContainText("60.9");
    await expect(restored.locator(".journal-card").first()).toContainText(
      "三色燕麦50克",
    );
    await restored.getByRole("link", { name: "日历回看", exact: true }).click();
    await expect(restored.locator(".nutrient-list")).toHaveCount(3);
    await expect(restored.locator(".body-panel")).toContainText("60.9");
    await restored
      .getByRole("button", { name: "编辑身高体重", exact: true })
      .click();
    await restored
      .getByRole("button", { name: "删除这次身高体重", exact: true })
      .click();
    await restored.getByRole("button", { name: "删除", exact: true }).click();
    await expect(restored.locator(".body-panel")).toContainText("未记录");
    await expect(restored.locator(".detail-entry")).toHaveCount(3);
    await restore.close();
    await page.getByRole("link", { name: "今日打卡", exact: true }).click();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await page
      .getByRole("button", { name: "编辑身高体重", exact: true })
      .click();
    await page.locator("#body-weight").fill("60.7");
    await page.getByRole("button", { name: "保存记录", exact: true }).click();
    await expect(page.locator(".body-panel")).toContainText("60.7");
    await context.setOffline(false);
    assert.deepEqual(errors, []);
    // Seed the actual old IndexedDB schema, then verify the new app migrates it in place.
    const legacy = await browser.newContext(),
      oldPage = await legacy.newPage();
    await oldPage.goto(new URL("assets/logo.svg", base).href);
    await oldPage.evaluate(
      ({ today }) =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open("meal-journal", 1);
          req.onupgradeneeded = () => {
            req.result.createObjectStore("entries", { keyPath: "id" });
            req.result.createObjectStore("training", { keyPath: "date" });
          };
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const db = req.result,
              tx = db.transaction("entries", "readwrite");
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
    await oldPage
      .getByRole("button", { name: "记录身高体重", exact: true })
      .click();
    await oldPage.locator("#body-weight").fill("65");
    await oldPage
      .getByRole("button", { name: "保存记录", exact: true })
      .click();
    await expect(oldPage.locator(".body-panel")).toContainText("65");
    await expect(
      oldPage.getByRole("button", {
        name: "编辑早餐：升级前的早餐",
        exact: true,
      }),
    ).toBeVisible();
    await legacy.close();
    console.log(
      "Feature checks passed: editable reference templates, structured-only meals, dated measurements, quota retry, conflicts, v2 restore, v1 database migration, 6 viewports, offline.",
    );
  } finally {
    await context.close();
  }
}
