#!/usr/bin/env node
/**
 * Renders the OpenScience launch video to MP4.
 * Usage: node scripts/launch-video/render.mjs [output-path]
 */

import puppeteer from "puppeteer";
import { spawn } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const HTML_PATH = join(__dirname, "index.html");
const FPS = 30;
const DURATION_S = 30;
const WIDTH = 1920;
const HEIGHT = 1080;
const TOTAL_FRAMES = FPS * DURATION_S;
const OUTPUT = resolve(process.argv[2] || join(__dirname, "../../artifacts/openscience-launch.mp4"));
const FRAMES_DIR = join(__dirname, ".frames");

async function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: "inherit" });
    proc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))));
  });
}

async function main() {
  console.log(`Rendering ${TOTAL_FRAMES} frames at ${FPS}fps (${DURATION_S}s)...`);
  await rm(FRAMES_DIR, { recursive: true, force: true });
  await mkdir(FRAMES_DIR, { recursive: true });
  await mkdir(dirname(OUTPUT), { recursive: true });

  const browser = await puppeteer.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      `--window-size=${WIDTH},${HEIGHT}`,
      "--font-render-hinting=none",
    ],
    defaultViewport: { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 },
  });

  const page = await browser.newPage();
  await page.goto(`file://${HTML_PATH}`, { waitUntil: "networkidle0" });

  for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
    const t = (frame / FPS) * 1000;
    await page.evaluate((ms) => {
      // eslint-disable-next-line no-undef
      updateScene(ms);
    }, t);
    const path = join(FRAMES_DIR, `frame_${String(frame).padStart(5, "0")}.png`);
    await page.screenshot({ path, type: "png" });
    if (frame % 60 === 0) console.log(`  frame ${frame}/${TOTAL_FRAMES}`);
  }

  await browser.close();
  console.log("Encoding MP4...");

  await run("ffmpeg", [
    "-y",
    "-framerate", String(FPS),
    "-i", join(FRAMES_DIR, "frame_%05d.png"),
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-crf", "18",
    "-preset", "slow",
    "-movflags", "+faststart",
    OUTPUT,
  ]);

  await rm(FRAMES_DIR, { recursive: true, force: true });
  console.log(`Done: ${OUTPUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
