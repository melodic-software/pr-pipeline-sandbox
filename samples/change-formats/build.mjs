import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { inflateRawSync } from "node:zlib";

import { drawChange } from "./drawing.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");

const FOLDER = import.meta.dirname;
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const SIZE = { width: 640, height: 400 };
const FPS = 25;
const FRAMES = 115;
const SECONDS = FRAMES / FPS;
const MAX_FILE_BYTES = 2_000_000;
const MAX_FOLDER_BYTES = 8_000_000;
const PAGE_ADDRESS = "https://page.example/";

const YUV420P =
  "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709";
const RECORDINGS = {
  "recording.mp4": [
    ...["-vf", YUV420P, "-c:v", "libx264", "-preset", "veryslow", "-crf", "18"],
    ...["-movflags", "+faststart"],
  ],
  "recording.webm": [
    ...["-vf", YUV420P, "-c:v", "libvpx-vp9", "-crf", "24", "-b:v", "0"],
    ...["-deadline", "good", "-cpu-used", "0"],
  ],
  "recording.webp": ["-c:v", "libwebp_anim", "-quality", "80", "-loop", "0"],
  "recording.gif": [
    "-filter_complex",
    "split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
    ...["-loop", "0"],
  ],
};
const DRAWINGS = { "drawn-css.svg": "css", "drawn-smil.svg": "smil" };
const FILES = [
  { name: "before.png", format: "PNG, before" },
  { name: "after.png", format: "PNG, after" },
  { name: "before.webp", format: "Lossless WebP, before" },
  { name: "after.webp", format: "Lossless WebP, after" },
  { name: "recording.mp4", format: "MP4 (H.264)" },
  { name: "recording.webm", format: "WebM (VP9)" },
  { name: "recording.webp", format: "Animated WebP" },
  { name: "recording.gif", format: "GIF" },
  { name: "drawn-css.svg", format: "SVG with CSS animation" },
  { name: "drawn-smil.svg", format: "SVG with SMIL" },
  { name: "trace.zip", format: "Playwright trace" },
];

const inFolder = (name) => path.join(FOLDER, name);

function ffmpeg(...args) {
  return execFileSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", ...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
}

async function withPage(browser, state, use) {
  const context = await browser.newContext({ viewport: SIZE });
  await context.route(`${PAGE_ADDRESS}**`, (route) =>
    route.fulfill({ contentType: "text/html", body: readFileSync(inFolder("page.html")) }),
  );
  const page = await context.newPage();
  const open = () => page.goto(`${PAGE_ADDRESS}?state=${state}`);
  await use({ page, context, open });
  await context.close();
}

const clickDelete = (page) => page.getByRole("button", { name: "Delete Cheese" }).click();

async function confirmDelete(page) {
  await page.getByRole("button", { name: "Yes" }).click();
  await page.getByText("Cheese").waitFor({ state: "detached" });
}

async function captureStill(browser, state) {
  await withPage(browser, state, async ({ page, open }) => {
    await open();
    await clickDelete(page);
    await page.mouse.move(0, 0);
    await page.screenshot({ path: inFolder(`${state}.png`) });
  });
  ffmpeg(
    ...["-i", inFolder(`${state}.png`), "-pix_fmt", "bgra", "-c:v", "libwebp"],
    ...["-lossless", "1", "-compression_level", "6", inFolder(`${state}.webp`)],
  );
}

async function recordFrames(browser) {
  const frames = [];
  await withPage(browser, "after", async ({ page, open }) => {
    await open();
    await page.screencast.start({
      size: SIZE,
      quality: 100,
      onFrame: ({ data, timestamp }) => {
        frames.push({ data, timestamp });
      },
    });
    await page.screencast.showActions({ style: { title: "display: none" } });
    await page.waitForTimeout(600);
    await clickDelete(page);
    await page.waitForTimeout(1000);
    await confirmDelete(page);
    await page.waitForTimeout(SECONDS * 1000);
    await page.screencast.stop();
  });
  return frames;
}

function encodeRecording(frames, work) {
  const start = frames[0].timestamp;
  const list = frames.flatMap(({ data, timestamp }, index) => {
    const file = path.join(work, `${index}.jpg`);
    writeFileSync(file, data);
    const next = frames[index + 1]?.timestamp ?? start + SECONDS * 1000;
    return [`file '${file}'`, `duration ${Math.max(next - timestamp, 1) / 1000}`];
  });
  const listFile = path.join(work, "frames.txt");
  const master = path.join(work, "master.mkv");
  writeFileSync(listFile, `ffconcat version 1.0\n${list.join("\n")}\n`);
  ffmpeg(
    ...["-f", "concat", "-safe", "0", "-i", listFile],
    ...["-vf", `fps=${FPS},tpad=stop=-1:stop_mode=clone,format=bgr0`],
    ...["-frames:v", String(FRAMES), "-c:v", "ffv1", master],
  );
  for (const [name, options] of Object.entries(RECORDINGS)) {
    ffmpeg("-i", master, ...options, inFolder(name));
  }
}

async function withoutStacks(use) {
  const { prepareStackTrace } = Error;
  Error.prepareStackTrace = String;
  try {
    await use();
  } finally {
    Error.prepareStackTrace = prepareStackTrace;
  }
}

async function recordTrace(browser) {
  await withPage(browser, "after", async ({ page, context, open }) => {
    await context.tracing.start({ screenshots: true, snapshots: true });
    await open();
    await clickDelete(page);
    await confirmDelete(page);
    await context.tracing.stop({ path: inFolder("trace.zip") });
  });
}

function decode(name) {
  const report = ffmpeg("-i", inFolder(name), "-pix_fmt", "rgb24", "-f", "framehash", "-");
  const [, width, height] = /^#dimensions 0: (\d+)x(\d+)$/mu.exec(report);
  const [, numerator, denominator] = /^#tb 0: (\d+)\/(\d+)$/mu.exec(report);
  const frames = report
    .split("\n")
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split(",").map((field) => field.trim()));
  const tick = Number(numerator) / Number(denominator);
  const durations = frames.map(([, , , duration]) => Number(duration) * tick);
  return {
    width: Number(width),
    height: Number(height),
    frames: frames.length,
    seconds: durations.reduce((sum, duration) => sum + duration, 0),
    fps: 1 / Math.min(...durations),
    hashes: frames.map((fields) => fields.at(-1)),
  };
}

async function measureDrawing(browser, name) {
  const page = await browser.newPage();
  const source = `data:image/svg+xml;base64,${readFileSync(inFolder(name)).toString("base64")}`;
  const size = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return { width: image.naturalWidth, height: image.naturalHeight };
  }, source);
  await page.close();
  return size;
}

async function measure(browser, { name, format }) {
  const bytes = statSync(inFolder(name)).size;
  if (name in DRAWINGS) {
    return { name, format, bytes, origin: "Drawn", ...(await measureDrawing(browser, name)) };
  }
  if (name === "trace.zip") return { name, format, bytes, origin: "Captured" };
  return { name, format, bytes, origin: "Captured", ...decode(name) };
}

// ZIP layout: https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT sections 4.3.7 and 4.3.12
function* readZip(file) {
  const zip = readFileSync(file);
  const signature = Buffer.from("PK\x01\x02");
  for (let at = zip.indexOf(signature); at !== -1; at = zip.indexOf(signature, at + 46)) {
    const local = zip.readUInt32LE(at + 42);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const packed = zip.subarray(start, start + zip.readUInt32LE(at + 20));
    yield {
      entry: zip.toString("utf8", at + 46, at + 46 + zip.readUInt16LE(at + 28)),
      content: zip.readUInt16LE(at + 10) === 0 ? packed : inflateRawSync(packed),
    };
  }
}

function checkTrace() {
  const entries = [...readZip(inFolder("trace.zip"))];
  assert.ok(entries.some(({ entry }) => entry === "trace.trace"));
  for (const { entry, content } of entries) {
    for (const folder of [FOLDER, homedir()]) {
      assert.ok(!content.includes(folder), `${entry} in trace.zip names a folder of this machine`);
    }
  }
}

function check(measured) {
  const byName = Object.fromEntries(measured.map((file) => [file.name, file]));
  for (const { name, bytes, width, height } of measured) {
    assert.ok(bytes > 0 && bytes < MAX_FILE_BYTES, `${name} has ${bytes} bytes`);
    if (name !== "trace.zip") assert.deepEqual({ width, height }, SIZE, name);
  }
  const total = measured.reduce((sum, { bytes }) => sum + bytes, 0);
  checkTrace();
  assert.ok(total < MAX_FOLDER_BYTES, `the files have ${total} bytes`);
  assert.notDeepEqual(byName["before.png"].hashes, byName["after.png"].hashes);
  for (const state of ["before", "after"]) {
    assert.deepEqual(byName[`${state}.webp`].hashes, byName[`${state}.png`].hashes, state);
  }
  for (const name of Object.keys(RECORDINGS)) {
    assert.equal(byName[name].seconds.toFixed(2), SECONDS.toFixed(2), `${name} seconds`);
    assert.equal(byName[name].fps.toFixed(2), FPS.toFixed(2), `${name} frames per second`);
  }
}

function frameRate({ name, frames, fps }) {
  if (name in DRAWINGS) return "Set by the viewer";
  if (frames === undefined) return "Not a video";
  return frames === 1 ? "Still" : String(Number(fps.toFixed(2)));
}

function writeTable(measured) {
  const rows = measured.map((file) => {
    const size = file.width ? `${file.width} x ${file.height}` : "None";
    return `| [${file.format}](${file.name}) | ${file.bytes} | ${size} | ${frameRate(file)} | ${file.frames ?? "None"} | ${file.origin} |`;
  });
  const table = [
    "| Format | Bytes | Width x height | Frames per second | Frames stored | Captured or drawn |",
    "| --- | ---: | --- | --- | --- | --- |",
    ...rows,
  ].join("\n");
  const readme = readFileSync(inFolder("README.md"), "utf8");
  const region = /(<!-- sizes:start -->\n).*?(<!-- sizes:end -->)/su;
  assert.match(readme, region);
  writeFileSync(
    inFolder("README.md"),
    readme.replace(region, (_, start, end) => `${start}\n${table}\n\n${end}`),
  );
  process.stdout.write(`${table}\n`);
}

const work = mkdtempSync(path.join(tmpdir(), "change-formats-"));
const browser = await chromium.launch();
try {
  await captureStill(browser, "before");
  await captureStill(browser, "after");
  encodeRecording(await recordFrames(browser), work);
  for (const [name, technique] of Object.entries(DRAWINGS)) {
    writeFileSync(inFolder(name), drawChange(technique));
  }
  await withoutStacks(() => recordTrace(browser));
  const measured = [];
  for (const file of FILES) measured.push(await measure(browser, file));
  writeTable(measured);
  check(measured);
} finally {
  await browser.close();
  rmSync(work, { recursive: true, force: true });
}
