// 构建脚本：src/data/* → extension.js（无名杀单文件扩展）
// 用法：node src/build.mjs [--out 路径] [--check-only]
import { writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { serialize } from "./serialize.mjs";
import { expand } from "./templates.mjs";
import { entries as coreEntries, meta } from "./data/core.mjs";
import { entries as massEntries } from "./data/mass.mjs";
import { entries as rank2Entries } from "./data/rank2.mjs";
import { entries as rank3Entries } from "./data/rank3.mjs";
import { entries as rank4Entries } from "./data/rank4.mjs";
import { entries as rank5Entries } from "./data/rank5.mjs";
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

const all = [...coreEntries, ...massEntries, ...rank2Entries, ...rank3Entries, ...rank4Entries, ...rank5Entries];

// ---------- 校验 ----------
const seenId = new Set();
const skillDefs = new Map(); // 技能名 → 序列化后的定义，用于查重

for (const e of all) {
	assert(e.id && typeof e.id === "string", `缺少 id：${JSON.stringify(e.id)}`);
	assert(!seenId.has(e.id), `武将 id 重复：${e.id}`);
	seenId.add(e.id);

	assert(Number.isInteger(e.rank) || e.hidden, `${e.id}: rank 必须是 1~10，现为 ${e.rank}`);
	assert(Array.isArray(e.skills), `${e.id}: 缺少 skills`);
	// 召唤物（hidden）不进选将池，也不受「转数=体力=技能数」约束，单独用 hp 声明
	if (e.hidden) {
		assert(Number.isInteger(e.hp) && e.hp >= 1, `${e.id}: 隐藏武将必须声明 hp`);
	} else {
		assert(Number.isInteger(e.rank) && e.rank >= 1 && e.rank <= 10, `${e.id}: rank 必须是 1~10，现为 ${e.rank}`);
		assert(Array.isArray(e.skills) && e.skills.length === e.rank, `${e.id}: 技能数 ${e.skills?.length} ≠ 转数 ${e.rank}`);
	}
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
	// 附加技能：不进武将技能表，只注册进 skill 包（给"临时赋予他人"的技能用）
	for (const s of e.extraSkills || []) {
		assert(s.name, `${e.id}: extraSkill 缺 name`);
		assert(s.name !== e.id, `${e.id}: extraSkill 不能与武将同名`);
		const sig = serialize(expand(s));
		if (skillDefs.has(s.name)) {
			assert(skillDefs.get(s.name) === sig, `技能名冲突：${s.name}（extraSkill）定义不一致`);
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
	if (!e.hidden) {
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
	}

	// 武将名翻译必须放在 character 子包里，扩展编辑器渲染武将列表时读的是 page.pack.translate[name]
	for (const s of e.skills) {
		skill[s.name] = expand(s);
		translate[s.name] = s.name;
		translate[`${s.name}_info`] = s.info;
	}
	for (const s of e.extraSkills || []) {
		if (skill[s.name]) continue;
		skill[s.name] = expand(s);
		translate[s.name] = s.name;
		translate[`${s.name}_info`] = s.info || "";
	}
	arts.push(e.art.file);
}

// ---------- 可见标记（只用于画图标，不进任何武将的技能列表）----------
// 无名杀的标记图标由 addMark → markSkill(标记名) 驱动，而本扩展把层数存在 gu_* 这类
// 独立键上，lib.skill 里没有 gu_* 这个技能名，图标就永远画不出来 —— 实机表现是
// "用草傀蛊看不到自己有几个傀，替死问话时无从判断"。
// 这里注册三个同名伪技能，由模板里的 player.markSkill("傀") 触发绘制，
// 数字走 intro.markcount 去读真正的存储键（player.storage[标记名]）。
//
// ⚠ 伪技能的键不能和任何技能名重名：下面是无条件写进 skill 表的，重名会把真技能整个覆盖。
// 真出过事：标记名原写作"寿元"，而十年寿蛊的技能就叫「寿元」，于是 lib.skill["寿元"] 里
// 只剩下 {mark, marktext, intro}，那只蛊的限定技在游戏里是空的（没有 enable、没有 content）。
// 所以寿元的标记改叫"寿元层"，并在循环里加一道重名拦截。
const markSkills = {
	傀: {
		mark: true,
		marktext: "傀",
		intro: { name: "傀", markcount: (storage, player) => player.countMark("gu_kui") },
	},
	毒: {
		mark: true,
		marktext: "毒",
		intro: { name: "毒", markcount: (storage, player) => player.countMark("gu_poison") },
	},
	寿元层: {
		mark: true,
		marktext: "寿",
		intro: { name: "寿元", markcount: (storage, player) => player.countMark("gu_life") },
	},
};
for (const [markName, markDef] of Object.entries(markSkills)) {
	if (skill[markName]) {
		console.error(`标记伪技能名 ${markName} 与已有技能重名，会把真技能覆盖掉，请改名`);
		process.exit(1);
	}
	skill[markName] = markDef;
	translate[markName] = markName;
	translate[`${markName}_info`] = "";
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
	precontent() {
		// 选将界面按体力（= 转数）筛选。原生只有势力 / 武将包两个维度，没有体力。
		// 挂两处：dialog.getCurrentCapt 叠加条件（原生每次重绘都会经过它，势力页签不会覆盖体力）；
		// 自己的档位按钮则用独立 CSS 类隐藏，绝不碰 nodisplay / style.display——
		// 那两个是原生重绘和分页共用的，手动改会把整页按钮藏空。
		try {
			const raw = ui.create.characterDialog;
			if (!raw || raw.__guWrapped) return;
			const wrapped = function () {
				const dialog = raw.apply(this, arguments);
				try {
					if (!dialog || !dialog.buttons || !dialog.buttons.length) return dialog;

					// 选将搜索：原生 updateFind 把命中项标 nodisplay 后只调 updatePagination()，
					// 而 setTotalPageCount 内部只把页码重置成 1 并重绘页码按钮，不重排卡片数据区，
					// 于是停在第 N 页时搜出来的东西既不显示、也不会自动跳回第 1 页。
					// 这里在原生监听之后再接管一次：自己算命中集、自己按每页数量铺第 1 页，并把命中集同步给分页器。
					try {
						const searcher = dialog.querySelector(".searcher");
						const sInput = searcher && searcher.querySelector("input");
						if (searcher && sInput && !sInput.__guFind) {
							sInput.__guFind = true;
							const sBtn = searcher.querySelector(".tdnodes") || searcher.querySelector(".pointerdiv");
							const guFind = function () {
								const value = (sInput.value || "").trim();
								let reg = null;
								if (value) {
									try {
										reg = new RegExp(value);
									} catch (e) {
										reg = null;
									}
								}
								// 搜索是全局的：先撤销体力筛选，否则 3 血档下搜 2 血蛊会一条不出，
								// 而且体力筛选挂在 content 的 click 委托上，80ms 后会用全量把搜索结果盖掉。
								if (dialog.__guHp) {
									dialog.__guHp = 0;
									const hpBar = dialog.__guHpBar;
									if (hpBar) {
										for (let i = 0; i < hpBar.children.length; i++) hpBar.children[i].classList.remove("thundertext");
									}
								}
								const hits = [];
								for (let i = 0; i < dialog.buttons.length; i++) {
									const btn = dialog.buttons[i];
									const info = lib.character[btn.link];
									if (!info || !info.skills) continue;
									let hit = !value;
									if (!hit) hit = reg.test(get.translation(btn.link) || "") || reg.test(get.translation(btn.link + "_ab") || "");
									if (!hit && value in lib.skill) hit = info.skills.indexOf(value) >= 0;
									if (!hit) {
										for (let j = 0; j < info.skills.length && !hit; j++) {
											if (reg.test(lib.translate[info.skills[j]] || "")) hit = true;
										}
									}
									if (hit) hits.push(btn);
								}
								const rawMax = (dialog.paginationMaxCount && dialog.paginationMaxCount.get("character")) || 10;
								const pmc = dialog.__guPageMax || rawMax;
								for (let i = 0; i < dialog.buttons.length; i++) {
									if (lib.character[dialog.buttons[i].link]) dialog.buttons[i].classList.add("nodisplay");
								}
								hits.slice(0, pmc).forEach(function (btn) {
									btn.classList.remove("nodisplay");
								});
								dialog.__guHits = hits;
								try {
									if (dialog.paginationMap) {
										dialog.paginationMap.forEach(function (pg) {
											if (!pg || !pg.state || !Array.isArray(pg.state.data)) return;
											const relate = pg.state.data.some(function (item) {
												return dialog.buttons.indexOf(item) >= 0;
											});
											if (!relate) return;
											pg.state.data = hits;
											pg.setTotalPageCount(Math.max(1, Math.ceil(hits.length / pmc)));
											pg.gotoPage(1);
										});
									}
								} catch (e) {}
							};
							if (sBtn) sBtn.addEventListener(lib.config.touchscreen ? "touchend" : "click", guFind);
							sInput.addEventListener("keydown", function (e) {
								if (e.key === "Enter") guFind();
							});
						}
					} catch (e) {
						console.error("[蛊真人] 选将搜索挂载失败", e);
					}

					const hasGu = dialog.buttons.some(function (btn) {
						const info = lib.character[btn.link];
						return info && typeof info.img === "string" && info.img.indexOf("extension/蛊真人/") === 0;
					});
					if (!hasGu) return dialog;

					dialog.__guHp = 0;
					const gcc = dialog.getCurrentCapt;
					dialog.getCurrentCapt = function (link, capt, noalph) {
						const res = gcc.call(this, link, capt, noalph);
						if (res == null || !dialog.__guHp) return res;
						const info = lib.character[link];
						if (!info) return null;
						return info.hp === dialog.__guHp ? res : null;
					};

					// 可见性判定照搬原生重绘的三层：字母页签 currentcapt、收藏/最近 currentcapt2、势力 currentgroup
					// （注意 btn.capt 是拼音首字母，势力在 btn.group 上，两者别搞混），最后叠加体力。
					dialog.__guVisible = function (btn) {
						if (dialog.currentcapt && btn.capt != dialog.getCurrentCapt(btn.link, btn.capt)) return false;
						if (dialog.currentcapt2 && btn.capt != dialog.getCurrentCapt(btn.link, btn.capt, true)) return false;
						if (dialog.currentgroup) {
							if (dialog.currentgroup == "double") {
								if (!btn._changeGroup) return false;
							} else if (dialog.currentgroup == "ye") {
								if (btn.group != "ye") return false;
							} else if (btn._changeGroup || btn.group != dialog.currentgroup) return false;
						}
						if (dialog.__guHp) {
							const info = lib.character[btn.link];
							if (!info || info.hp !== dialog.__guHp) return false;
						}
						// 搜索与体力筛选叠加：命中集之外的直接藏掉
						if (dialog.__guHits && dialog.__guHits.indexOf(btn) < 0) return false;
						return true;
					};

					// 分页本身也是用 nodisplay 切页的（onPageChange 里逐页加 nodisplay），
					// 所以筛完必须把可见集合和页大小一起交给分页器，否则只能看到第一页里命中的那几个。
					const refresh = function () {
						const vis = [];
						for (let i = 0; i < dialog.buttons.length; i++) {
							if (dialog.__guVisible(dialog.buttons[i])) vis.push(dialog.buttons[i]);
						}
						if (dialog.__guPageMax == null) {
							dialog.__guPageMax = (dialog.paginationMaxCount && dialog.paginationMaxCount.get("character")) || 0;
						}
						// 筛选中：命中项铺成一页全给看；取消筛选：回到原来的每页数量
						const limit = dialog.__guHp ? Math.max(vis.length, 1) : dialog.__guPageMax || Math.max(vis.length, 1);
						for (let i = 0; i < dialog.buttons.length; i++) {
							dialog.buttons[i].classList.add("nodisplay");
						}
						vis.forEach(function (btn, i) {
							btn.classList.toggle("nodisplay", i >= limit);
						});
						try {
							if (dialog.paginationMaxCount) dialog.paginationMaxCount.set("character", limit);
							const box = dialog.content.querySelector(".buttons");
							const p = dialog.paginationMap && box && dialog.paginationMap.get(box);
							if (p) {
								p.state.data = vis;
								p.setTotalPageCount(Math.max(1, Math.ceil(vis.length / limit)));
							}
						} catch (e) {}
					};

					const hps = [];
					for (let i = 0; i < dialog.buttons.length; i++) {
						const info = lib.character[dialog.buttons[i].link];
						if (info && typeof info.hp === "number" && hps.indexOf(info.hp) < 0) hps.push(info.hp);
					}
					hps.sort(function (a, b) {
						return a - b;
					});
					const bar = ui.create.div(".gu-hp-filter");

					dialog.__guHpBar = bar;
					bar.style.cssText = "margin-top:6px;text-align:center;";
					bar.setAttribute("title", "按体力（转数）筛选");
					hps.forEach(function (hp) {
						const span = ui.create.div(".tdnode.pointerdiv.shadowed.reduce_radius.reduce_margin", String(hp), bar);
						span.style.margin = "3px";
						span.hp = hp;
						span.setAttribute("title", hp + " 血（" + hp + " 转）");
						span.addEventListener(lib.config.touchscreen ? "touchend" : "click", function () {
							dialog.__guHp = dialog.__guHp === hp ? 0 : hp;
							for (let i = 0; i < bar.children.length; i++) {
								const s = bar.children[i];
								s.classList.toggle("thundertext", !!dialog.__guHp && s.hp === dialog.__guHp);
							}
							// 与搜索互斥：点体力档等于重新筛，关键词一并清掉，否则两者取交集只剩空
							dialog.__guHits = null;
							const sBox = dialog.querySelector(".searcher input");
							if (sBox) sBox.value = "";
							refresh();
						});
					});
					const caps = dialog.content.querySelector(".caption.pointerspan");
					if (caps && caps.parentNode) caps.parentNode.insertBefore(bar, caps.nextSibling);
					else dialog.content.appendChild(bar);
					// 切势力 / 切字母页签走的是原生重绘，体力条件不在它的判定里（它只看 capt 和 group），
					// 所以点完让它再跑一遍自己的重算，否则按钮高亮着但列表是全势力。
					dialog.content.addEventListener(lib.config.touchscreen ? "touchend" : "click", function () {
						if (!dialog.__guHp) return;
						setTimeout(refresh, 80);
					});
				} catch (e) {
					console.error("[蛊真人] 体力筛选挂载失败", e);
				}
				return dialog;
			};
			wrapped.__guWrapped = true;
			ui.create.characterDialog = wrapped;
		} catch (e) {
			console.error("[蛊真人] 选将界面挂载失败", e);
		}
	},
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

// 召唤物不进 character 子包（否则会进选将池），改在扩展加载时直接写 lib.character，
// 这样 addPlayerOL("狼") 能 init 出角色，玩家在选将界面却看不到它。
//
// 但只写 lib.character 还不够：game.initCharacterList() 的实现是
//   Object.keys(lib.character).filter(i => !characterDisabled2(i) && !characterDisabled(i))
// 也就是 lib.character 里的每一个键都会进选将池。所以再补一道 lib.characterFilter：
// 该过滤器返回 false 即视为"本模式不可选"，characterDisabled 与 characterDisabled2 都会读它，
// 选将界面、联机列表、图鉴一并排除，且不影响角色数据本身的初始化与技能挂载。
const hiddenInject = all
	.filter((e) => e.hidden)
	.map(
		(e) =>
			`\tlib.character[${JSON.stringify(e.id)}] = ${JSON.stringify({
				sex: "none",
				group: "qun",
				hp: e.hp,
				maxHp: e.hp,
				hujia: 0,
				skills: e.skills.map((s) => s.name),
				img: `extension/蛊真人/${e.id}.jpg`,
				trashBin: [`des:${e.desc}`],
			})};\n` +
			`\tif (!lib.characterFilter) lib.characterFilter = {};\n` +
			`\tlib.characterFilter[${JSON.stringify(e.id)}] = () => false; // 召唤物永不出现在选将池`
	)
	.join("\n");

const head = `import { lib, game, ui, get, ai, _status } from "noname";

// 本文件由 src/build.mjs 生成，请勿手改；要改技能请改 src/data/*.mjs
export const type = "extension";

// 控制条分隔线：同一时机有多个技能时，框架会把它们塞进同一个按钮条
// （#control > .control > div > div，父 block + 子 inline-block，两个 2 字技能各 66px 正好铺满 132px），
// 内层子按钮之间没有任何视觉分隔，两个 2 字技能名并排就像"丹火炼丹"一个词，玩家分不清是两个可点项。
// 这里补一条 2px 竖线，选择器 div + div 只命中"第二个及以后"的子按钮，单按钮的条完全不受影响。
// 只改 box-shadow（inset），不占布局，不压缩按钮宽度，长技能名也不会被挤出去。
if (typeof document !== "undefined" && !document.getElementById("gu-zhenren-style")) {
	const style = document.createElement("style");
	style.id = "gu-zhenren-style";
	style.textContent = "#control > .control > div + div { box-shadow: inset 2px 0 0 rgba(255, 255, 255, 0.55); }";
	document.head.appendChild(style);
}

export default function () {
	const pack = ${serialize(pack, 1)};
${hiddenInject}
	return pack;
}
`;

// ---------- 输出 ----------
const stats = {
	武将: all.filter((e) => !e.hidden).length,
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
// 同一个家族底图会有 6~8 只共用，palette 完全相同的话选将界面会出现一串一样的图。
// 所以这里按组内序号在 HSL 空间做微调（色相 ±20°、明度 ±7%），仍是家族色系，但每只可辨认。
const hsl = (hex) => {
	const n = parseInt(hex.slice(1), 16);
	const r = ((n >> 16) & 255) / 255;
	const g = ((n >> 8) & 255) / 255;
	const b = (n & 255) / 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const l = (max + min) / 2;
	let h = 0;
	let s = 0;
	if (max !== min) {
		const d = max - min;
		s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
		if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
		else if (max === g) h = ((b - r) / d + 2) / 6;
		else h = ((r - g) / d + 4) / 6;
	}
	return [h, s, l];
};
const toHex = (h, s, l) => {
	h = ((h % 1) + 1) % 1;
	const f = (p, q, t) => {
		if (t < 0) t += 1;
		if (t > 1) t -= 1;
		if (t < 1 / 6) return p + (q - p) * 6 * t;
		if (t < 1 / 2) return q;
		if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
		return p;
	};
	let r, g, b;
	if (s === 0) r = g = b = l;
	else {
		const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
		const p = 2 * l - q;
		r = f(p, q, h + 1 / 3);
		g = f(p, q, h);
		b = f(p, q, h - 1 / 3);
	}
	const c = (v) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, "0");
	return "#" + c(r) + c(g) + c(b);
};
const tints = (hex, i, n) => {
	const [h, s, l] = hsl(hex);
	if (n <= 1) return hex;
	const hue = ((i / (n - 1)) - 0.5) * (40 / 360);
	const lig = (((i % 3) - 1) * 7) / 100;
	return toHex(h + hue, Math.max(0.15, Math.min(0.9, s)), Math.max(0.2, Math.min(0.8, l + lig)));
};

const familyGroups = new Map();
for (const e of all) {
	if (e.art.kind !== "family") continue;
	const key = `${e.art.file}|${e.art.palette || "#8899aa"}`;
	if (!familyGroups.has(key)) familyGroups.set(key, []);
	familyGroups.get(key).push(e.id);
}
const tintOf = new Map();
for (const [, ids] of familyGroups) ids.forEach((id, i) => tintOf.set(id, { i, n: ids.length }));

const manifest = all
	.filter((e) => e.art.kind === "family")
	.map((e) => {
		let h = 0;
		for (const ch of e.id) h = (h * 31 + ch.codePointAt(0)) % 100000;
		const base = e.art.palette || "#8899aa";
		const t = tintOf.get(e.id);
		return { id: e.id, file: e.art.file, palette: t ? tints(base, t.i, t.n) : base, seed: h };
	});
writeFileSync(ROOT + "art/manifest.json", JSON.stringify(manifest, null, "\t"), "utf8");
if (warn.length) {
	console.log("提醒（不阻断）：");
	for (const w of warn) console.log("  ! " + w);
}
