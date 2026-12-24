// 把含函数的对象序列化成可嵌入单文件的源码文本。
// 约定：技能里的函数必须自包含，不要引用模块级变量（否则 toString 后取不到）。

// 只把"方法简写 form(args){}"改写成 function form(args){}。
// 必须排除 function 关键字本身：匿名函数表达式 toString 出来是 "function (a,b){}"，
// 以前这条正则会把 function 当成方法名，生成 "function function(a,b)"，整个扩展解析失败。
const IDENT_RE = /^(async\s+)?(?!function\b)([A-Za-z_$][\w$]*)\s*\(/;

function fnToString(fn) {
	let s = fn.toString();
	if (IDENT_RE.test(s)) {
		// 方法简写 form(args){} → function form(args){}
		s = s.replace(IDENT_RE, (m, a, n) => `${a || ""}function ${n}(`);
	}
	return s;
}

/**
 * @param {*} v 值
 * @param {number} level 缩进层级
 * @returns {string} 源码文本
 */
export function serialize(v, level = 0) {
	const pad = "\t".repeat(level);
	const padIn = "\t".repeat(level + 1);
	if (v === undefined) return "undefined";
	if (typeof v === "function") return fnToString(v);
	if (typeof v === "string") return JSON.stringify(v);
	if (typeof v === "number" || typeof v === "boolean" || v === null) return JSON.stringify(v);
	if (Array.isArray(v)) {
		if (!v.length) return "[]";
		const items = v.map((x) => serialize(x, level + 1));
		const flat = items.every((x) => !x.includes("\n"));
		if (flat && items.join(", ").length < 80) return `[${items.join(", ")}]`;
		return `[\n${items.map((x) => padIn + x).join(",\n")},\n${pad}]`;
	}
	if (typeof v === "object" && v !== null && v.__raw__ === true) return v.text;
	if (typeof v === "object") {
		const keys = Object.keys(v).filter((k) => v[k] !== undefined);
		if (!keys.length) return "{}";
		const parts = keys.map((k) => {
			const val = serialize(v[k], level + 1);
			const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
			return `${padIn}${key}: ${val}`;
		});
		return `{\n${parts.join(",\n")},\n${pad}}`;
	}
	throw new Error(`无法序列化：${typeof v}`);
}
