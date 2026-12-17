// 构建脚本：src/data/* → extension.js（无名杀单文件扩展）
// 用法：node src/build.mjs [--out 路径] [--check-only]
import { writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { serialize } from "./serialize.mjs";
import { expand } from "./templates.mjs";
import { entries as coreEntries, meta } from "./data/core.mjs";
import { entries as massEntries } from "./data/mass.mjs";
import { entries as rank2Entries } from "./data/rank2.mjs";
import { entries as codexEntries } from "./data/codex.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
const outIdx = args.indexOf("--out");
const OUT = outIdx >= 0 ? args[outIdx + 1] : new URL("../extension.js", import.meta.url);
const CHECK_ONLY = args.includes("--check-only");

const errors = [];
const warn = [];
function assert(cond, msg) {
	if (!cond) errors.push(msg);
}

const all = [...coreEntries, ...massEntries, ...rank2Entries];

// ---------- 校验 ----------
const seenId = new Set();
const skillDefs = new Map(); // 技能名 → 序列化后的定义，用于查重

for (const e of all) {
	assert(e.id && typeof e.id === "string", `缺少 id：${JSON.stringify(e.id)}`);
	assert(!seenId.has(e.id), `武将 id 重复：${e.id}`);
	seenId.add(e.id);

	assert(Number.isInteger(e.rank) && e.rank >= 1 && e.rank <= 10, `${e.id}: rank 必须是 1~10，现为 ${e.rank}`);
	assert(Array.isArray(e.skills), `${e.id}: 缺少 skills`);
	assert(Array.isArray(e.skills) && e.skills.length === e.rank, `${e.id}: 技能数 ${e.skills?.length} ≠ 转数 ${e.rank}`);
	assert(e.desc, `${e.id}: 缺少 desc`);
	assert(e.art && e.art.file, `${e.id}: 缺少 art.file`);
	if (e.art && e.art.kind === "own") {
		const artPath = ROOT + e.art.file;
		if (!existsSync(artPath)) warn.push(`${e.id}: 立绘文件不存在 ${e.art.file}`);
	}

	for (const s of e.skills || []) {
		assert(s.name, `${e.id}: 有技能缺 name`);
		assert(s.info, `${e.id} / ${s.name}: 缺少 info（技能描述）`);
		assert(s.kind === "custom" || s.kind === "template", `${e.id} / ${s.name}: kind 必须是 custom 或 template`);
		if (s.kind === "template") assert(s.template, `${e.id} / ${s.name}: template 模式缺少 template 名`);
		const sig = serialize(expand(s));
		if (skillDefs.has(s.name)) {
			assert(skillDefs.get(s.name) === sig, `技能名冲突：${s.name} 在不同武将里定义不同（同名技能必须完全一致，请改名）`);
		} else {
			skillDefs.set(s.name, sig);
		}
	}
}

if (errors.length) {
	console.error("构建失败，共 " + errors.length + " 个问题：");
	for (const e of errors) console.error("  ✗ " + e);
	process.exit(1);
}

// ---------- 组装 ----------
const character = {};
const skill = {};
const translate = {};
const charTranslate = {};
const arts = [];

for (const e of all) {
	character[e.id] = {
		sex: "none",
		group: "qun",
		hp: e.rank,
		maxHp: e.rank,
		hujia: 0,
		skills: e.skills.map((s) => s.name),
		// 立绘一律以武将名命名（量产层由 art/compose.ps1 按 $id.jpg 输出，核心里为保证一致也用 id）
		img: `extension/蛊真人/${e.id}.jpg`,
		trashBin: [`des:${e.desc}`],
	};
	// 武将名翻译必须放在 character 子包里，扩展编辑器渲染武将列表时读的是 page.pack.translate[name]
	charTranslate[e.id] = e.id;
	for (const s of e.skills) {
		skill[s.name] = expand(s);
		translate[s.name] = s.name;
		translate[`${s.name}_info`] = s.info;
	}
	arts.push(e.art.file);
}

const pack = {
	name: meta.name,
	editable: true,
	connect: false,
	arenaReady() {},
	content() {},
	prepare() {
		// 把本扩展的武将包登记进“已启用武将包”，否则新环境下选将池里看不到这些蛊
		if (!Array.isArray(lib.config.characters)) lib.config.characters = [];
		if (!lib.config.characters.includes("蛊真人")) {
			lib.config.characters.push("蛊真人");
			game.saveConfig("characters", lib.config.characters);
		}
	},
	precontent() {},
	help: {},
	config: {},
	package: {
		character: { character, translate: charTranslate },
		skill: { skill, translate },
		card: { card: {}, translate: {} },
		intro: meta.intro,
		author: meta.author,
		diskURL: meta.diskURL || "",
		forumURL: meta.forumURL || "",
		version: meta.version,
	},
	files: {
		character: arts,
		card: [],
		skill: [],
		audio: [],
	},
};

const head = `import { lib, game, ui, get, ai, _status } from "noname";

// 本文件由 src/build.mjs 生成，请勿手改；要改技能请改 src/data/*.mjs
export const type = "extension";

export default function () {
	return ${serialize(pack, 1)};
}
`;

// ---------- 输出 ----------
const stats = {
	武将: all.length,
	技能: Object.keys(skill).length,
	立绘: arts.length,
	图鉴条目: codexEntries.length,
};
if (CHECK_ONLY) {
	console.log("校验通过", stats);
} else {
	writeFileSync(OUT, head, "utf8");
	console.log("已生成 extension.js", stats);
}

// 立绘合成清单：给 art/compose.ps1 用，避免配色在两处维护
const manifest = all
	.filter((e) => e.art.kind === "family")
	.map((e) => {
		let h = 0;
		for (const ch of e.id) h = (h * 31 + ch.codePointAt(0)) % 100000;
		return { id: e.id, file: e.art.file, palette: e.art.palette || "#8899aa", seed: h };
	});
writeFileSync(ROOT + "art/manifest.json", JSON.stringify(manifest, null, "\t"), "utf8");
if (warn.length) {
	console.log("提醒（不阻断）：");
	for (const w of warn) console.log("  ! " + w);
}
