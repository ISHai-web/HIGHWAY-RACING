import { chromium } from "playwright";
import { PNG } from "pngjs";

const browser = await chromium.launch({
  headless: true,
  args: ["--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader"]
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", error => errors.push(error.message));
try {
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForSelector("#play-button", { state: "visible" });
  await page.waitForTimeout(1200);
  await page.locator("[data-panel=garage]").click();
  await page.waitForSelector("#garage-screen:not(.hidden)", { timeout: 10000 });
  const firstCar = await page.locator("#garage-car-name").textContent();
  if (!firstCar.includes("TOYOTA SUPRA")) throw new Error("Garage did not open on the starter car");
  await page.locator("#garage-next").click();
  const secondCar = await page.locator("#garage-car-name").textContent();
  if (!secondCar.includes("BMW M4")) throw new Error("Garage vehicle browsing did not work");
  await page.locator("#garage-action").click();
  if (!(await page.locator("#garage-car-owned").textContent()).includes("CURRENT CAR")) throw new Error("Garage purchase/selection did not work");
  await page.locator("#garage-close").click();
  await page.locator("#play-button").click();
  await page.waitForSelector("#drive-hud:not(.hidden)", { timeout: 10000 });
  const canvas = page.locator("#world");
  const before = PNG.sync.read(await canvas.screenshot());
  const pedal = await page.locator("#accelerator").boundingBox();
  if (!pedal) throw new Error("Accelerator control is not visible");
  await page.mouse.move(pedal.x + pedal.width / 2, pedal.y + pedal.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1800);
  await page.mouse.up();
  const speed = Number(await page.locator("#speed-value").textContent());
  if (speed < 20) throw new Error(`Car did not accelerate; speed was ${speed} km/h`);
  const after = PNG.sync.read(await canvas.screenshot());
  let changed = 0, visible = 0;
  const pixels = before.width * before.height;
  for (let i = 0; i < pixels; i++) {
    const k = i * 4;
    const delta = Math.abs(before.data[k] - after.data[k]) +
      Math.abs(before.data[k + 1] - after.data[k + 1]) +
      Math.abs(before.data[k + 2] - after.data[k + 2]);
    if (delta > 35) changed++;
    if (after.data[k] + after.data[k + 1] + after.data[k + 2] > 45) visible++;
  }
  if (visible < pixels * 0.08) throw new Error("3D canvas appears mostly black");
  if (changed < pixels * 0.003) throw new Error("3D scene did not visibly move after acceleration");
  await page.locator("#pause-button").click();\n  await page.waitForSelector("#pause-layer:not(.hidden)");\n  await page.locator("#resume-button").click();\n  if (errors.length) throw new Error("Browser JavaScript errors: " + errors.join(" | "));
  console.log(JSON.stringify({ result: "PASS", speedKmh: speed, changedPixels: changed, visiblePixels: visible }));
} finally {
  await browser.close();
}
