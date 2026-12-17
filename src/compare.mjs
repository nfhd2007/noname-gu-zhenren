// 对比两份单文件 extension.js 是否功能等价（批 0 验收用）
// 用法：node src/compare.mjs 旧.js 新.js
import { readFileSync } from "node:fs";

function loadPack(path) {
	let text = readFileSync(path, "utf8");
	text = text.replace(/^\s*import\s[^;]+;\s*/m, "");
	text = text.replace(/export\s+const\s+type\s*=\s*["']extension["'];?/, "");
	text = text.replace(/export\s+default\s+function\s*\(/, "const __factory = function (");
	text += "\n;return __factory();\n";
	const factory = new Function("lib", "game", "ui", "get", "ai", "_status", text);
	return factory({ config: {} }, { saveConfig() {} }, {}, {}, {}, {});
}

// 方法简写 filter(){} 与 function filter(){} 语义相同，比较前先抹平这个差异
const norm = (fn) =>
	fn
		.toString()
		.replace(/^(async\s+)?function\s+/, "$1")
		.replace(/\s+/g, "");

function deepEqual(a, b, path, diffs) {
	if (typeof a === "function" || typeof b === "function") {
		if (typeof a !== typeof b) return diffs.push(`${path}: 类型不同`);
		if (norm(a) !== norm(b)) diffs.push(`${path}: 函数体不同`);
		return;
	}
	if (Array.isArray(a) || Array.isArray(b)) {
		if (!Array.isArray(a) || !Array.isArray(b)) return diffs.push(`${path}: 数组/非数组`);
		if (a.length !== b.length) return diffs.push(`${path}: 长度 ${a.length} ≠ ${b.length}`);
		a.forEach((x, i) => deepEqual(x, b[i], `${path}[${i}]`, diffs));
		return;
	}
	if (a && typeof a === "object" && b && typeof b === "object") {
		const ka = Object.keys(a).sort();
		const kb = Object.keys(b).sort();
		if (ka.join() !== kb.join()) return diffs.push(`${path}: 键不同 [${ka}] vs [${kb}]`);
		for (const k of ka) deepEqual(a[k], b[k], `${path}.${k}`, diffs);
		return;
	}
	if (a !== b) diffs.push(`${path}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
}

const [, , oldPath, newPath] = process.argv;
const A = loadPack(oldPath);
const B = loadPack(newPath);

const parts = [
	["name", A.name, B.name],
	["package.intro", A.package.intro, B.package.intro],
	["package.author", A.package.author, B.package.author],
	["package.version", A.package.version, B.package.version],
	["package.character.character", A.package.character.character, B.package.character.character],
	["package.skill.skill", A.package.skill.skill, B.package.skill.skill],
	["package.skill.translate", A.package.skill.translate, B.package.skill.translate],
	["files", A.files, B.files],
];

const diffs = [];
for (const [name, a, b] of parts) deepEqual(a, b, name, diffs);

const nChar = Object.keys(B.package.character.character).length;
const nSkill = Object.keys(B.package.skill.skill).length;
if (diffs.length) {
	console.error(`不等价：${diffs.length} 处差异`);
	for (const d of diffs.slice(0, 20)) console.error("  ✗ " + d);
	process.exit(1);
}
console.log(`等价 ✓ ${nChar} 武将 / ${nSkill} 技能 / ${B.files.character.length} 立绘`);
