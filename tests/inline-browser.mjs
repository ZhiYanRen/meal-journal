import { expect } from "@playwright/test";
import assert from "node:assert/strict";
export async function verifyInlineEditing(browser, base) {
  const context = await browser.newContext({
      viewport: { width: 820, height: 1180 },
      hasTouch: true,
    }),
    page = await context.newPage();
  page.on("pageerror", (error) =>
    console.error("inline page error", error.message),
  );
  try {
    await page.goto(base);
    await expect(
      page.locator('.body-panel input[data-inline-field="height"]'),
    ).toHaveCount(1);
    assert.ok(
      await page.evaluate(
        () =>
          document.querySelector(".body-panel").getBoundingClientRect().top <
          document.querySelector(".meal-grid").getBoundingClientRect().top,
      ),
    );
    const meal = page.locator(".inline-meal").first();
    for (const label of ["碳水：", "蛋白质：", "膳食纤维：", "脂肪："])
      await expect(
        meal.getByRole("textbox", { name: label, exact: true }),
      ).toBeEditable();
    await meal
      .getByRole("textbox", { name: "碳水：", exact: true })
      .fill("今天吃玉米100克");
    await meal
      .getByRole("textbox", { name: "蛋白质：", exact: true })
      .fill("鸡蛋1个");
    await page.getByRole("link", { name: "日历回看", exact: true }).click();
    await page.getByRole("link", { name: "今日打卡", exact: true }).click();
    await expect(
      page
        .locator(".inline-meal")
        .first()
        .getByRole("textbox", { name: "碳水：", exact: true }),
    ).toHaveValue("今天吃玉米100克");
    await page
      .locator(".inline-meal")
      .first()
      .getByRole("button", { name: "保存早餐", exact: true })
      .click();
    await expect(
      page.locator(".inline-meal").first().locator(".inline-status"),
    ).toContainText("已保存");
    await page.reload();
    await expect(
      page
        .locator(".inline-meal")
        .first()
        .getByRole("textbox", { name: "碳水：", exact: true }),
    ).toHaveValue("今天吃玉米100克");
    await page
      .locator(".inline-meal")
      .first()
      .getByRole("textbox", { name: "碳水：", exact: true })
      .fill("改成杂粮饭80克");
    await page
      .locator(".inline-meal")
      .first()
      .getByRole("button", { name: "保存早餐", exact: true })
      .click();
    await expect(
      page.locator(".inline-meal").first().locator(".inline-status"),
    ).toContainText("已保存");
    const body = page.locator(".inline-body");
    await body.getByLabel("身高（厘米）：", { exact: true }).fill("170");
    await body.getByLabel("体重（公斤）：", { exact: true }).fill("65.5");
    await body
      .getByRole("button", { name: "保存身高体重", exact: true })
      .click();
    await page.getByRole("button", { name: "保存并锁定", exact: true }).click();
    await expect(page.locator(".inline-body")).toHaveCount(0);
    await page.reload();
    await expect(page.locator(".body-panel")).toContainText("65.5");
    await page.getByRole("button", { name: "上一周", exact: true }).click();
    await expect(page.locator(".body-panel")).toContainText("65.5");
    await expect(page.locator(".body-panel input")).toHaveCount(0);
    await page.getByRole("button", { name: "回到今天", exact: true }).click();
    await page.evaluate(async () => {
      const store = await import("./store.js");
      try {
        await store.saveBodyProfile({
          height: 180,
          weight: 80,
          updatedAt: new Date().toISOString(),
        });
        throw Error("overwrite accepted");
      } catch (error) {
        if (!error.message.includes("已经保存")) throw error;
      }
    });
    const other = await context.newPage();
    await other.goto(base);
    await page
      .locator(".inline-meal")
      .first()
      .getByRole("textbox", { name: "脂肪：", exact: true })
      .fill("保留输入的橄榄油5克");
    await other
      .locator(".inline-meal")
      .first()
      .getByRole("textbox", { name: "碳水：", exact: true })
      .fill("另一标签页更新的米饭90克");
    await other
      .locator(".inline-meal")
      .first()
      .getByRole("button", { name: "保存早餐", exact: true })
      .click();
    await expect(
      other.locator(".inline-meal").first().locator(".inline-status"),
    ).toContainText("已保存");
    await expect(
      page
        .locator(".inline-meal")
        .first()
        .getByRole("textbox", { name: "脂肪：", exact: true }),
    ).toHaveValue("保留输入的橄榄油5克");
    await page
      .locator(".inline-meal")
      .first()
      .getByRole("button", { name: "保存早餐", exact: true })
      .click();
    await expect(
      page.locator(".inline-meal").first().locator(".inline-error"),
    ).toContainText("其他标签页");
    await page
      .locator(".inline-meal")
      .first()
      .getByRole("button", { name: "撤销修改", exact: true })
      .click();
    await expect(
      page
        .locator(".inline-meal")
        .first()
        .getByRole("textbox", { name: "碳水：", exact: true }),
    ).toHaveValue("另一标签页更新的米饭90克");
    const lunch = page.locator(".journal-card").nth(1);
    await lunch
      .getByRole("textbox", { name: "碳水：", exact: true })
      .fill("本页未保存的午餐");
    await other
      .locator(".journal-card")
      .nth(1)
      .getByRole("textbox", { name: "碳水：", exact: true })
      .fill("另一标签新增午餐");
    await other
      .locator(".journal-card")
      .nth(1)
      .getByRole("button", { name: "保存午餐", exact: true })
      .click();
    await expect(lunch.locator(".inline-meal")).toHaveCount(2);
    const pending = lunch.locator(".inline-meal").last();
    await expect(
      pending.getByRole("textbox", { name: "碳水：", exact: true }),
    ).toHaveValue("本页未保存的午餐");
    await pending
      .getByRole("button", { name: "撤销修改", exact: true })
      .click();
    await lunch
      .locator(".inline-meal")
      .getByRole("textbox", { name: "脂肪：", exact: true })
      .fill("原记录删除也保留输入");
    await other.evaluate(async () => {
      const store = await import("./store.js");
      const row = (await store.readAll()).entries.find(
        (row) => row.meal === "lunch",
      );
      await store.deleteEntry(row.id, row.updatedAt);
      const channel = new BroadcastChannel("meal-journal");
      channel.postMessage("changed");
      channel.close();
    });
    await expect(lunch).toContainText("原记录已在其他标签页删除");
    await expect(
      lunch.getByRole("textbox", { name: "脂肪：", exact: true }),
    ).toHaveValue("原记录删除也保留输入");
    await lunch.getByRole("button", { name: "保存午餐", exact: true }).click();
    await expect(lunch.locator(".inline-error")).toContainText("其他标签页");
    await lunch.getByRole("button", { name: "撤销修改", exact: true }).click();
    await other.close();
    for (const [width, height] of [
      [1180, 820],
      [820, 1180],
      [390, 844],
      [844, 390],
      [1440, 1000],
      [320, 740],
    ]) {
      await page.setViewportSize({ width, height });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      await page
        .locator(".inline-meal")
        .first()
        .getByRole("textbox", { name: "碳水：", exact: true })
        .fill("每天可以改成不同食物");
      await page
        .locator(".inline-meal")
        .first()
        .getByRole("button", { name: "保存早餐", exact: true })
        .click();
      await expect(
        page.locator(".inline-meal").first().locator(".inline-status"),
      ).toContainText("已保存");
    }
    console.log(
      "Inline editing passed: visible fields, one-time profile before breakfast, daily edits, persistence, draft retention, cross-tab conflicts, 6 viewports.",
    );
  } catch (error) {
    console.error((await page.locator("#content").innerText()).slice(0, 1000));
    throw error;
  } finally {
    await context.close();
  }
}
