// tests/artcheck.mjs —— 立绘覆盖体检
// 用法：node tests\artcheck.mjs
// 依赖：node src\build.mjs 已跑过（生成 art/manifest.json）
//
// 立绘分两种来源：
//   family —— 家族主体图在 art/src/<file>.png，由 art/compose.ps1 按 manifest 合成 <id>.jpg
//   own    —— 专属立绘，源文件不进仓库，只在部署目录里
// 所以"源文件在哪"必须按 kind 分开查：family 查 art/src，own 只查部署目录。

import fs from "fs";
import path from "path";
import { pathToFileURL } from "node:url";

const repo = path.resolve("D:/XDDS/豆包/noname-gu-zhenren");
const out = process.env.GU_OUT || "C:/Users/LENOVO/AppData/Local/Programs/noname/resources/app/extension/蛊真人";

const load = async (n) => (await import(pathToFileURL(path.join(repo, "src/data", n + ".mjs")).href)).entries;
const all = [
	...(await load("core")),
	...(await load("mass")),
	...(await load("rank2")),
	...(await load("rank3")),
	...(await load("rank4")),
];

const manifestPath = path.join(repo, "art/manifest.json");
if (!fs.existsSync(manifestPath)) {
	console.log("FAIL 缺少 art/manifest.json，先跑 node src\\build.mjs");
	process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const manifestIds = new Set(manifest.map((m) => m.id));

const srcDir = path.join(repo, "art/src");
const srcFiles = new Set(fs.existsSync(srcDir) ? fs.readdirSync(srcDir) : []);
const outFiles = fs.existsSync(out)
	? new Set(
			fs
				.readdirSync(out)
				.filter((f) => /\.(jpg|jpeg|png)$/i.test(f))
				.map((f) => f.replace(/\.(jpg|jpeg|png)$/i, ""))
		)
	: new Set();

let fail = 0;
const bad = (msg) => {
	fail++;
	console.log("FAIL " + msg);
};
const ok = (msg) => console.log("PASS " + msg);

// 1. 家族主体图必须在 art/src 里（否则 compose 会跳过这只）
const family = all.filter((e) => e.art && e.art.kind === "family");
const srcMissing = [...new Set(family.map((e) => e.art.file))].filter((f) => !srcFiles.has(f));
if (srcMissing.length) bad(`art/src 缺家族主体图：${srcMissing.join("、")}`);
else ok(`art/src 家族主体图齐全（${new Set(family.map((e) => e.art.file)).size} 张，覆盖 ${family.length} 只）`);

// 2. 家族武将必须都在 manifest 里（manifest 由 build 生成，漏了就不会出图）
const noRecipe = family.filter((e) => !manifestIds.has(e.id)).map((e) => e.id);
if (noRecipe.length) bad(`manifest 缺配方（compose 不会出图）：${noRecipe.join("、")}`);
else ok(`manifest 覆盖全部 ${family.length} 只家族武将`);

// 3. 部署目录里必须有这只武将的图（图名 = 武将 id）
const depMissing = all.filter((e) => !outFiles.has(e.id)).map((e) => e.id);
if (depMissing.length) bad(`部署目录缺图 ${depMissing.length} 只：${depMissing.join("、")}`);
else ok(`部署目录图片齐全（${all.length} 只武将按 id 全部命中）`);

// 4. 反查：部署目录里多出来的图（改名或删将后的残留）
const extra = [...outFiles].filter((n) => !all.some((e) => e.id === n));
if (extra.length) console.log(`WARN 部署目录有 ${extra.length} 张不属任何武将的图：${extra.slice(0, 10).join("、")}`);

// 5. own 立绘没有仓库源文件，单独报个数，不算失败（它们的唯一权威就是部署目录）
const own = all.filter((e) => e.art && e.art.kind === "own");
console.log(`INFO 专属立绘 ${own.length} 只（源文件不在仓库，只查部署目录，已在第 3 项覆盖）`);

const noArt = all.filter((e) => !e.art).map((e) => e.id);
if (noArt.length) bad(`这些武将没有 art 字段：${noArt.join("、")}`);

console.log(`\n立绘体检：${fail === 0 ? "通过" : "失败 " + fail + " 项"}`);
process.exit(fail === 0 ? 0 : 1);
