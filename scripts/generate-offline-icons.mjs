#!/usr/bin/env node
/**
 * 扫描 src 中使用的 Iconify 图标名，按需从 Iconify API 拉取子集并生成离线图标数据。
 *
 * 目的：避免浏览器在运行时向 api.iconify.design / api.simplesvg.com / api.unisvg.com
 * 请求整份图标集（单页可能触发数十个慢请求甚至网络失败）。
 *
 * 用法：node scripts/generate-offline-icons.mjs
 * 若后台站点配置新增了动态图标（不在源码字面量中），补充到 RUNTIME_ICONS 后重跑。
 */
import { readFile, writeFile, readdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const srcDir = join(root, "src");
const outputFile = join(srcDir, "lib", "iconify-offline-data.json");

const ICON_PREFIXES = new Set([
  "ri",
  "fa6-solid",
  "fa6-brands",
  "fa",
  "mdi",
  "solar",
  "tabler",
  "jam",
  "iconamoon",
  "basil",
  "ic",
  "material-symbols",
  "mingcute",
  "simple-icons",
]);

// 站点配置中动态指定的图标（不会作为源码字面量出现）
const RUNTIME_ICONS = [
  "ic:round-email",
  "material-symbols:copyright",
  "mdi:github",
  "mdi:rss",
  "mingcute:bilibili-fill",
  "simple-icons:xiaohongshu",
  "ri:external-link-line",
  "ri:mic-fill",
];

async function collectTsFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__") continue;
      files.push(...(await collectTsFiles(full)));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

const iconPattern = /["'`]([a-z][a-z0-9-]{1,24}):([a-z0-9][a-z0-9-]{0,40})["'`]/g;
const iconMap = new Map();

function addIcon(prefix, name) {
  if (!ICON_PREFIXES.has(prefix)) return;
  if (!iconMap.has(prefix)) iconMap.set(prefix, new Set());
  iconMap.get(prefix).add(name);
}

for (const file of await collectTsFiles(srcDir)) {
  const content = await readFile(file, "utf-8");
  for (const match of content.matchAll(iconPattern)) {
    addIcon(match[1], match[2]);
  }
}
for (const icon of RUNTIME_ICONS) {
  const [prefix, name] = icon.split(":");
  addIcon(prefix, name);
}

const collections = [];
for (const [prefix, names] of [...iconMap.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const list = [...names].sort();
  const url = `https://api.iconify.design/${prefix}.json?icons=${encodeURIComponent(list.join(","))}`;
  const response = await fetch(url, { headers: { "User-Agent": "anheyu-offline-icons-generator" } });
  if (!response.ok) {
    console.warn(`[skip] ${prefix}: HTTP ${response.status}`);
    continue;
  }
  const data = await response.json();
  const returned = Object.keys(data.icons || {});
  const missing = list.filter(name => !returned.includes(name));
  if (missing.length > 0) {
    console.warn(`[warn] ${prefix}: 未返回 ${missing.join(", ")}`);
  }
  const collection = { prefix: data.prefix || prefix };
  if (data.width) collection.width = data.width;
  if (data.height) collection.height = data.height;
  if (data.left) collection.left = data.left;
  if (data.top) collection.top = data.top;
  if (data.aliases && Object.keys(data.aliases).length > 0) collection.aliases = data.aliases;
  collection.icons = data.icons || {};
  collections.push(collection);
  console.log(`${prefix}: ${returned.length}/${list.length} icons`);
}

await writeFile(outputFile, `${JSON.stringify(collections)}\n`, "utf-8");
console.log(`已写入 ${outputFile}（${collections.length} 个图标集，${[...iconMap.values()].reduce((sum, set) => sum + set.size, 0)} 个图标）`);
