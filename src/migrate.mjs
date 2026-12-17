// 一次性迁移脚本：把现有单文件 extension.js 抽成数据模块 src/data/core.mjs。
// 只在批 0 用一次；之后以 src/data/core.mjs 为唯一事实来源。
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { serialize } from "./serialize.mjs";

const SRC = process.argv[2];
if (!SRC) throw new Error("用法：node src/migrate.mjs <extension.js 路径>");

let text = readFileSync(SRC, "utf8");
text = text.replace(/^\s*import\s[^;]+;\s*/m, "");
text = text.replace(/export\s+const\s+type\s*=\s*["']extension["'];?/, "");
text = text.replace(/export\s+default\s+function\s*\(/, "const __factory = function (");
text += "\n;return __factory();\n";

const factory = new Function("lib", "game", "ui", "get", "ai", "_status", text);
const pack = factory({}, {}, {}, {}, {}, {});
if (!pack || !pack.package) throw new Error("抽取失败：拿不到 package");

const chars = pack.package.character.character;
const skills = pack.package.skill.skill;
const translate = pack.package.skill.translate;

const entries = Object.entries(chars).map(([id, c]) => {
	const rank = c.hp;
	const skillNames = c.skills || [];
	if (skillNames.length !== rank) throw new Error(`${id}: 技能数与转数不符`);
	const skillList = skillNames.map((n) => {
		const def = skills[n];
		if (!def) throw new Error(`${id}: 技能 ${n} 没有实现`);
		return {
			name: n,
			kind: "custom",
			info: translate[`${n}_info`] || "",
			code: def,
		};
	});
	return {
		id,
		rank,
		family: "月",
		tier: "core",
		desc: (c.trashBin && c.trashBin[0] ? String(c.trashBin[0]).replace(/^des:/, "") : ""),
		art: { kind: "own", file: `${id}.jpg` },
		skills: skillList,
	};
});

const header = `// 核心层：手写技能。由 src/migrate.mjs 从 v2.0 单文件抽取，之后手工维护。
// 每条：{ id, rank, family, tier, desc, art, skills:[{name, kind:"custom", info, code}] }
// 约定：code 里的函数必须自包含，不得引用本文件里的其它变量。

`;

const body = `export const entries = ${serialize(entries, 0)};\n\nexport const meta = ${serialize(
	{
		name: pack.name,
		intro: pack.package.intro,
		author: pack.package.author,
		version: pack.package.version,
		diskURL: pack.package.diskURL,
		forumURL: pack.package.forumURL,
	},
	0,
)};\n`;

mkdirSync(new URL("./data/", import.meta.url), { recursive: true });
writeFileSync(new URL("./data/core.mjs", import.meta.url), header + body, "utf8");
console.log(`已抽出 ${entries.length} 只武将、${Object.keys(skills).length} 个技能`);
