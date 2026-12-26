// 蛊真人扩展 · 技能单元测试（不依赖游戏窗口）
//
// 用法：node tests/skills.mjs
//
// 原理：src/data/*.mjs 里的技能都是「模板名 + 参数」的数据，模板函数返回一段对象字面量源码。
// 这里把源码 eval 成真对象，再用 mock 的 player / get / game 直接调 filter / cost / content，
// 断言数值与弃牌行为。改完技能跑一遍，比开游戏点一局快得多。
//
// 覆盖：二转防御系六技能（玉身、玉力、霓裳、月衣、水幕、回流）。
// 事件参数口径：filter 第 1 参是 damage 事件本体（不是阶段名），阶段名在第 3 参；
// content 的 event 是技能事件（triggername 才有值），伤害数值在 trigger.num 上。

import { templates } from "../src/templates.mjs";
import { entries as mass } from "../src/data/mass.mjs";
import { entries as core } from "../src/data/core.mjs";
import { entries as rank2 } from "../src/data/rank2.mjs";
import { entries as rank3 } from "../src/data/rank3.mjs";
import { entries as rank4 } from "../src/data/rank4.mjs";
import { entries as rank5 } from "../src/data/rank5.mjs";

// ---------- mock ----------
// 技能代码里会读 _status（如驭狼的联机禁用判定），测试环境给个最小替身
globalThis._status = globalThis._status || { connectMode: false };
const get = {
	prompt2: () => "prompt",
	value: () => 5,
	translation: (x) => (typeof x === "string" ? x : "[某角色]"),
	name: (c) => (c && c.name) || "sha",
	color: () => "red",
	// 手写技能（kind: custom）的 code 直接引用游戏全局 get，测试里没有作用域，挂到 globalThis
	type2: (c) => (c && c.type) || (c && c.name === "sha" ? "basic" : "trick"),
	// 牌的大类：延时锦囊在无名杀里 type 本身就是 delay（get/index.js:3234 只在 method==="trick" 时才映射成 trick）
	type: (c) => (c && c.type) || (c && c.name === "sha" ? "basic" : c && c.name === "lebu" ? "delay" : "trick"),
};
globalThis.get = get;
const game = {
	players: [],
	// players 为空时退回旧行为（一律 true / 空表），避免影响早期只测单侧逻辑的用例
	hasPlayer: (fn) =>
		game.players.length === 0 ? true : game.players.filter((p) => p && p.isAlive() !== false).some((p) => fn(p)),
	filterPlayer: (fn) =>
		game.players.length === 0 ? [] : game.players.filter((p) => p && p.isAlive() !== false && fn(p)),
	log: () => {},
};
const ui = {};
// 手写技能（kind: custom）的 code 里 game 也是全局引用，同样要挂上
globalThis.game = game;

function load(templateName, params) {
	const tpl = templates[templateName];
	if (!tpl) throw new Error("模板不存在：" + templateName);
	const res = tpl(params || {});
	const text = res && res.__raw__ ? res.text : String(res);
	return new Function("get", "game", "ui", "return (" + text + ")")(get, game, ui);
}

function mkP(opt = {}) {
	const cards = Array.from({ length: opt.cards ?? 2 }, (_, i) => ({ id: i, name: "sha" }));
	const marks = {};
	const p = {
		name: opt.name || "测试者",
		hp: opt.hp ?? 3,
		maxHp: opt.maxHp ?? 3,
		alive: opt.alive ?? true,
		__answer: opt.discard ?? true,
		__storage: {},
		__discarded: 0,
		// 限定技觉醒记录 / 被 disable 的技能（键=技能名）/ enableSkill 收到的原因
		awakenedSkills: [],
		disabledSkills: {},
		__enabled: [],
		countCards: () => cards.length,
		countDiscardableCards: () => cards.length,
		hasDiscardableCards: () => cards.length > 0,
		// 标记图标：真实 Player 有 markSkill / unmarkSkill（画图标用），这里只要不炸
		markSkill() {},
		unmarkSkill() {},
		// 真实代码里 player.storage 是标记与临时状态的落点（countMark 读它）
		storage: {},
		// 出杀次数：getCardUsable 返回剩余可用次数，countUsed 返回本回合已用次数
		getCardUsable: () => 1,
		countUsed: () => 0,
		isAlive: () => p.alive,
		isDamaged: () => p.hp < p.maxHp,
		chooseToDiscard: (a, b) => {
			// 新写法传的是对象；旧写法是 ("h", num, true)。两种都记下来方便断言
			p.__lastArgs = a;
			let want = 1;
			if (typeof a === "object" && a) want = a.num ?? 1;
			else if (typeof b === "number") want = b;
			const self = {
				set() {
					return self;
				},
				forResult: async () => {
					if (!p.__answer || !cards.length) return { bool: false, cards: [] };
					const taken = cards.splice(0, Math.min(want, cards.length));
					p.__discarded += taken.length;
					return { bool: true, cards: taken };
				},
			};
			return self;
		},
		modedDiscard: async (cs) => {
			p.__discarded += cs.length;
		},
		countMark: (k) => marks[k] || 0,
		addMark: (k, n) => {
			marks[k] = (marks[k] || 0) + n;
		},
		removeMark: (k, n) => {
			marks[k] = Math.max(0, (marks[k] || 0) - (n ?? 1));
		},
		setMark: (k, n) => {
			marks[k] = n;
		},
		getStorage: (k, d) => (k in p.__storage ? p.__storage[k] : d),
		setStorage: (k, v) => {
			p.__storage[k] = v;
		},
		recover: (n = 1) => {
			p.hp = Math.min(p.maxHp, p.hp + n);
		},
		loseHp: (n = 1) => {
			p.hp -= n;
			p.__lostHp = (p.__lostHp || 0) + n;
			// 返回事件对象：模板里要给它打来源标记（毒 → guPoison）
			const evt = { name: "loseHp", num: n, player: p };
			p.__lastLoseHp = evt;
			return evt;
		},
		hasMark: (k) => (marks[k] || 0) > 0,
		loseMaxHp: (n = 1) => {
			p.maxHp -= n;
			if (p.hp > p.maxHp) p.hp = p.maxHp;
			p.__lostMaxHp = (p.__lostMaxHp || 0) + n;
		},
		gainMaxHp: (n = 1) => {
			p.maxHp += n;
		},
		turnOver: () => {
			p.turnedOver = !p.turnedOver;
		},
		isTurnedOver: () => !!p.turnedOver,
		update: () => {},
		// 默认与所有人距离 1；要测距离门槛传 dist: { 名字: 2 }，或用 p.dist = {...} 随时改
		distanceTo: (t) => {
			if (p.dist && t && t.name in p.dist) return p.dist[t.name];
			if (opt.dist && t && t.name in opt.dist) return opt.dist[t.name];
			return 1;
		},
		judge: () => ({
			forResult: async () => ({
				bool: true,
				judge: opt.judgeNumber ?? 1,
				color: opt.judgeColor || "red",
				card: { name: "sha" },
			}),
		}),
		draw: (n = 1) => {
			p.__drawn = (p.__drawn || 0) + n;
		},
		chooseBool: () => {
			const self = {
				set() {
					return self;
				},
				forResult: async () => ({ bool: opt.boolAnswer ?? true }),
			};
			return self;
		},
		disableSkill: (reason, name) => {
			// 贴近真实：disableSkill(原因, 目标技能)——只传一个参数时目标为 undefined，函数空转
			const key = typeof name === "string" ? name : reason;
			p.disabledSkills[key] ??= [];
			if (!p.disabledSkills[key].includes(reason)) p.disabledSkills[key].push(reason);
		},
		awakenSkill: (name) => {
			p.__awakened = name;
			if (!p.awakenedSkills.includes(name)) p.awakenedSkills.push(name);
			// 贴近真实：awakenSkill 调 disableSkill(skill+"_awake", skill)，
			// disabledSkills 的**键**才是被剔除的技能名，值只是"原因"（player.js:11228/11264、game filterSkills:9600）
			p.disabledSkills[name] ??= [];
			if (!p.disabledSkills[name].includes(name + "_awake")) p.disabledSkills[name].push(name + "_awake");
		},
		enableSkill: (reason) => {
			// 只把 reason 从各键的**值**里移除，值空了才删键——传错名字就是什么都没做
			for (const key in p.disabledSkills) {
				p.disabledSkills[key] = p.disabledSkills[key].filter((x) => x !== reason);
				if (!p.disabledSkills[key].length) delete p.disabledSkills[key];
			}
			if (!p.__enabled.includes(reason)) p.__enabled.push(reason);
		},
		addTempSkill: (name) => {
			p.__temp = p.__temp || [];
			if (!p.__temp.includes(name)) p.__temp.push(name);
			p.__skills = p.__skills || [];
			if (!p.__skills.includes(name)) p.__skills.push(name);
		},
		damage: (num = 1, nature, source) => {
			p.__dmg = p.__dmg || [];
			p.__dmg.push({ num, nature, source });
			p.hp -= num;
		},
		skip: (phase) => {
			// 贴近真实：skipList.add(phase)，阶段事件跑起来时才 remove（gameEvent.js:259-262）
			p.skipList = p.skipList || [];
			if (typeof p.skipList.remove !== "function") {
				p.skipList.remove = function (x) {
					const i = this.indexOf(x);
					if (i >= 0) this.splice(i, 1);
					return this;
				};
			}
			if (!p.skipList.includes(phase)) p.skipList.push(phase);
			p.__skipped = phase;
		},
		addSkill: (s) => {
			p.__skills = p.__skills || [];
			if (!p.__skills.includes(s)) p.__skills.push(s);
		},
		hasSkill: (s) => !!(p.__skills && p.__skills.includes(s)),
		// 官方技能标签：要测「毒抗」就传 tags: ["guPoisonImmune"]
		hasSkillTag: (t) => !!(opt.tags && opt.tags.includes(t)),
		// 默认「四下皆敌」，跟对决模式一致；要测友方判定就传 friends: [名字...]
		isFriendOf: (other) => !!other && Array.isArray(opt.friends) && opt.friends.includes(other.name),
	};
	return p;
}

// 造一个 damage 事件本体：hasNature() 无参表示「有没有属性」
const dmg = (p, num = 1, nature = null, cards = [], source = null) => ({
	name: "damage",
	num,
	player: p,
	source,
	card: { name: "sha" },
	cards,
	hasNature: (n) => (n ? nature === n : !!nature),
});
// content 收到的技能事件
const skEvt = (name, triggername, cards = []) => ({ name, triggername, skill: { name }, cards });

// ---------- 断言 ----------
let pass = 0;
const fails = [];
function ok(label, cond, detail) {
	if (cond) pass++;
	else fails.push(label + (detail ? "  ← " + JSON.stringify(detail) : ""));
}

// ---------- 取技能 ----------
const all = [...mass, ...rank2, ...rank3];
const byId = (id) => {
	const e = all.find((x) => x.id === id);
	if (!e) throw new Error("找不到武将：" + id);
	return e;
};
const sk = (id, name) => {
	const s = byId(id).skills.find((x) => x.name === name);
	if (!s) throw new Error("找不到技能：" + id + "/" + name);
	// build 会给模板注入 __name（限定技的 awakenSkill 靠它），测试里同样注入
	return { s, obj: load(s.template, { ...(s.params || {}), __name: s.name }) };
};

// ================= 玉身（白玉蛊）：非属性伤害 -1，挡一次必须交一张牌 =================
{
	const { obj } = sk("白玉蛊", "玉身");

	let p = mkP({ cards: 2 });
	ok("玉身 filter 普通伤害", obj.filter(dmg(p, 1, null), p, "damageBegin3") === true);
	ok("玉身 filter 火伤害被挡", obj.filter(dmg(p, 1, "fire"), p, "damageBegin3") === false);
	ok("玉身 filter 阶段名不符", obj.filter(dmg(p, 1), p, "damageBegin4") === false);
	ok("玉身 是锁定技（forced）", obj.forced === true, obj.forced);
	ok("玉身 不再走 cost", obj.cost === undefined, Object.keys(obj));

	// 有牌且交牌 → 弃 1 张 + 减 1
	p = mkP({ cards: 2, discard: true });
	let t = dmg(p, 1);
	await obj.content(skEvt("玉身", "damageBegin3"), t, p);
	ok("玉身 弃 1 张", p.__discarded === 1, p.__discarded);
	ok("玉身 1 伤变 0", t.num === 0, t.num);
	// 关键回归点：弃牌框必须让玩家自己挑，不能被框架自动弃
	const args = p.__lastArgs || {};
	ok("玉身 弃牌位置是 he（可弃装备）", args.position === "he", args.position);
	ok("玉身 弃牌是强制的", args.forced === true, args.forced);
	ok("玉身 selectCard 是函数（否则会被自动弃）", typeof args.selectCard === "function", typeof args.selectCard);

	// 有牌但玩家取消 → 不弃也不减
	p = mkP({ cards: 2, discard: false });
	t = dmg(p, 1);
	await obj.content(skEvt("玉身", "damageBegin3"), t, p);
	ok("玉身 取消弃牌时不改数值", t.num === 1 && p.__discarded === 0, { num: t.num, d: p.__discarded });

	// 无牌 → 直接减伤，不要求弃
	p = mkP({ cards: 0 });
	t = dmg(p, 1);
	await obj.content(skEvt("玉身", "damageBegin3"), t, p);
	ok("玉身 无牌不弹框", p.__lastArgs === undefined, p.__lastArgs);
	ok("玉身 无牌仍减伤", t.num === 0, t.num);

	// 3 伤只减 1
	p = mkP({ cards: 1 });
	t = dmg(p, 3);
	await obj.content(skEvt("玉身", "damageBegin3"), t, p);
	ok("玉身 只减 1 点", t.num === 2, t.num);
}

// ================= 玉力（白玉蛊）：杀伤 +1，手牌上限 -1 =================
{
	const { obj } = sk("白玉蛊", "玉力");
	const p = mkP({});
	ok("玉力 mod 手牌上限 -1", obj.mod.maxHandcard(p, 4) === 3, obj.mod.maxHandcard(p, 4));
	ok("玉力 filter 认杀", obj.filter(dmg(p, 1), p, "damageBegin3") === true);
	ok("玉力 filter 不认非杀", obj.filter({ name: "damage", card: { name: "jink" } }, p, "damageBegin3") === false);
	const t = dmg(p, 1);
	await obj.content(skEvt("玉力", "damageBegin3"), t, p);
	ok("玉力 content 杀伤 +1", t.num === 2, t.num);
}

// ================= 霓裳（月霓裳）：每回合第一点伤害 -1 =================
{
	const { obj } = sk("月霓裳", "霓裳");
	const p = mkP({});
	ok("霓裳 filter 开局可挡", obj.filter(dmg(p, 1), p, "damageBegin3") === true);

	let t = dmg(p, 1);
	await obj.content(skEvt("霓裳", "damageBegin3"), t, p);
	ok("霓裳 content 1 伤变 0", t.num === 0, t.num);
	ok("霓裳 用过后留标记", p.countMark("gu_nichang") === 1, p.countMark("gu_nichang"));
	ok("霓裳 filter 同回合第二次不挡", obj.filter(dmg(p, 1), p, "damageBegin3") === false);

	ok("霓裳 回合开始清标记的 filter", obj.filter({ name: "phase" }, p, "phaseBegin") === true);
	await obj.content(skEvt("霓裳", "phaseBegin"), { name: "phase" }, p);
	ok("霓裳 回合开始后标记归零", p.countMark("gu_nichang") === 0, p.countMark("gu_nichang"));
	ok("霓裳 新回合又能挡", obj.filter(dmg(p, 1), p, "damageBegin3") === true);
}

// ================= 月衣（月霓裳）：他人受伤弃一张牌 -1，每回合一次 =================
{
	const { obj } = sk("月霓裳", "月衣");
	ok("月衣 有 usable 限次", obj.usable === 1, obj.usable);

	const self = mkP({ name: "自己" });
	const other = mkP({ name: "队友" });
	ok("月衣 filter 他人受伤", obj.filter(dmg(other, 1), self, "damageBegin3") === true);
	ok("月衣 filter 自己受伤不拦", obj.filter(dmg(self, 1), self, "damageBegin3") === false);

	const dead = mkP({ name: "尸体", alive: false });
	ok("月衣 filter 已死不拦", obj.filter(dmg(dead, 1), self, "damageBegin3") === false);
	ok("月衣 filter 0 伤不拦", obj.filter(dmg(other, 0), self, "damageBegin3") === false);

	const poor = mkP({ name: "空手", cards: 0 });
	ok("月衣 filter 无牌不拦", obj.filter(dmg(other, 1), poor, "damageBegin3") === false);

	// 弃牌 → 对方少受 1
	const giver = mkP({ cards: 2 });
	let t = dmg(other, 2);
	await obj.content(skEvt("月衣", "damageBegin3"), t, giver);
	ok("月衣 弃 1 张", giver.__discarded === 1, giver.__discarded);
	ok("月衣 2 伤变 1", t.num === 1, t.num);
	const yArgs = giver.__lastArgs || {};
	ok("月衣 弃牌位置是 he", yArgs.position === "he", yArgs.position);
	ok("月衣 弃牌不强制（可以不管）", yArgs.forced !== true, yArgs.forced);

	// 玩家放弃 → 数值不动
	const giver2 = mkP({ cards: 2, discard: false });
	t = dmg(other, 2);
	await obj.content(skEvt("月衣", "damageBegin3"), t, giver2);
	ok("月衣 放弃时不改数值", t.num === 2 && giver2.__discarded === 0, t.num);

	// 自己打出去的伤害不该自己减（实机确认：打敌人时也会弹框，荒谬）
	const enemy = mkP({ name: "敌人" });
	ok("月衣 filter 自己当来源不拦", obj.filter(dmg(enemy, 1, null, [], self), self, "damageBegin3") === false);
	const giver3 = mkP({ cards: 2 });
	let t3 = dmg(enemy, 2, null, [], giver3);
	await obj.content(skEvt("月衣", "damageBegin3"), t3, giver3);
	ok("月衣 content 自己当来源不改数值", t3.num === 2 && giver3.__discarded === 0, { num: t3.num, d: giver3.__discarded });

	// 非锁定技必须有 check：否则托管代理没法决策，整局挂在「是否发动」上不动
	ok("月衣 有 check", typeof obj.check === "function");
	const ally = mkP({ name: "友军" });
	const host = mkP({ name: "我", friends: ["友军"] });
	ok("月衣 check 友方受伤才发动", obj.check(dmg(ally, 1), host) === true);
	ok("月衣 check 敌方受伤不发动", obj.check(dmg(enemy, 1), host) === false);
	ok("月衣 check 自己当来源不发动", obj.check(dmg(ally, 1, null, [], host), host) === false);
}

// ================= 水幕（水罩蛊）：所有伤害 -1，手牌上限 -1 =================
{
	const { obj } = sk("水罩蛊", "水幕");
	const p = mkP({});
	ok("水幕 filter 普通伤害", obj.filter(dmg(p, 1, null), p, "damageBegin3") === true);
	ok("水幕 filter 属性伤害也吃", obj.filter(dmg(p, 1, "fire"), p, "damageBegin3") === true);
	ok("水幕 mod 手牌上限 -1", obj.mod.maxHandcard(p, 4) === 3, obj.mod.maxHandcard(p, 4));
	const t = dmg(p, 2);
	await obj.content(skEvt("水幕", "damageBegin3"), t, p);
	ok("水幕 content 2 伤变 1", t.num === 1, t.num);
}

// ================= 回流（水罩蛊）：受伤弃一张手牌判定，红则回血 =================
{
	const { obj } = sk("水罩蛊", "回流");
	const p = mkP({ cards: 1, hp: 2 });
	ok("回流 filter 受伤且可付牌", obj.filter(dmg(p, 1), p) === true);

	const full = mkP({ cards: 1, hp: 3 });
	ok("回流 filter 满血不发动", obj.filter(dmg(full, 1), full) === false);

	const hpBefore = p.hp;
	await obj.content(skEvt("回流", "damageEnd"), dmg(p, 1), p);
	ok("回流 判定红色回 1 血", p.hp === hpBefore + 1, p.hp);

	const noPay = mkP({ cards: 1, hp: 2, discard: false });
	const hp2 = noPay.hp;
	await obj.content(skEvt("回流", "damageEnd"), dmg(noPay, 1), noPay);
	ok("回流 不付牌不回血", noPay.hp === hp2, noPay.hp);
}

// ================= 全量冒烟：每种模板都能被 eval 成合法技能对象（二转 + 三转） =================
{
	let n = 0;
	for (const c of all) {
		for (const s of c.skills) {
			if (s.kind !== "template") continue;
			n++;
			let obj = null;
			try {
				obj = load(s.template, s.params);
			} catch (e) {
				ok("模板可加载 " + c.id + "/" + s.name, false, e.message);
				continue;
			}
			// 纯标签型锁定技（如毒抗）只有 ai，没有 trigger/mod/enable
			const shaped = obj && (obj.trigger || obj.mod || obj.enable || obj.viewAs || obj.locked);
			ok("模板可加载 " + c.id + "/" + s.name, !!shaped, Object.keys(obj || {}));
		}
	}
	ok("全量技能数正常（>60）", n > 60, n);
}

// ================= 净障（白银舍利蛊）：被减到 0 的伤害不能白回血，计数按回合重置 =================
{
	const { obj } = sk("白银舍利蛊", "净障");
	const p = mkP({ hp: 2 });
	ok("净障 0 伤害不触发", obj.filter(dmg(p, 0), p, "damageEnd") === false);
	ok("净障 真受伤才触发", obj.filter(dmg(p, 1), p, "damageEnd") === true);

	await obj.content(skEvt("净障", "damageEnd"), dmg(p, 1), p);
	ok("净障 受伤后回 1 点", p.hp === 3, p.hp);
	ok("净障 本回合计数 +1", p.getStorage("gu_recover", 0) === 1, p.getStorage("gu_recover", 0));

	p.hp = 2; // 再挨一刀，本回合已用过，不该再回
	ok("净障 同回合第二次不回", obj.filter(dmg(p, 1), p, "damageEnd") === false);

	ok("净障 phaseBegin 会触发清零", obj.filter({ name: "phase" }, p, "phaseBegin") === true);
	await obj.content(skEvt("净障", "phaseBegin"), { name: "phase" }, p);
	ok("净障 新回合计数归零", p.getStorage("gu_recover", 0) === 0, p.getStorage("gu_recover", 0));
	ok("净障 新回合又能回", obj.filter(dmg(p, 1), p, "damageEnd") === true);
}

// ================= 储气（气囊蛊）：回合结束得「气」，上限 3，不碰共享的「叶」 =================
{
	const { obj } = sk("气囊蛊", "储气");
	const p = mkP({});
	ok("储气 filter 可加", obj.filter({ name: "phase" }, p) === true);
	await obj.content(skEvt("储气", "phaseEnd"), { name: "phase" }, p);
	ok("储气 得 1 个「气」", p.countMark("gu_qi") === 1, p.countMark("gu_qi"));
	ok("储气 不写 gu_leaf", p.countMark("gu_leaf") === 0, p.countMark("gu_leaf"));
	p.setMark("gu_qi", 3);
	ok("储气 到 3 封顶", obj.filter({ name: "phase" }, p) === false);

	// 2.12：开局就给 1 个「气」，第一次爆发提前到第 2 回合
	const p2 = mkP({});
	ok("储气 挂了 gameStart 触发", JSON.stringify(obj.trigger).includes("gameStart"), obj.trigger);
	await obj.content(skEvt("储气", "gameStart"), { name: "gameStart" }, p2);
	ok("储气 开局 1 个「气」", p2.countMark("gu_qi") === 1, p2.countMark("gu_qi"));
	await obj.content(skEvt("储气", "phaseEnd"), { name: "phase" }, p2);
	ok("储气 首回合结束积到 2", p2.countMark("gu_qi") === 2, p2.countMark("gu_qi"));
}

// ================= 气爆（气囊蛊）：移 2「气」，下一张【杀】+2 =================
{
	const { obj } = sk("气囊蛊", "气爆");
	const p = mkP({});
	p.setMark("gu_qi", 1);
	ok("气爆 1 个「气」不够", obj.filter({ name: "chooseToUse" }, p) === false);

	p.setMark("gu_qi", 2);
	ok("气爆 2 个「气」可发动", obj.filter({ name: "chooseToUse" }, p) === true);
	await obj.content(skEvt("气爆", "enable"), { name: "chooseToUse" }, p);
	ok("气爆 扣掉 2 个「气」", p.countMark("gu_qi") === 0, p.countMark("gu_qi"));
	ok("气爆 挂上蓄力标记", p.countMark("gu_burst") === 1, p.countMark("gu_burst"));
	ok("气爆 发动时把子技能挂上身", p.hasSkill("气爆·力") === true, p.__skills);
	// 主动技不能自己带 trigger：混写会让 content 拿不到触发事件（2.14 实机回归点）
	ok("气爆 自身不带 trigger", !obj.trigger, obj.trigger);
	ok("气爆 用 group 挂伤害子技能", JSON.stringify(obj.group) === '["气爆·力"]', obj.group);
}
// ================= 气爆·力（气囊蛊的子技能）：把蓄力兑成 +2 伤害 =================
{
	const hit = load("burstHit", { charge: "gu_burst", value: 2 });
	const p = mkP({});
	const enemy = mkP({ name: "敌人" });
	const shaCard = { name: "sha", cardid: 1 };
	const uc = { name: "useCard", card: shaCard, player: p };
	const dmgEvt = { name: "damage", num: 1, card: shaCard, player: enemy, source: p, hasNature: () => false };

	ok("气爆·力 加伤是 source 触发", hit.trigger && hit.trigger.source === "damageBegin3", hit.trigger);
	ok("气爆·力 无蓄力时用【杀】不消耗", hit.filter(uc, p, "useCard") === false);
	p.setMark("gu_burst", 1);
	ok("气爆·力 有蓄力时用【杀】即消耗", hit.filter(uc, p, "useCard") === true);
	await hit.content(skEvt("气爆·力", "useCard"), uc, p);
	ok("气爆·力 用出去就清蓄力（不等命中）", p.countMark("gu_burst") === 0, p.countMark("gu_burst"));
	ok("气爆·力 认同一张杀的伤害", hit.filter(dmgEvt, p, "damageBegin3") === true);
	await hit.content(skEvt("气爆·力", "damageBegin3"), dmgEvt, p);
	ok("气爆·力 杀伤害 1+2=3", dmgEvt.num === 3, dmgEvt.num);
	ok("气爆·力 结算后不再重复加伤", hit.filter(dmgEvt, p, "damageBegin3") === false);

	const otherEvt = { name: "damage", num: 1, card: { name: "sha", cardid: 2 }, player: enemy, source: p, hasNature: () => false };
	ok("气爆·力 不认别的【杀】", hit.filter(otherEvt, p, "damageBegin3") === false);

	// 上一回合没用掉的蓄力不能在下一回合生效
	p.setMark("gu_burst", 1);
	ok("气爆·力 回合开始清残留", hit.filter({ name: "phase" }, p, "phaseBegin") === true);
	await hit.content(skEvt("气爆·力", "phaseBegin"), { name: "phase" }, p);
	ok("气爆·力 残留已清", p.countMark("gu_burst") === 0 && !p.getStorage("gu_burst_card", null), p.countMark("gu_burst"));
}

// ================= 鹰翼（鹰翼蛊）：受伤后本回合距离优势失效 =================
{
	const { obj: wing } = sk("鹰翼蛊", "鹰翼");
	const { obj: ride } = sk("鹰翼蛊", "乘风");
	const p = mkP({});
	const other = mkP({ name: "敌人" });
	ok("鹰翼 未受伤时距离 -1", wing.mod.globalFrom(p, other, 2) === 1, wing.mod.globalFrom(p, other, 2));

	const t = dmg(p, 1);
	ok("乘风 filter 收到伤害后要挂标记", ride.filter(t, p, "damageEnd") === true);
	await ride.content(skEvt("乘风", "damageEnd"), t, p);
	ok("乘风 受伤后挂破绽标记", p.countMark("gu_winghurt") === 1, p.countMark("gu_winghurt"));
	ok("鹰翼 受伤后距离修正失效", wing.mod.globalFrom(p, other, 2) === 2, wing.mod.globalFrom(p, other, 2));

	await ride.content(skEvt("乘风", "phaseBegin"), { name: "phase" }, p);
	ok("乘风 新回合清破绽标记", p.countMark("gu_winghurt") === 0, p.countMark("gu_winghurt"));
	ok("鹰翼 新回合恢复 -1", wing.mod.globalFrom(p, other, 2) === 1, wing.mod.globalFrom(p, other, 2));

	const p2 = mkP({});
	const t2 = dmg(p2, 1);
	await ride.content(skEvt("乘风", "damageBegin3"), t2, p2);
	ok("乘风 首点伤害仍然 -1", t2.num === 0, t2.num);
	ok("乘风 无 markOnHit 之外的副作用（不写 gu_winghurt 到 0 以外）", p2.countMark("gu_winghurt") === 0, p2.countMark("gu_winghurt"));
}

// ================= 花期（花苞蛊）：burstSha 的加伤同样必须挂 source =================
{
	const { obj } = sk("花苞蛊", "花期");
	ok("花期 加伤是 source 触发", obj.trigger && obj.trigger.source === "damageBegin3", obj.trigger);
	const p = mkP({});
	const enemy = mkP({ name: "敌人" });
	await obj.content(skEvt("花期", "phaseUseBegin"), { name: "phaseUse" }, p);
	ok("花期 出牌阶段挂蓄力", p.countMark("gu_burst") === 1, p.countMark("gu_burst"));

	const c1 = { name: "sha", cardid: 11 };
	ok("花期 第一张【杀】用出就消耗", obj.filter({ name: "useCard", card: c1, player: p }, p, "useCard") === true);
	await obj.content(skEvt("花期", "useCard"), { name: "useCard", card: c1, player: p }, p);
	ok("花期 蓄力已清", p.countMark("gu_burst") === 0, p.countMark("gu_burst"));

	const d1 = { name: "damage", num: 1, card: c1, player: enemy, source: p, hasNature: () => false };
	await obj.content(skEvt("花期", "damageBegin3"), d1, p);
	ok("花期 命中后伤害 1+2", d1.num === 3, d1.num);

	// 连弩场景：同一回合第二张【杀】不能再吃加伤
	const c2 = { name: "sha", cardid: 12 };
	ok("花期 同回合第二张【杀】不再加伤", obj.filter({ name: "useCard", card: c2, player: p }, p, "useCard") === false);

	// 被闪掉的【杀】也要把蓄力用掉，否则会留到最后一张命中的杀上
	await obj.content(skEvt("花期", "phaseUseBegin"), { name: "phaseUse" }, p);
	const c3 = { name: "sha", cardid: 13 };
	await obj.content(skEvt("花期", "useCard"), { name: "useCard", card: c3, player: p }, p);
	const c4 = { name: "sha", cardid: 14 };
	ok("花期 被闪后同回合第二张补刀不再加伤", obj.filter({ name: "useCard", card: c4, player: p }, p, "useCard") === false);
}

// ================= 批 9 攻杀系 10 只 =================

// 丹火：属性杀 + 摸两张 + 【杀】伤害 +1
{
	const { obj: fire } = sk("丹火蛊", "丹火");
	const { obj: draw } = sk("丹火蛊", "炼丹");
	const { obj: bonus } = sk("丹火蛊", "火毒");
	ok("丹火 是火属性杀", fire.enable === "chooseToUse" && fire.viewAs.name === "sha" && fire.viewAs.nature === "fire", fire.viewAs);
	ok("炼丹 出牌阶段摸 2", draw.usable === 1 && /draw\(2\)/.test(String(draw.content)), String(draw.content).slice(0, 40));
	const p = mkP({});
	const t = dmg(mkP({ name: "敌人" }), 1, null, [], p);
	await bonus.content(skEvt("火毒", "damageBegin3"), t, p);
	ok("火毒 【杀】伤害 1+1", t.num === 2, t.num);
	const t2 = dmg(mkP({ name: "敌人" }), 1, null, [], p);
	t2.card = { name: "tao" };
	ok("火毒 不认非【杀】牌", bonus.filter(t2, p, "damageBegin3") === false, t2.card);
}

// 骨刺：近身贴脸（只 +1）+ 有甲才挑 + 属性伤 +1
{
	const { obj: pierce } = sk("骨刺蛊", "骨刺");
	const { obj: brittle } = sk("骨刺蛊", "骨脆");
	const p = mkP({});
	ok("骨刺 攻击范围 +1（贴档，不再无限）", pierce.mod.attackRange(p, 1) === 2, pierce.mod.attackRange(p, 1));

	const armored = mkP({ name: "有甲", cards: 1 });
	armored.countCards = (pos) => (pos === "e" ? 1 : 0);
	const t = dmg(armored, 1, null, [], p);
	await pierce.content(skEvt("骨刺", "damageBegin3"), t, p);
	ok("骨刺 对无甲角色不加伤", t.num === 1, t.num);
	ok("骨刺 filter 有甲才生效", pierce.filter(t, p, "damageBegin3") === true);

	// 骨脆：属性伤害 +1，普通伤害不变
	const p3 = mkP({});
	const natureHit = dmg(p3, 1, "fire");
	await brittle.content(skEvt("骨脆", "damageBegin3"), natureHit, p3);
	ok("骨脆 属性伤害 1+1", natureHit.num === 2, natureHit.num);
	const normalHit = dmg(p3, 1, null);
	await brittle.content(skEvt("骨脆", "damageBegin3"), normalHit, p3);
	ok("骨脆 普通伤害不加", normalHit.num === 1, normalHit.num);
}

// 毒蝎：叠毒 / 给毒 / 免疫毒失血
{
	const { obj: stack } = sk("毒蝎蛊", "蝎钩");
	const { obj: give } = sk("毒蝎蛊", "尾刺");
	const { obj: resist } = sk("毒蝎蛊", "毒抗");
	const enemy = mkP({ name: "敌人" });
	const p = mkP({});
	const t = dmg(enemy, 1, null, [], p);
	await stack.content(skEvt("蝎钩", "damageEnd"), t, p);
	ok("蝎钩 造成伤害叠 1 个毒", enemy.countMark("gu_poison") === 1, enemy.countMark("gu_poison"));
	ok("尾刺 有牌且场上有别人才能用", give.filter({ name: "phaseUse" }, mkP({ cards: 1 }), "phaseUse") === true);

	// 结算侧：2 层毒到回合结束 → 失 1 体力并清空
	const victim = mkP({ name: "中毒者", hp: 3 });
	victim.addMark("gu_poison", 2);
	ok("蝎钩 2 层毒回合结束可结算", stack.filter({ name: "phaseEnd", player: victim }, p, "phaseEnd") === true);
	await stack.content(skEvt("蝎钩", "phaseEnd"), { name: "phaseEnd", player: victim }, p);
	ok("蝎钩 结算后清空毒", victim.countMark("gu_poison") === 0, victim.countMark("gu_poison"));
	ok("蝎钩 结算失 1 体力", victim.hp === 2, victim.hp);
	ok("蝎钩 1 层毒不够结算", stack.filter({ name: "phaseEnd", player: mkP({ name: "只1层" }) }, p, "phaseEnd") === false);

	// 毒抗：只给官方技能标签，结算侧由 poisonStack 消费
	ok("毒抗 声明官方标签 guPoisonImmune", resist.ai && resist.ai.guPoisonImmune === true, resist.ai);

	const immune = mkP({ name: "带毒抗", hp: 3, tags: ["guPoisonImmune"] });
	immune.addMark("gu_poison", 2);
	await stack.content(skEvt("蝎钩", "phaseEnd"), { name: "phaseEnd", player: immune }, p);
	ok("蝎钩 目标带毒抗标签时不失血", immune.hp === 3, immune.hp);
	ok("蝎钩 目标带毒抗标签时毒照旧清空", immune.countMark("gu_poison") === 0, immune.countMark("gu_poison"));
}

// 雷翼：攻击范围 +9 / 雷杀限两次 / 受雷伤 +1 但受伤后摸两张（2.63 补强）
{
	const { obj: wing } = sk("雷翼蛊", "雷翼");
	const brittleS = byId("雷翼蛊").skills.find((s) => s.name === "翼脆");
	const brittle = brittleS.code;
	const p = mkP({});
	ok("雷翼 攻击范围 +9", wing.mod.attackRange(p, 1) === 10, wing.mod.attackRange(p, 1));

	const thunder = dmg(p, 1, "thunder");
	await brittle.content(skEvt("翼脆", "damageBegin3"), thunder, p);
	ok("翼脆 雷伤 1+1", thunder.num === 2, thunder.num);
	const fireHit = dmg(p, 1, "fire");
	ok("翼脆 只认雷属性", brittle.filter(fireHit, p, "damageBegin3") === false);
	ok("翼脆 是 custom（不只减伤，还带补偿）", brittleS.kind === "custom" && !brittleS.template);
	const bp = mkP({});
	bp.draw = (n) => {
		bp.__drawn = (bp.__drawn || 0) + n;
	};
	await brittle.content(skEvt("翼脆", "damageEnd"), { num: 2, hasNature: (n) => n === "thunder" }, bp);
	ok("翼脆 受雷伤后摸两张", bp.__drawn === 2, bp.__drawn);
	bp.__drawn = 0;
	// 非雷伤害由 filter 挡在 content 之外（触发类技能的条件判在 filter，content 不再重复判）
	ok(
		"翼脆 非雷伤不摸牌",
		brittle.filter({ num: 1, hasNature: () => false }, bp, "damageEnd") === false,
		brittle.filter({ num: 1, hasNature: () => false }, bp, "damageEnd")
	);
	ok("翼脆 雷伤 damageEnd 才放行", brittle.filter({ num: 1, hasNature: (n) => n === "thunder" }, bp, "damageEnd") === true);
	ok("雷鸣 改成限两次", byId("雷翼蛊").skills.find((s) => s.name === "雷鸣").params.limit === 2);
}

// 火爪：无手牌时【杀】伤害 -1
{
	const { obj: dull } = sk("火爪蛊", "爪钝");
	const armed = mkP({ cards: 2 });
	const t1 = dmg(mkP({ name: "敌人" }), 1, null, [], armed);
	await dull.content(skEvt("爪钝", "damageBegin3"), t1, armed);
	ok("爪钝 有手牌时不加不减", t1.num === 1, t1.num);

	const empty = mkP({ cards: 0 });
	const t2 = dmg(mkP({ name: "敌人" }), 2, null, [], empty);
	await dull.content(skEvt("爪钝", "damageBegin3"), t2, empty);
	ok("爪钝 空手时【杀】伤害 -1", t2.num === 1, t2.num);
}

// 横冲：群攻 1 点 / 发动后手牌上限 -1（回合结束恢复）
{
	const { obj: charge } = sk("横冲蛊", "横冲");
	const { obj: limit } = sk("横冲蛊", "横尽");
	const near = mkP({ name: "近" });
	const far = mkP({ name: "远" });
	const p = mkP({ name: "我", dist: { 近: 1, 远: 2 } });
	game.players = [p, near, far];
	ok("横冲 有距离 1 目标才可用", charge.filter({ name: "phaseUse" }, p, "phaseUse") === true);
	await charge.content(skEvt("横冲", "phaseUse"), { name: "phaseUse" }, p);
	ok("横冲 打到距离 1 的 1 人", near.__dmg && near.__dmg.length === 1, near.__dmg);
	ok("横冲 打不到距离 2 的人", !far.__dmg || far.__dmg.length === 0, far.__dmg);
	ok("横冲 自己不受伤", !p.__dmg || p.__dmg.length === 0, p.__dmg);
	ok("横冲 发动后挂「横冲」标记", p.countMark("gu_chong") === 1, p.countMark("gu_chong"));
	game.players = [];

	// 横尽：只有本回合发动过横冲，手牌上限才 -1
	const a2 = mkP({ name: "B" });
	ok("横尽 未发动横冲时手牌上限不变", limit.mod.maxHandcard(a2, 4) === 4, limit.mod.maxHandcard(a2, 4));
	a2.addMark("gu_chong", 1);
	ok("横尽 发动过后手牌上限 -1", limit.mod.maxHandcard(a2, 4) === 3, limit.mod.maxHandcard(a2, 4));
	ok("横尽 自己的回合结束才清标记", limit.filter({ name: "phaseAfter", player: a2 }, a2, "phaseAfter") === true);
	ok("横尽 别人回合结束不清自己的", limit.filter({ name: "phaseAfter", player: mkP({ name: "别人" }) }, a2, "phaseAfter") === false);
	await limit.content(skEvt("横尽", "phaseAfter"), { name: "phaseAfter", player: a2 }, a2);
	ok("横尽 回合结束后标记清空、上限恢复", a2.countMark("gu_chong") === 0 && limit.mod.maxHandcard(a2, 4) === 4, a2.countMark("gu_chong"));
}

// 炸雷：命中后溅射雷伤 / 用杀自损
{
	const { obj: blast } = sk("炸雷蛊", "爆裂");
	const { obj: after } = sk("炸雷蛊", "余震");
	const p = mkP({ name: "我" });
	const hit = mkP({ name: "目标" });
	const near = mkP({ name: "近" });
	const far = mkP({ name: "远" });
	// 半径以「受伤者」为圆心：远 离目标 2（不该溅），但它离我只有 1（改成受伤者圆心后会误伤，正好反证）
	hit.dist = { 近: 1, 远: 2 };
	p.dist = { 近: 1, 远: 1 };
	game.players = [p, hit, near, far];
	const t = { name: "damage", num: 1, player: hit, source: p, card: { name: "sha" }, hasNature: () => false };
	ok("爆裂 命中后可发动", blast.filter(t, p, "damageEnd") === true);
	await blast.content(skEvt("爆裂", "damageEnd"), t, p);
	ok("爆裂 溅到距离 1 的另一人", near.__dmg && near.__dmg[0].num === 1 && near.__dmg[0].nature === "thunder", near.__dmg);
	ok("爆裂 不重复打受伤目标", !hit.__dmg || hit.__dmg.length === 0, hit.__dmg);
	ok("爆裂 不打离受伤者 2 的人（半径按受伤者算，不按持有者）", !far.__dmg || far.__dmg.length === 0, far.__dmg);
	ok("爆裂 也不打自己", !p.__dmg || p.__dmg.length === 0, p.__dmg);
	game.players = [];

	const p2 = mkP({ hp: 3 });
	ok("余震 只认【杀】", after.filter({ name: "useCard", card: { name: "sha" } }, p2, "useCard") === true);
	ok("余震 非【杀】不触发", after.filter({ name: "useCard", card: { name: "tao" } }, p2, "useCard") === false);
	await after.content(skEvt("余震", "useCard"), { name: "useCard", card: { name: "sha" } }, p2);
	ok("余震 用一张杀失 1 体力", p2.hp === 2, p2.hp);
}

// 血月：伤害 +1 / 叠毒 / 回合开始渗血
{
	const { obj: bonus } = sk("血月蛊", "血月");
	const { obj: drain } = sk("血月蛊", "渗血");
	const p = mkP({ hp: 3 });
	const t = dmg(mkP({ name: "敌人" }), 1, null, [], p);
	await bonus.content(skEvt("血月", "damageBegin3"), t, p);
	ok("血月 【杀】伤害 +1", t.num === 2, t.num);

	ok("渗血 体力 3 时可发动", drain.filter({ name: "phaseBegin" }, p, "phaseBegin") === true);
	await drain.content(skEvt("渗血", "phaseBegin"), { name: "phase" }, p);
	ok("渗血 回合开始失 1 体力", p.hp === 2, p.hp);

	const low = mkP({ hp: 1 });
	ok("渗血 体力 1 时不自杀", drain.filter({ name: "phaseBegin" }, low, "phaseBegin") === false);
}

// 刀翅血蝠：吸血 / 群攻 / 换上限换伤害
{
	const { obj: suck } = sk("刀翅血蝠蛊", "血蝠");
	const { obj: swarm } = sk("刀翅血蝠蛊", "蝠群");
	const { obj: solo } = sk("刀翅血蝠蛊", "孤雄");
	ok("血蝠 每回合限一次吸血", /gu_stealhp/.test(String(suck.filter)), "missing mark");
	ok("蝠群 出牌阶段限一次", swarm.usable === 1);

	const p = mkP({ hp: 3 });
	p.maxHp = 3;
	await solo.content(skEvt("孤雄", "gameStart"), { name: "gameStart" }, p);
	ok("孤雄 开局体力上限 -1", p.maxHp === 2, p.maxHp);
	const t = dmg(mkP({ name: "敌人" }), 1, null, [], p);
	await solo.content(skEvt("孤雄", "damageBegin3"), t, p);
	ok("孤雄 【杀】伤害 +1", t.num === 2, t.num);
	const t2 = dmg(mkP({ name: "敌人" }), 1, null, [], p);
	t2.card = { name: "tao" };
	ok("孤雄 不认非【杀】牌", solo.filter(t2, p, "damageBegin3") === false);
}

// 直撞：视为杀 / 撞中翻面 / 怕防具
{
	const { obj: ram } = sk("直撞蛊", "直撞");
	const { obj: flip } = sk("直撞蛊", "冲势");
	const { obj: blocked } = sk("直撞蛊", "受阻");
	const p = mkP({ name: "我", dist: { 敌人: 2, 远: 3 } });
	const near = mkP({ name: "敌人" });
	const far = mkP({ name: "远" });
	game.players = [p, near, far];
	ok("直撞 距离 2 内有人才可用", ram.filter({ name: "phaseUse" }, p, "phaseUse") === true);
	game.players = [];

	const enemy = mkP({ name: "目标" });
	const t = { name: "damage", num: 1, player: enemy, source: p, card: { name: "sha" }, hasNature: () => false };
	ok("冲势 命中后可翻面", flip.filter(t, p, "damageEnd") === true);
	await flip.content(skEvt("冲势", "damageEnd"), t, p);
	ok("冲势 目标被翻面", enemy.isTurnedOver() === true);
	ok("冲势 已翻面不再重复", flip.filter(t, p, "damageEnd") === false);

	const armored = mkP({ name: "有甲" });
	armored.countCards = (pos) => (pos === "e" ? 1 : 0);
	const t2 = dmg(armored, 2, null, [], p);
	await blocked.content(skEvt("受阻", "damageBegin3"), t2, p);
	ok("受阻 对有装备的人 -1", t2.num === 1, t2.num);
	const bare = mkP({ name: "光板" });
	bare.countCards = (pos) => (pos === "e" ? 0 : 2);
	const t3 = dmg(bare, 2, null, [], p);
	ok("受阻 对光板不生效", blocked.filter(t3, p, "damageBegin3") === false);
}

// ================= 批 10a：机制系六只 =================
// 元老：递人情 / 禁杀 / 倚老（上限 +2、杀伤 -1）
{
	const { obj: hand } = sk("元老蛊", "元老");
	ok("元老 有手牌且有别人才能用", hand.filter({ name: "phaseUse" }, mkP({ cards: 1 }), "phaseUse") === true);
	ok("元老 没手牌不能用", hand.filter({ name: "phaseUse" }, mkP({ cards: 0 }), "phaseUse") === false);

	const { s: order, obj: tangle } = sk("元老蛊", "训诫");
	ok("训诫 指向训诫·禁杀", order.params && order.params.extra === "训诫·禁杀", order.params);
	const extra = byId("元老蛊").extraSkills.find((x) => x.name === "训诫·禁杀");
	ok("训诫·禁杀 已注册", !!extra);
	const aura = load(extra.template, extra.params);
	ok("训诫·禁杀 禁【杀】", aura.mod.cardEnabled2({ name: "sha" }) === false, aura.mod.cardEnabled2({ name: "sha" }));
	ok("训诫·禁杀 不禁桃", aura.mod.cardEnabled2({ name: "tao" }) === undefined);
	ok("训诫 提示语仍是禁杀", typeof tangle.content === "function");

	const old = byId("元老蛊").skills.find((x) => x.name === "倚老");
	ok("倚老 是 custom 对象", old.kind === "custom" && !!old.code.mod);
	ok("倚老 手牌上限 +2", old.code.mod.maxHandcard(mkP({}), 3) === 5, old.code.mod.maxHandcard(mkP({}), 3));
	const atk = dmg(mkP({ name: "目标" }), 2, null, [], mkP({}));
	ok("倚老 只认【杀】", old.code.filter(atk, mkP({}), "damageBegin3") === true);
	old.code.content({ triggername: "damageBegin3" }, atk, mkP({}));
	ok("倚老 【杀】伤害 -1", atk.num === 1, atk.num);
	const trickDmg = dmg(mkP({ name: "目标" }), 2, null, [], mkP({}));
	trickDmg.card = { name: "huogong" };
	ok("倚老 不认火攻", old.code.filter(trickDmg, mkP({}), "damageBegin3") === false);
}

// 琴蛊：琴音 / 乱心（禁锦囊）/ 绕梁
{
	const { s: chaos, obj: tangle } = sk("琴蛊", "乱心");
	ok("乱心 指向乱心·禁锦", chaos.params && chaos.params.extra === "乱心·禁锦", chaos.params);
	const extra = byId("琴蛊").extraSkills.find((x) => x.name === "乱心·禁锦");
	ok("乱心·禁锦 已注册", !!extra);
	const aura = load(extra.template, extra.params);
	ok("乱心·禁锦 禁锦囊", aura.mod.cardEnabled2({ name: "shunshou" }) === false);
	ok("乱心·禁锦 不禁【杀】", aura.mod.cardEnabled2({ name: "sha" }) === undefined);
	ok("乱心 有别人才能用", tangle.filter({ name: "phaseUse" }, mkP({})) === true);

	const sound = byId("琴蛊").skills.find((x) => x.name === "琴音").code;
	ok("琴音 改为出牌阶段限一次", sound.enable === "phaseUse" && sound.usable === 1);
	ok("琴音 不再挂在 damageEnd（琴音不必先打中人）", !sound.trigger);
	game.players = [mkP({ name: "甲", cards: 2 })];
	ok("琴音 有人有牌可发动", sound.filter({}, mkP({})) === true);
	game.players = [mkP({ name: "空", cards: 0 })];
	ok("琴音 全场无牌不可发动", sound.filter({}, mkP({})) === false);
	game.players = [];
	const qin = mkP({ name: "琴" });
	const qinVictim = mkP({ name: "目标", cards: 2 });
	qin.chooseTarget = () => ({ forResult: async () => ({ bool: true, targets: [qinVictim] }) });
	qin.discardPlayerCard = (target, pos, forced) => {
		qin.__dpc = { target, pos, forced };
		return Promise.resolve();
	};
	await sound.content({}, {}, qin);
	ok("琴音 对所选目标弃牌", !!qin.__dpc && qin.__dpc.target === qinVictim, qin.__dpc);
	ok("琴音 从 he 区弃、由发动者挑", !!qin.__dpc && qin.__dpc.pos === "he" && qin.__dpc.forced === true, qin.__dpc);
	const qin2 = mkP({ name: "琴2" });
	qin2.chooseTarget = () => ({ forResult: async () => ({ bool: false }) });
	qin2.discardPlayerCard = () => {
		throw new Error("取消后不该弃牌");
	};
	await sound.content({}, {}, qin2);
	ok("琴音 取消选目标则不动", true);

	const { obj: echo } = sk("琴蛊", "绕梁");
	ok("绕梁 是回合结束触发", !!echo.trigger && echo.trigger.player === "phaseEnd");
}

// 蓝鸟冰棺：冰棺纯翻面 / 蓝鸟冰杀 / 棺封封出牌阶段
{
	const { obj: coffin } = sk("蓝鸟冰棺蛊", "冰棺");
	ok("冰棺 有别人才能用", coffin.filter({ name: "phaseUse" }, mkP({})) === true);
	const flipped = mkP({ name: "被翻面" });
	const caster = mkP({ name: "发动者" });
	caster.chooseTarget = () => ({ forResult: async () => ({ bool: true, targets: [flipped] }) });
	await coffin.content({ name: "冰棺" }, {}, caster);
	ok("冰棺 翻面生效", flipped.isTurnedOver() === true);

	const { obj: bird } = sk("蓝鸟冰棺蛊", "蓝鸟");
	ok("蓝鸟 是冰属性出杀技", bird.enable === "chooseToUse" && bird.viewAs && bird.viewAs.nature === "ice", bird.viewAs);

	const { obj: seal } = sk("蓝鸟冰棺蛊", "棺封");
	const frozen = mkP({ name: "被冻" });
	const iceEvt = dmg(frozen, 1, "ice", [], mkP({}));
	ok("棺封 只认冰伤", seal.filter(iceEvt, mkP({}), "damageEnd") === true);
	ok("棺封 不认普通伤", seal.filter(dmg(mkP({ name: "x" }), 1, null, [], mkP({})), mkP({}), "damageEnd") === false);
	seal.content({ triggername: "damageEnd" }, iceEvt, mkP({}));
	ok("棺封 令目标跳过出牌阶段", frozen.__skipped === "phaseUse", frozen.__skipped);
	ok("棺封 记下待跳标记", frozen.countMark("gu_freeze") === 1, frozen.countMark("gu_freeze"));
	// 翻面整回合被跳过时，出牌阶段事件不会创建 → 必须由 phaseBeforeStart 撤掉 skip，否则连跳两轮
	frozen.turnedOver = true;
	const preEv = { name: "phase", player: frozen };
	ok("棺封 翻面回合进 phaseBeforeStart", seal.filter(preEv, mkP({}), "phaseBeforeStart") === true);
	ok("棺封 正常回合不进 phaseBeforeStart（没被翻面）", seal.filter({ name: "phase", player: mkP({ name: "别人" }) }, mkP({}), "phaseBeforeStart") === false);
	seal.content({ triggername: "phaseBeforeStart" }, preEv, mkP({}));
	ok("棺封 翻面时撤掉 skip", !frozen.skipList.includes("phaseUse"), frozen.skipList);
	ok("棺封 翻面时清标记", frozen.countMark("gu_freeze") === 0, frozen.countMark("gu_freeze"));
	// 正常回合：阶段真跑起来 → 出牌阶段被跳 → 回合结束（phaseAfter）清标记
	const normal = mkP({ name: "正常冻" });
	seal.content({ triggername: "damageEnd" }, dmg(normal, 1, "ice", [], mkP({})), mkP({}));
	ok("棺封 正常回合标记在", normal.countMark("gu_freeze") === 1);
	ok("棺封 phaseAfter 认这标记", seal.filter({ name: "phase", player: normal }, mkP({}), "phaseAfter") === true);
	seal.content({ triggername: "phaseAfter" }, { name: "phase", player: normal }, mkP({}));
	ok("棺封 回合结束清标记", normal.countMark("gu_freeze") === 0, normal.countMark("gu_freeze"));
}

// 三只侦察/传讯：结构正确即可（AI 是否主动用属于实机范畴）
{
	for (const [id, names] of [
		["电眼蛊", ["电眼", "电光", "目眩"]],
		["目击蛊", ["目击", "洞悉", "明察"]],
		["电文纸鹤蛊", ["鹤讯", "驿传", "纸薄"]],
	]) {
		const e = byId(id);
		ok(id + " 三技能齐全", e.skills.length === 3 && names.every((n) => e.skills.some((s) => s.name === n)), e.skills.map((s) => s.name));
	}
	const { obj: thin } = sk("电文纸鹤蛊", "纸薄");
	ok("纸薄 手牌上限 -1", thin.mod.maxHandcard(mkP({}), 3) === 2, thin.mod.maxHandcard(mkP({}), 3));
	const { obj: eye } = sk("电眼蛊", "电眼");
	ok("电眼 准备阶段触发", !!eye.trigger && eye.trigger.player === "phaseZhunbeiBegin");
}

// 目击：点了取消不该把出牌阶段的次数吃掉
// 框架在 useSkill 的第一段 content 里就 stat.skill[skill]++（content.js:9775-9780），
// 技能正文再问目标；取消若不退回，usable:1 当场封死，按钮直接消失。
{
	const { obj: ji } = sk("目击蛊", "目击");
	const p = mkP({ name: "目击者" });
	p.stat = [{ skill: { 目击: 1 } }];
	p.chooseTarget = () => ({
		set() {
			return this;
		},
		forResult: async () => ({ bool: false, targets: [] }),
	});
	let viewed = 0;
	p.viewHandcards = async () => {
		viewed++;
	};
	await ji.content({ skill: "目击" }, {}, p);
	ok("目击 取消后次数退回", !p.stat[0].skill["目击"], p.stat[0].skill);
	ok("目击 取消不观看手牌", viewed === 0, viewed);
}

// 目击「洞悉」改版：被普通锦囊指定时看使用者一张手牌，每回合限一次（旧版是准备阶段观星2）
{
	const { obj: dong } = sk("目击蛊", "洞悉");
	const trigs = JSON.stringify(dong.trigger);
	ok("洞悉 作为目标挂在 useCardToTargeted", JSON.stringify(dong.trigger.target || []).includes("useCardToTargeted"));
	ok("洞悉 不是使用者侧触发", !JSON.stringify(dong.trigger.player || []).includes("useCardToTargeted"));
	ok("洞悉 挂 phaseBegin 清标记", trigs.includes("phaseBegin"));
	const me3 = mkP({ name: "目击" });
	const caster = mkP({ name: "施法者", cards: 2 });
	caster.getCards = (pos) => (pos === "h" ? [{ name: "sha" }, { name: "shan" }] : []);
	ok("洞悉 被【火攻】指定可发动", dong.filter({ card: { name: "huogong" }, player: caster }, me3, "useCardToTargeted") === true);
	ok("洞悉 被【杀】指定不发动", dong.filter({ card: { name: "sha" }, player: caster }, me3, "useCardToTargeted") === false);
	ok("洞悉 被延时锦囊【乐不思蜀】指定不发动", dong.filter({ card: { name: "lebu" }, player: caster }, me3, "useCardToTargeted") === false);
	ok("洞悉 装备牌不发动", dong.filter({ card: { type: "equip" }, player: caster }, me3, "useCardToTargeted") === false);
	ok("洞悉 自己用自己的锦囊不发动", dong.filter({ card: { name: "wuzhong" }, player: me3 }, me3, "useCardToTargeted") === false);
	const mute = mkP({ name: "空手施法者", cards: 0 });
	ok("洞悉 使用者无手牌不发动", dong.filter({ card: { name: "huogong" }, player: mute }, me3, "useCardToTargeted") === false);
	const seen = [];
	game.me = me3;
	game.addCardKnower = () => {};
	ui.create = {
		dialog: (title, cards) => {
			seen.push(cards ? cards.length : 0);
			return { close() {} };
		},
	};
	const realST = globalThis.setTimeout;
	globalThis.setTimeout = (fn) => {
		fn();
		return 0;
	};
	await dong.content({ triggername: "useCardToTargeted" }, { card: { name: "huogong" }, player: caster }, me3);
	globalThis.setTimeout = realST;
	ok("洞悉 观看施法者一张随机手牌", seen.length === 1 && seen[0] === 1, seen);
	ok("洞悉 触发后本回合标记 +1", me3.countMark("gu_trickview") === 1, me3.countMark("gu_trickview"));
	ok("洞悉 同回合第二次不再发动", dong.filter({ card: { name: "juedou" }, player: caster }, me3, "useCardToTargeted") === false);
	await dong.content({ triggername: "phaseBegin" }, {}, me3);
	ok("洞悉 回合开始清标记", me3.countMark("gu_trickview") === 0);
	ok("洞悉 新回合可再次发动", dong.filter({ card: { name: "juedou" }, player: caster }, me3, "useCardToTargeted") === true);
}

// 木魅「化魅」改版：受伤后弃伤害来源一张牌（旧版是"非属性伤害-1"，和天蓬玉骨撞款）
{
	const { obj: hua } = sk("木魅蛊", "化魅");
	ok("化魅 挂在 damageEnd", (hua.trigger.player || []).includes("damageEnd"));
	ok("化魅 已不再减伤（无 mod）", !hua.mod);
	const me = mkP({ name: "木魅" });
	const atk = mkP({ name: "攻方", cards: 2 });
	ok("化魅 无伤害来源不发动", hua.filter(dmg(me, 2, null, [], null), me, "damageEnd") === false);
	ok("化魅 来源是自己不发动", hua.filter(dmg(me, 2, null, [], me), me, "damageEnd") === false);
	const noCard = mkP({ name: "空手", cards: 0 });
	ok("化魅 来源无牌不发动", hua.filter(dmg(me, 2, null, [], noCard), me, "damageEnd") === false);
	ok("化魅 有来源有牌可发动", hua.filter(dmg(me, 2, null, [], atk), me, "damageEnd") === true);
	me.discardPlayerCard = (arg) => {
		me.__dpc = arg;
		return Promise.resolve();
	};
	await hua.content({}, dmg(me, 2, null, [], atk), me);
	ok("化魅 弃伤害来源一张牌", !!me.__dpc && me.__dpc.target === atk, me.__dpc && me.__dpc.target && me.__dpc.target.name);
	ok("化魅 从 he 区弃、由发动者挑", !!me.__dpc && me.__dpc.position === "he" && me.__dpc.forced === true, me.__dpc);
	const pass2 = mkP({ name: "木魅2", boolAnswer: false });
	pass2.discardPlayerCard = () => {
		throw new Error("放弃后不该弃牌");
	};
	await hua.content({}, dmg(pass2, 2, null, [], atk), pass2);
	ok("化魅 放弃则不动对方牌", true);
}

// 电眼「目眩」改版：造成雷属性伤害后看受伤角色一张随机手牌（旧版是准备阶段观星2，与目击「洞悉」完全撞参数）
{
	const { obj: xuan } = sk("电眼蛊", "目眩");
	ok("目眩 造伤后触发", (xuan.trigger.source || []).includes("damageEnd"));
	const eye = mkP({ name: "电眼" });
	const victim = mkP({ name: "受伤者", cards: 2 });
	victim.getCards = (pos) => (pos === "h" ? [{ name: "sha" }, { name: "shan" }] : []);
	ok("目眩 雷伤且目标有手牌可触发", xuan.filter(dmg(victim, 1, "thunder", [], eye), eye, "damageEnd") === true);
	ok("目眩 非雷伤不触发", xuan.filter(dmg(victim, 1, "fire", [], eye), eye, "damageEnd") === false);
	const empty = mkP({ name: "空空" });
	empty.getCards = () => [];
	empty.countCards = () => 0;
	ok("目眩 目标无手牌不触发", xuan.filter(dmg(empty, 1, "thunder", [], eye), eye, "damageEnd") === false);
	const seen2 = [];
	game.me = eye;
	game.addCardKnower = () => {};
	ui.create = {
		dialog: (title, cards) => {
			seen2.push(cards ? cards.length : 0);
			return { close() {} };
		},
	};
	const realST2 = globalThis.setTimeout;
	globalThis.setTimeout = (fn) => {
		fn();
		return 0;
	};
	await xuan.content({}, dmg(victim, 1, "thunder", [], eye), eye);
	globalThis.setTimeout = realST2;
	ok("目眩 只看一张随机手牌", seen2.length === 1 && seen2[0] === 1, seen2);
}

// ================= 批 10b：机制系五只 =================
// 胆识：壮魂（回1摸1）/ 胆魄（本回合不能成为杀目标）/ 一瞬（限定技上限+3）
{
	const { obj: soul } = sk("胆识蛊", "壮魂");
	ok("壮魂 受伤才可用", soul.filter({}, mkP({ hp: 2 })) === true);
	ok("壮魂 满血不可用", soul.filter({}, mkP({ hp: 3 })) === false);
	ok("壮魂 阶段名不符不触发", soul.filter({}, mkP({ hp: 2 }), "phaseUse") === false);
	const healer = mkP({ hp: 2, maxHp: 3 });
	await soul.content({ name: "壮魂" }, {}, healer);
	ok("壮魂 回 1 点", healer.hp === 3, healer.hp);
	ok("壮魂 摸 1 张", healer.__drawn === 1, healer.__drawn);

	const { s: gut, obj: noSha } = sk("胆识蛊", "胆魄");
	ok("胆魄 指向胆魄·护", gut.params.extra === "胆魄·护", gut.params);
	const gutExtra = byId("胆识蛊").extraSkills.find((x) => x.name === "胆魄·护");
	ok("胆魄·护 已注册", !!gutExtra);
	const shield = load(gutExtra.template, gutExtra.params);
	ok("胆魄·护 令【杀】不能指向自己", shield.mod.targetEnabled({ name: "sha" }) === false);
	ok("胆魄·护 不禁【桃】", shield.mod.targetEnabled({ name: "tao" }) === undefined);
	const holder = mkP({});
	ok("胆魄 未挂临时技时可用", noSha.filter({}, holder) === true);
	await noSha.content({ name: "胆魄" }, {}, holder);
	ok("胆魄 挂上临时技", holder.__temp && holder.__temp[0] === "胆魄·护", holder.__temp);
	ok("胆魄 当回合不重复发动", noSha.filter({}, holder) === false);

	const { obj: instant } = sk("胆识蛊", "一瞬");
	ok("一瞬 是限定技", instant.limited === true);
	ok("一瞬 有技能动画", instant.skillAnimation === true);
	const user = mkP({});
	await instant.content({ name: "一瞬" }, {}, user);
	ok("一瞬 标记为已使用", user.__awakened === "一瞬", user.__awakened);
	ok("一瞬 挂上限临时技", user.__temp && user.__temp[0] === "一瞬·胀", user.__temp);
	const boostExtra = byId("胆识蛊").extraSkills.find((x) => x.name === "一瞬·胀");
	const boost = load(boostExtra.template, boostExtra.params);
	ok("一瞬·胀 上限 +3", boost.mod.maxHandcard(mkP({}), 3) === 6, boost.mod.maxHandcard(mkP({}), 3));
}

// 言而无信：无信（锦囊判定黑则无效）/ 食言（禁锦）/ 信尽（回合结束弃一张）
{
	const { obj: trust } = sk("言而无信蛊", "无信");
	const other = mkP({ name: "对手" });
	const self2 = mkP({ name: "自己" });
	ok("无信 认他人锦囊", trust.filter({ card: { name: "shunshou" }, player: other }, self2, "useCardToTargeted") === true);
	ok("无信 不认基本牌", trust.filter({ card: { name: "sha" }, player: other }, self2, "useCardToTargeted") === false);
	ok("无信 不认自己用的牌", trust.filter({ card: { name: "shunshou" }, player: self2 }, self2, "useCardToTargeted") === false);

	const excluded = new Set();
	const black = mkP({ judgeColor: "black" });
	await trust.content(
		{ name: "无信" },
		{ card: { name: "shunshou" }, player: other, getParent: () => ({ excluded, card: { name: "shunshou" } }) },
		black,
	);
	ok("无信 判定黑色则把自己排除出目标", excluded.has(black) === true);
	const excluded2 = new Set();
	const red = mkP({ judgeColor: "red" });
	await trust.content(
		{ name: "无信" },
		{ card: { name: "shunshou" }, player: other, getParent: () => ({ excluded: excluded2 }) },
		red,
	);
	ok("无信 判定红色不生效", excluded2.has(red) === false);

	const { s: word } = sk("言而无信蛊", "食言");
	ok("食言 指向食言·禁锦", word.params.extra === "食言·禁锦", word.params);
	ok("食言 挂信用标记", word.params.mark === "gu_syan", word.params);
	const trickExtra = byId("言而无信蛊").extraSkills.find((x) => x.name === "食言·禁锦");
	const trickAura = load(trickExtra.template, trickExtra.params);
	ok("食言·禁锦 禁锦囊", trickAura.mod.cardEnabled2({ name: "shunshou" }) === false);

	const { obj: settle } = sk("言而无信蛊", "信尽");
	const liar = mkP({ cards: 2 });
	ok("信尽 没发动过不触发", settle.filter({}, liar, "phaseAfter") === false);
	liar.addMark("gu_syan", 1);
	ok("信尽 发动过则触发", settle.filter({}, liar, "phaseAfter") === true);
	await settle.content({ name: "信尽" }, {}, liar);
	ok("信尽 弃 1 张", liar.__discarded === 1, liar.__discarded);
	ok("信尽 标记清零", liar.countMark("gu_syan") === 0);
}

// 草傀：草傀（回合开始得傀）/ 替死（-2）/ 枯草（无傀 +1）
{
	const { obj: doll } = sk("草傀蛊", "草傀");
	const owner = mkP({});
	ok("草傀 回合开始可发动", doll.filter({}, owner, "phaseBegin") === true);
	doll.content({}, {}, owner);
	ok("草傀 获得 1 个傀", owner.countMark("gu_kui") === 1);
	ok("草傀 已达上限不再加", doll.filter({}, owner, "phaseBegin") === false);

	const { obj: die } = sk("草傀蛊", "替死");
	const guard = mkP({});
	guard.addMark("gu_kui", 1);
	ok("替死 有傀才可发", die.filter(dmg(guard, 1), guard, "damageBegin3") === true);
	const noKui = mkP({});
	ok("替死 无傀不可发", die.filter(dmg(noKui, 1), noKui, "damageBegin3") === false);
	const hit = dmg(guard, 2);
	await die.content({}, hit, guard);
	ok("替死 伤害 -2 夹断到 0", hit.num === 0, hit.num);
	ok("替死 消耗 1 个傀", guard.countMark("gu_kui") === 0);

	const { obj: frail } = sk("草傀蛊", "枯草");
	const bare = mkP({});
	ok("枯草 无傀时触发", frail.filter(dmg(bare, 1), bare, "damageBegin3") === true);
	const withKui = mkP({});
	withKui.addMark("gu_kui", 1);
	ok("枯草 有傀时不触发", frail.filter(dmg(withKui, 1), withKui, "damageBegin3") === false);
	const frailHit = dmg(bare, 1);
	frail.content({}, frailHit, bare);
	ok("枯草 伤害 +1", frailHit.num === 2, frailHit.num);
}

// 鬼叫：鬼叫（伤人夺牌）/ 惊魂（禁杀）/ 回声（回合结束弃一张）
{
	const { obj: call } = sk("鬼叫蛊", "鬼叫");
	const victim = mkP({ cards: 2 });
	ok("鬼叫 伤人后有牌才夺", call.filter(dmg(victim, 1, null, [], mkP({})), mkP({}), "damageEnd") === true);

	const { s: fright } = sk("鬼叫蛊", "惊魂");
	ok("惊魂 指向惊魂·禁杀", fright.params.extra === "惊魂·禁杀", fright.params);
	ok("惊魂 挂回声标记", fright.params.mark === "gu_hui", fright.params);
	const scExtra = byId("鬼叫蛊").extraSkills.find((x) => x.name === "惊魂·禁杀");
	const scAura = load(scExtra.template, scExtra.params);
	ok("惊魂·禁杀 禁【杀】", scAura.mod.cardEnabled2({ name: "sha" }) === false);
	ok("惊魂·禁杀 不禁【桃】", scAura.mod.cardEnabled2({ name: "tao" }) === undefined);

	const { obj: echo } = sk("鬼叫蛊", "回声");
	const speaker = mkP({ cards: 1 });
	ok("回声 没叫过不触发", echo.filter({}, speaker, "phaseAfter") === false);
	speaker.addMark("gu_hui", 1);
	ok("回声 叫过后触发", echo.filter({}, speaker, "phaseAfter") === true);
	await echo.content({}, {}, speaker);
	ok("回声 弃 1 张", speaker.__discarded === 1, speaker.__discarded);
}

// 人兽葬生：人兽（弃2摸3）/ 葬生（限定技上限-1、杀+3）/ 反噬（每回合失1）
{
	const { obj: beast } = sk("人兽葬生蛊", "人兽");
	ok("人兽 弃 2 摸 3", beast.filter({ name: "phaseUse" }, mkP({ cards: 2 }), "phaseUse") === true);
	ok("人兽 手牌不足不可用", beast.filter({ name: "phaseUse" }, mkP({ cards: 1 }), "phaseUse") === false);
	const greedy = mkP({ cards: 2 });
	await beast.content({}, {}, greedy);
	ok("人兽 弃 2 张", greedy.__discarded === 2, greedy.__discarded);
	ok("人兽 摸 3 张", greedy.__drawn === 3, greedy.__drawn);

	const { obj: bury } = sk("人兽葬生蛊", "葬生");
	ok("葬生 是限定技", bury.limited === true);
	ok("葬生 上限 1 时不可用", bury.filter({ name: "phaseUse" }, mkP({ hp: 1, maxHp: 1 }), "phaseUse") === false);
	const gambler = mkP({ hp: 3, maxHp: 3 });
	await bury.content({}, {}, gambler);
	ok("葬生 体力上限 -1", gambler.maxHp === 2, gambler.maxHp);
	ok("葬生 标记为已使用", gambler.__awakened === "葬生", gambler.__awakened);
	ok("葬生 挂葬生·力", gambler.__temp && gambler.__temp[0] === "葬生·力", gambler.__temp);
	ok("葬生 记下反噬标记", gambler.countMark("gu_zangsheng") === 1);

	const zangExtra = byId("人兽葬生蛊").extraSkills.find((x) => x.name === "葬生·力");
	const zang = load(zangExtra.template, zangExtra.params);
	const slashed = dmg(mkP({ name: "挨刀" }), 1, null, [], gambler);
	zang.content({ triggername: "damageBegin3" }, slashed, gambler);
	ok("葬生·力 杀伤害 +3", slashed.num === 4, slashed.num);

	const { obj: bite } = sk("人兽葬生蛊", "反噬");
	const eater = mkP({});
	ok("反噬 没发动葬生不触发", bite.filter({}, eater, "phaseEnd") === false);
	eater.addMark("gu_zangsheng", 1);
	ok("反噬 发动后触发", bite.filter({}, eater, "phaseEnd") === true);
	bite.content({}, {}, eater);
	ok("反噬 失去 1 点体力", eater.hp === 2, eater.hp);
	ok("反噬 结算后清空标记", eater.countMark("gu_zangsheng") === 0, eater.countMark("gu_zangsheng"));
	ok("反噬 只结算一次", bite.filter({}, eater, "phaseEnd") === false);
}

// ===== 寿系/石窍限定技：本体用掉后真变灰，后续效果交给影子技能（2.47） =====
// 为什么必须搬出去：awakenSkill 会把技能写进 disabledSkills，game.filterSkills（game/index.js:9600）
// 再把它从 getSkills 里删掉，挂在同一个对象上的 mod 与 trigger 都会跟着失效。
// 官方同款：sp.js:6168 OL庄荣觉醒后 addSkill("olzhuangrong_awaken")。
{
	const syEntry = byId("十年寿蛊");
	const { obj: shouyuan } = sk("十年寿蛊", "寿元");
	const p = mkP({ name: "寿", hp: 3, maxHp: 3 });
	shouyuan.init(p);
	const syMod = load(syEntry.extraSkills.find((x) => x.name === "寿元_mod").template, { handicap: 2, owner: "寿元" });
	ok("寿元 init 时挂上影子技能", p.hasSkill("寿元_mod"));
	ok("寿元 未发动时可用", shouyuan.filter({ name: "phaseUse" }, p) === true);
	ok("寿元 未发动时手牌上限不减", syMod.mod.maxHandcard(p, 3) === 3, syMod.mod.maxHandcard(p, 3));
	await shouyuan.content(skEvt("寿元", "phaseUse"), { name: "phaseUse" }, p);
	ok("寿元 上限 +2 且回到满血", p.maxHp === 5 && p.hp === 5, [p.maxHp, p.hp]);
	ok("寿元 发动后记入 awakenedSkills（UI 变灰）", p.awakenedSkills.includes("寿元"));
	ok("寿元 发动后 filter 挡住第二次", shouyuan.filter({ name: "phaseUse" }, p) === false);
	ok("寿元 发动后真被禁用（按钮置灰）", !!(p.disabledSkills["寿元"] || []).length, p.disabledSkills);
	ok("寿元 发动后手牌上限 -2 仍生效（影子技能）", syMod.mod.maxHandcard(p, 5) === 3, syMod.mod.maxHandcard(p, 5));

	const { obj: xushou } = sk("千年寿蛊", "续寿");
	const q = mkP({ name: "千", hp: 3, maxHp: 3 });
	xushou.init(q);
	await xushou.content(skEvt("续寿", "phaseUse"), { name: "phaseUse" }, q);
	ok("续寿 上限 +3 且回满到 6", q.maxHp === 6 && q.hp === 6, [q.maxHp, q.hp]);
	ok("续寿 之后真被禁用", !!(q.disabledSkills["续寿"] || []).length, q.disabledSkills);
	const xsMod = load(byId("千年寿蛊").extraSkills.find((x) => x.name === "续寿_mod").template, { handicap: 2, owner: "续寿" });
	ok("续寿 之后手牌上限 6→4（影子技能）", xsMod.mod.maxHandcard(q, 6) === 4, xsMod.mod.maxHandcard(q, 6));

	// 石窍（2.68 重做）：体力 1 才能发动，爆发后状态不可逆。三个都是 custom，直接取 code
	const ck = (name) => {
		const s = byId("石窍蛊").skills.find((x) => x.name === name);
		if (!s) throw new Error("找不到技能：石窍蛊/" + name);
		return s.code;
	};
	const shiqiao = ck("石窍");
	const tLow = mkP({ name: "石", hp: 1, maxHp: 3, cards: 2 });
	ok("石窍 满血/二血不能发动", shiqiao.filter({}, mkP({ name: "石满", hp: 3, maxHp: 3 })) === false);
	ok("石窍 体力 1 才能发动", shiqiao.filter({}, tLow) === true);
	await shiqiao.content(skEvt("石窍", "phaseUse"), { name: "phaseUse" }, tLow);
	ok("石窍 上限 +2、回 2", tLow.maxHp === 5 && tLow.hp === 3, [tLow.maxHp, tLow.hp]);
	ok("石窍 记入 awakenedSkills", tLow.awakenedSkills.includes("石窍"));
	ok("石窍 用后真被禁用", !!(tLow.disabledSkills["石窍"] || []).length, tLow.disabledSkills);
	ok("石窍 获得「石窍」状态", tLow.storage.gu_shiqiao === true);
	const shibi = ck("石壁");
	ok("石壁 无状态时不减伤", shibi.filter({ hasNature: () => false }, mkP({ name: "石无", hp: 3 }), "damageBegin3") === false);
	ok("石壁 有状态时非属性伤害减 1", shibi.filter({ hasNature: () => false }, tLow, "damageBegin3") === true);
	ok("石壁 属性伤害不减", shibi.filter({ hasNature: () => true }, tLow, "damageBegin3") === false);
	const dmg = { num: 1 };
	await shibi.content({ triggername: "damageBegin3" }, dmg, tLow);
	ok("石壁 非属性伤害真的 -1", dmg.num === 0, dmg.num);
	const drw = { num: 2 };
	await shibi.content({ triggername: "phaseDrawBegin2" }, drw, tLow);
	ok("石壁 摸牌阶段少摸一张", drw.num === 1, drw.num);
	ok("绝境 是纯文案锁定技", ck("绝境").forced === true);

	// ===== 骨肉团圆蛊（2.69 重做）：转元/同源/团圆 =====
	// 方向纠错：原文第 27/46/166/102 节讲的是「真元在两人空窍之间转换、有损耗」，
	// 不是治疗。旧版做成「受伤回血 + 弃牌救人 + 加上限」，dps 归零但定位全错。
	const grt = (name) => {
		const s = byId("骨肉团圆蛊").skills.find((x) => x.name === name);
		if (!s) throw new Error("找不到技能：骨肉团圆蛊/" + name);
		if (s.kind !== "custom") throw new Error("骨肉团圆蛊/" + name + " 应是 custom");
		return s.code;
	};
	ok("骨肉团圆蛊 三转三技能", byId("骨肉团圆蛊").rank === 3 && byId("骨肉团圆蛊").skills.length === 3);
	ok("骨肉团圆蛊 desc 不再写治疗", !/断骨|烂肉|鬼门关/.test(byId("骨肉团圆蛊").desc), byId("骨肉团圆蛊").desc);

	const zhuan = grt("转元");
	ok("转元 出牌阶段限一次", zhuan.enable === "phaseUse" && zhuan.usable === 1);
	ok("转元 没手牌不能用", zhuan.filter({}, mkP({ cards: 0 })) === false);
	ok("转元 有手牌就能用", zhuan.filter({}, mkP({ cards: 1 })) === true);

	const pAlly = mkP({ name: "骨团甲", cards: 2, hp: 2, maxHp: 3 });
	const pMate = mkP({ name: "骨团血亲", hp: 2, maxHp: 3 });
	pAlly.group = pMate.group = "甲";
	pAlly.__pick = pMate;
	pAlly.give = async (card, target) => {
		pAlly.__gave = (pAlly.__gave || 0) + 1;
		target.__got = (target.__got || 0) + 1;
	};
	pAlly.chooseCardTarget = () => ({
		forResult: async () => ({ bool: true, cards: [{ name: "sha" }], targets: [pAlly.__pick] }),
	});
	await zhuan.content({ name: "转元" }, { name: "转元" }, pAlly);
	ok("转元 同势力：给出 1 张", pAlly.__gave === 1 && pMate.__got === 1, [pAlly.__gave, pMate.__got]);
	ok("转元 同势力：摸 2 张", pAlly.__drawn === 2, pAlly.__drawn);
	ok("转元 同势力：不额外弃牌", pAlly.__discarded === 0, pAlly.__discarded);
	ok("转元 记下本回合发动过", pAlly.storage.gu_grt === true);

	const pOut1 = mkP({ name: "骨团外人", cards: 2, hp: 2, maxHp: 3 });
	const pOutT = mkP({ name: "骨团异族", hp: 2, maxHp: 3 });
	pOut1.group = "甲";
	pOutT.group = "乙";
	pOut1.__pick = pOutT;
	pOut1.give = async () => {
		pOut1.__gave = (pOut1.__gave || 0) + 1;
	};
	pOut1.chooseCardTarget = () => ({
		forResult: async () => ({ bool: true, cards: [{ name: "sha" }], targets: [pOut1.__pick] }),
	});
	await zhuan.content({ name: "转元" }, { name: "转元" }, pOut1);
	ok("转元 对非同势力先弃 1 张", pOut1.__discarded === 1, pOut1.__discarded);
	ok("转元 对非同势力仍能给出牌", pOut1.__gave === 1, pOut1.__gave);

	const pBroke = mkP({ name: "骨团空手", cards: 0, hp: 2, maxHp: 3 });
	pBroke.group = "甲";
	pBroke.__pick = pOutT;
	pBroke.give = async () => {
		pBroke.__gave = (pBroke.__gave || 0) + 1;
	};
	pBroke.chooseCardTarget = () => ({
		forResult: async () => ({ bool: true, cards: [{ name: "sha" }], targets: [pBroke.__pick] }),
	});
	await zhuan.content({ name: "转元" }, { name: "转元" }, pBroke);
	ok("转元 付不起代价时不给牌", !pBroke.__gave, pBroke.__gave);

	const tuan = grt("团圆");
	ok("团圆 未发动转元不触发", tuan.filter({}, mkP({ hp: 2, maxHp: 3 })) === false);
	const pHeal = mkP({ name: "骨团圆", hp: 2, maxHp: 3 });
	pHeal.storage.gu_grt = true;
	ok("团圆 发动过转元才触发", tuan.filter({}, pHeal) === true);
	await tuan.content({ name: "phaseEnd" }, { name: "phaseEnd" }, pHeal);
	ok("团圆 回合结束回 1 点体力", pHeal.hp === 3, pHeal.hp);
	ok("团圆 触发后清标记", !pHeal.storage.gu_grt);
	const pFull = mkP({ name: "骨团圆满", hp: 3, maxHp: 3 });
	pFull.storage.gu_grt = true;
	await tuan.content({ name: "phaseEnd" }, { name: "phaseEnd" }, pFull);
	ok("团圆 满血不回血也不报错", pFull.hp === 3 && !pFull.storage.gu_grt, pFull.hp);
	ok("同源 是纯文案锁定技", grt("同源").forced === true);

	// 石窍蛊 2.69 归位：三转条目应在 rank3 里，tier 跟着 rank 走
	const sq = byId("石窍蛊");
	ok("石窍蛊 tier 与 rank 一致", sq.tier === "rank3" && sq.rank === 3, [sq.tier, sq.rank]);
	ok("石窍蛊 已在三转文件", rank3.some((e) => e.id === "石窍蛊") && !rank2.some((e) => e.id === "石窍蛊"));

	// ===== 人药蛊（2.70 重做）：绑定一名「药人」，养—监视—抽干换寿 =====
	// 依据：卷四·第二十七节「三转蛊…用人类孩童当主要材料，历时数年慢慢炼成…只能用一次，能给人增添寿命，
	// 但后遗症颇大」；同节「炼制步骤会令人的身体机能大大提高」「蛊虫可以时刻监视他的动态」。
	const ryk = (name) => {
		const s = byId("人药蛊").skills.find((x) => x.name === name);
		if (!s) throw new Error("找不到技能：人药蛊/" + name);
		if (s.kind !== "custom") throw new Error("人药蛊/" + name + " 应是 custom");
		return s.code;
	};
	const rykExtra = (() => {
		const s = byId("人药蛊").extraSkills.find((x) => x.name === "人药·药人");
		if (!s) throw new Error("找不到 extraSkill：人药·药人");
		return s.code;
	})();
	ok("人药蛊 三转三技能", byId("人药蛊").rank === 3 && byId("人药蛊").skills.length === 3);
	ok("人药蛊 desc 不再写吸养", !/伤得越重|养得越足/.test(byId("人药蛊").desc), byId("人药蛊").desc);

	const liancai = ryk("炼材");
	ok("炼材 是开局触发的锁定技", liancai.forced === true && liancai.trigger.global === "gameStart");

	const pDoc = mkP({ name: "人药蛊主", hp: 3, maxHp: 3 });
	const pNeed = mkP({ name: "药人", hp: 3, maxHp: 3 });
	pNeed.addSkill = (n) => {
		pNeed.__added = (pNeed.__added || []).concat(n);
	};
	pNeed.removeSkill = (n) => {
		pNeed.__removed = n;
	};
	pDoc.chooseTarget = () => ({
		set() {
			return this;
		},
		forResult: async () => ({ bool: true, targets: [pNeed] }),
	});
	await liancai.content({ name: "gameStart" }, { name: "gameStart" }, pDoc);
	ok("炼材 记住药人", pDoc.storage.gu_yaoren === pNeed);
	ok("炼材 给药人挂上「人药·药人」", (pNeed.__added || []).includes("人药·药人"), pNeed.__added);
	ok("药人 摸牌阶段 +1", rykExtra.mod.phaseDraw(pNeed, 2) === 3, rykExtra.mod.phaseDraw(pNeed, 2));
	ok("人药·药人 是带标记的锁定技", rykExtra.forced === true && rykExtra.mark === true);

	const renyao = ryk("人药");
	ok("人药 是限定技且出牌阶段限一次", renyao.limited === true && renyao.usable === 1);
	ok("人药 有存活药人才可用", renyao.filter({}, pDoc) === true);
	const pNoDrug = mkP({ name: "无药人", hp: 3, maxHp: 3 });
	ok("人药 没有药人不可用", renyao.filter({}, pNoDrug) === false);

	await renyao.content({ name: "人药" }, { name: "人药" }, pDoc);
	ok("人药 药人被抽上限到 1", pNeed.maxHp === 1, pNeed.maxHp);
	ok("人药 只削上限，不再额外失血（体力随上限夹到 1）", pNeed.hp === 1, pNeed.hp);
	ok("人药 自己 +2 上限（后遗改成少摸牌，不再扣上限）", pDoc.maxHp === 5, pDoc.maxHp);
	ok("人药 自己回复 2 点体力", pDoc.hp === 5, pDoc.hp);
	ok("人药 用后记下后遗症", pDoc.storage.gu_ryy_after === true);
	ok("人药 用后进入 awakenedSkills", pDoc.awakenedSkills.includes("人药"));
	ok("人药 用后不可再发", renyao.filter({}, pDoc) === false);
	ok("人药 文案已改成先加自己再抽药人", /加 2 点体力上限并回复 2 点体力，然后令「药人」减 2 点体力上限/.test(
		byId("人药蛊").skills.find((x) => x.name === "人药").info
	));

	const pWeak = mkP({ name: "残药人", hp: 1, maxHp: 1 });
	const pDoc2 = mkP({ name: "人药蛊主2", hp: 3, maxHp: 3 });
	pDoc2.storage.gu_yaoren = pWeak;
	ok("人药 药人上限已到 1 则不可再抽", renyao.filter({}, pDoc2) === false);
	ok("后遗 是锁定技，发动前不影响摸牌", (() => {
		const code = ryk("后遗");
		return code.forced === true && code.mod.phaseDraw(mkP({ hp: 3, maxHp: 3 }), 2) === undefined;
	})());
	ok("后遗 发动后摸牌阶段 -1", ryk("后遗").mod.phaseDraw(pDoc, 2) === 1, ryk("后遗").mod.phaseDraw(pDoc, 2));
	ok("后遗 摸牌数不会被减到负数", ryk("后遗").mod.phaseDraw(pDoc, 1) === 0);

	// 游僵：同样是 mod，搬到影子技能
	const { obj: youjiang } = sk("游僵蛊", "游僵");
	const u = mkP({ name: "游", hp: 1, maxHp: 3, cards: 0 });
	youjiang.init(u);
	await youjiang.content({ name: "游僵", triggername: "dying" }, { name: "dying" }, u);
	ok("游僵 之后真被禁用", !!(u.disabledSkills["游僵"] || []).length, u.disabledSkills);
	ok("游僵 回血到 2", u.hp === 2, u.hp);
	const yjMod = load(byId("游僵蛊").extraSkills.find((x) => x.name === "游僵_mod").template, { handicap: 1, owner: "游僵" });
	ok("游僵 之后手牌上限 -1（影子技能）", yjMod.mod.maxHandcard(u, 5) === 4, yjMod.mod.maxHandcard(u, 5));

	const { obj: sheli } = sk("青铜舍利蛊", "舍利");
	const r = mkP({ name: "青", hp: 3, maxHp: 3 });
	await sheli.content(skEvt("舍利", "phaseUse"), { name: "phaseUse" }, r);
	ok("舍利 用后记入 awakenedSkills", r.awakenedSkills.includes("舍利"));
	ok(
		"舍利 用后真的被禁用（disabledSkills 有值，按钮才置灰）",
		!!(r.disabledSkills["舍利"] || []).length,
		r.disabledSkills
	);
}

// ================= P2 语义纠偏：照明 / 夜视 / 记诵 不再都是"预知" =================
{
	// core 与 mass 里的技能，template 走 load、custom 直接取 code（custom 的代码是函数字面量）
	const anySk = (pool, id, name) => {
		const e = pool.find((x) => x.id === id);
		if (!e) throw new Error("找不到武将：" + id);
		const s = e.skills.find((x) => x.name === name);
		if (!s) throw new Error("找不到技能：" + id + "/" + name);
		if (s.kind === "template") return load(s.template, { ...(s.params || {}), __name: s.name });
		return s.code;
	};

	const zm = anySk(core, "小光蛊", "添光");
	ok("添光 挂全局 useCard", !!zm.trigger && zm.trigger.global === "useCard");
	ok("添光 每回合限一次", zm.usable === 1);
	const me = mkP({ name: "光" });
	const foe = mkP({ name: "刀" });
	ok("添光 不问自己出杀", zm.filter({ card: { name: "sha" }, player: me }, me) === false);
	ok("添光 别人出杀时可发动", zm.filter({ card: { name: "sha" }, player: foe }, me) === true);
	ok("添光 不管锦囊", zm.filter({ card: { name: "huogong" }, player: foe }, me) === false);
	const trig = { card: { name: "sha" }, player: foe, baseDamage: 1 };
	await zm.content({}, trig, me);
	ok("添光 弃一张牌后此杀伤害+1", trig.baseDamage === 2, trig.baseDamage);
	ok("添光 确实弃了一张", me.__discarded === 1, me.__discarded);

	const js = anySk(mass, "书虫", "记诵");
	ok("记诵 改为出牌阶段限一次", js.enable === "phaseUse" && js.usable === 1);
	const me3 = mkP({ name: "虫" });
	me3.chooseToGuanxing = (n) => {
		me3.__n = n;
		return { forResult: () => Promise.resolve({}) };
	};
	await js.content(skEvt("记诵", "phaseUse"), {}, me3);
	ok("记诵 看牌堆顶 3 张", me3.__n === 3, me3.__n);
	ok("记诵 不再与猫眼同为准备阶段观星", !js.trigger);
}

// ================= 留影（2.36）：改为"观看弃牌堆，取一张本回合进堆的牌" =================
{
	const pool = rank3;
	const e = pool.find((x) => x.id === "留影存声蛊");
	const s = e && e.skills.find((x) => x.name === "留影");
	if (!s) throw new Error("找不到技能：留影存声蛊/留影");
	const ying = s.code;
	ok("留影 是出牌阶段限一次主动技", ying.enable === "phaseUse" && ying.usable === 1);
	ok("留影 不再是 useCardAfter 触发技", !ying.trigger);
	ok("留影 不再拦【杀】（mod 已无）", !ying.mod);
	ok("留影 给了 AI 使用权重", !!(ying.ai && ying.ai.order));

	// 造一个弃牌堆（ui 在 skills.mjs 里是局部量，需要临时挂到 globalThis 供技能代码读取）
	const pile = { childNodes: [] };
	const prevUi = globalThis.ui;
	const prevGGH = game.getGlobalHistory;
	globalThis.ui = { discardPile: pile };
	game.getGlobalHistory = () => [];

	const me = mkP({ name: "影" });
	ok("留影 弃牌堆为空时不可发动", ying.filter({}, me) === false);

	const c1 = { name: "sha", id: "c1" };
	// 关键回归点：真机弃牌堆里 card.parent 是 undefined（不是 ui.discardPile），
	// 所以判定只能靠 ui.discardPile.childNodes 是否含该牌，绝不能依赖 parent
	pile.childNodes.push(c1);
	ok("留影 弃牌堆牌的 parent 为 undefined 时仍被识别（2.36 实机 bug 回归）", ying.filter({}, me) === false && typeof c1.parent === "undefined");

	game.getGlobalHistory = (key) => (key === "useCard" ? [{ card: c1 }] : [{ card: c1 }]);
	ok("留影 本回合有牌进堆时可发动", ying.filter({}, me) === true);

	let gained = null;
	let asked = null;
	me.gain = async (cards) => {
		gained = cards;
	};
	me.chooseCardButton = (cards, prompt, forced, sel) => {
		asked = { cards: cards.slice(0), prompt, forced, sel };
		return { forResult: async () => ({ bool: true, links: cards.slice(0, 1) }) };
	};
	await ying.content({}, {}, me);
	ok("留影 候选只含本回合进堆的牌", !!asked && asked.cards.length === 1 && asked.cards[0] === c1, asked && asked.cards.length);
	ok("留影 选择框为强制单张", !!asked && asked.forced === true && Array.isArray(asked.sel) && asked.sel[0] === 1 && asked.sel[1] === 1);
	ok("留影 选中的牌被收入手牌", !!gained && gained.length === 1 && gained[0] === c1);

	// 前几轮就在堆里的旧牌不应进候选
	const old = { name: "tao", id: "old" };
	pile.childNodes.push(old);
	asked = null;
	game.getGlobalHistory = (key) => (key === "useCard" ? [{ card: c1 }] : [{ card: c1 }]);
	await ying.content({}, {}, me);
	ok("留影 堆中旧牌不进候选", !!asked && asked.cards.length === 1 && asked.cards[0] === c1, asked && asked.cards.length);

	globalThis.ui = prevUi;
	game.getGlobalHistory = prevGGH;
}

// ================= 2.44 贴合原著：小光改助攻 / 玉骨一次性 / 银舍消耗 / 距离三档 =================
{
	// 月光蛊：远程命中摸牌，不再拆牌
	const yue = core.find((x) => x.id === "月光蛊").skills[0].code;
	const p = mkP({ name: "月" });
	const far = mkP({ name: "远" });
	const near = mkP({ name: "近" });
	p.distanceTo = (t) => (t === far ? 3 : 1);
	ok("月刃 攻击范围仍是无距离（+9）", yue.mod.attackRange(p, 1) === 10, yue.mod.attackRange(p, 1));
	ok("月刃 远程命中才摸牌", yue.filter({ card: { name: "sha" }, num: 1, player: far }, p) === true);
	ok("月刃 贴身命中不摸牌", yue.filter({ card: { name: "sha" }, num: 1, player: near }, p) === false);
	ok("月刃 已不再拆牌", !yue.content.toString().includes("discardPlayerCard"));
	await yue.content({}, { player: far }, p);
	ok("月刃 远程命中摸了 1 张", p.__drawn === 1, p.__drawn);

	// 月芒蛊：远档，无距离
	const { obj: mang } = sk("月芒蛊", "芒刺");
	ok("芒刺 无距离（远档）", mang.mod.attackRange(p, 1) === 10, mang.mod.attackRange(p, 1));

	// 玉骨蛊：挡一次就碎，温养弃牌修回来
	const yg = byId("玉骨蛊").skills.find((x) => x.name === "玉骨").code;
	const wy = byId("玉骨蛊").skills.find((x) => x.name === "温养").code;
	const g = mkP({ name: "骨" });
	const evt = { num: 2 };
	ok("玉骨 未碎时可挡", yg.filter(evt, g) === true);
	await yg.content({}, evt, g);
	ok("玉骨 挡下后伤害归零", evt.num === 0, evt.num);
	ok("玉骨 挡下后技能碎裂", !!g.disabledSkills["玉骨"]);
	ok("玉骨 碎裂写进了原因（不是空数组，否则框架仍算可用）", (g.disabledSkills["玉骨"] || []).includes("玉骨"), g.disabledSkills["玉骨"]);
	ok("玉骨 碎后不再挡", yg.filter({ num: 2 }, g) === false);
	ok("温养 碎后可发动", wy.filter({}, g) === true);
	await wy.content({}, {}, g);
	ok("温养 弃牌后玉骨复原", !g.disabledSkills["玉骨"]);
	ok("温养 复原时回了血", g.hp === g.maxHp, g.hp);
	ok("温养 复原后 filter 关掉", wy.filter({}, g) === false);

	// 白银舍利：一次性拔高底蕴
	const { obj: yin } = sk("白银舍利蛊", "银舍");
	const s2 = mkP({ name: "银", hp: 2, maxHp: 2 });
	ok("银舍 未用时可用", yin.filter({ name: "phaseUse" }, s2) === true);
	await yin.content({}, { name: "phaseUse" }, s2);
	ok("银舍 用后体力上限+2", s2.maxHp === 4, s2.maxHp);
	ok("银舍 用后记入 awakenedSkills", s2.awakenedSkills.includes("银舍"));
	ok("银舍 用后 filter 挡住第二次", yin.filter({ name: "phaseUse" }, s2) === false);
}

// ===== growSha 的 oncePerTurn：每回合最多涨一层（血颅·洗练，2.50 预置） =====
// 为什么要这个参数：不加限制时一回合连砍三刀就是 +1/+2/+3 连环跳，
// 四转血颅又自带 +上限、回血、减伤，会变成滚雪球；加了之后跨回合累积不变，
// 单回合只许涨一层。鳄力不传该参数，行为与旧版完全一致。
{
	const g = load("growSha", { base: 1, step: 1, max: 4, oncePerTurn: true });
	const p = mkP({});
	const shaCard = { name: "sha" };
	const hurt = () => ({ name: "damage", num: 1, card: shaCard, player: mkP({}), source: p });
	ok("洗练 首刀可涨", g.filter(hurt(), p, "damageEnd") === true);
	g.content({ triggername: "damageEnd" }, hurt(), p);
	ok("洗练 涨 1 层", p.countMark("gu_grow") === 1, p.countMark("gu_grow"));
	ok("洗练 记下本回合已涨", p.countMark("gu_grow_turn") === 1, p.countMark("gu_grow_turn"));
	ok("洗练 同回合第二刀不再涨", g.filter(hurt(), p, "damageEnd") === false);
	const d = hurt();
	g.content({ triggername: "damageBegin3" }, d, p);
	ok("洗练 造伤加值 = 基础1 + 1 + 累计层数1", d.num === 3, d.num);
	ok("洗练 回合开始需要清计数", g.filter({}, p, "phaseBegin") === true);
	g.content({ triggername: "phaseBegin" }, {}, p);
	ok("洗练 回合开始清本回合计数", p.countMark("gu_grow_turn") === 0, p.countMark("gu_grow_turn"));
	ok("洗练 累计层数不随回合清零", p.countMark("gu_grow") === 1, p.countMark("gu_grow"));
	ok("洗练 新回合可再涨", g.filter(hurt(), p, "damageEnd") === true);

	const old = load("growSha", { base: 1, step: 1, max: 3 });
	const q = mkP({});
	old.content({ triggername: "damageEnd" }, hurt(), q);
	ok("鳄力 未开 oncePerTurn 时同回合可连涨", old.filter(hurt(), q, "damageEnd") === true);
}

// ---------- 四转（2.51）：首批 8 只 ----------
{
	const need = ["全力以赴蛊", "苦力蛊", "血颅蛊", "敛息蛊", "黄金舍利蛊", "东窗蛊", "鹰扬蛊", "驭狼蛊"];
	// 狼是召唤物（hidden），不进选将池、也不占「转数=技能数」
	const rank4Real = rank4.filter((e) => !e.hidden);
	ok("四转 8 只蛊 + 1 只召唤物", rank4Real.length === 8 && rank4.length === 9, `${rank4Real.length}/${rank4.length}`);
	ok("四转名单齐全", need.every((n) => rank4.some((e) => e.id === n)));
	// 全力以赴蛊、敛息蛊原著均明写三转（2.66 / 2.67 降回），不占四转档位
	const backTo3 = ["全力以赴蛊", "敛息蛊"];
	const rank4Only = rank4Real.filter((e) => !backTo3.includes(e.id));
	ok(
		"四转每只 4 血 4 技能",
		rank4Only.every((e) => e.rank === 4 && e.skills.length === 4),
		rank4Only.filter((e) => e.rank !== 4 || e.skills.length !== 4).map((e) => e.id).join("、")
	);
	const ql = rank4.find((e) => e.id === "全力以赴蛊");
	ok("全力以赴蛊 三转 3 技能（砍掉兜底「余勇」）", ql.rank === 3 && ql.skills.length === 3 && !ql.skills.some((s) => s.name === "余勇"));
	const lx = rank4.find((e) => e.id === "敛息蛊");
	ok("敛息蛊 三转 3 技能（砍掉侦察「观息」）", lx.rank === 3 && lx.skills.length === 3 && !lx.skills.some((s) => s.name === "观息"));
	const dup = [];
	const seenSkill = {};
	for (const e of rank4)
		for (const s of e.skills) {
			if (seenSkill[s.name]) dup.push(s.name);
			seenSkill[s.name] = 1;
		}
	ok("四转内部技能名不重复", !dup.length, dup.join("、"));
	ok(
		"四转每条技能都有 info",
		rank4.every((e) => [...e.skills, ...(e.extraSkills || [])].every((s) => s.info && s.info.length > 6))
	);

	// 赴死：1 血时不可发动（否则就是自杀），发动后只挂一个临时技
	const fusi = rank4[0].skills.find((s) => s.name === "赴死");
	ok("赴死 2 血可发动", fusi.code.filter({}, { hp: 2 }) === true);
	ok("赴死 1 血不可发动", fusi.code.filter({}, { hp: 1 }) === false);
	ok("赴死 发动后挂「赴死·力」", String(fusi.code.content).includes('addTempSkill("赴死·力"'));
	ok("赴死 代价是失去体力不是上限", String(fusi.code.content).includes("loseHp(1)"));

	const fsl = rank4[0].extraSkills.find((s) => s.name === "赴死·力");
	const fslObj = load("damageBonus", fsl.params);
	const fslT = { num: 1, card: { name: "sha" } };
	fslObj.content({ triggername: "damageBegin3" }, fslT, mkP());
	ok("赴死·力 杀伤害 +3（1→4）", fslT.num === 4, fslT.num);

	// 血河蟒 2.58 挪去五转，相关断言见下方「五转」块

	// extraSha：额外一刀，走手动 useCard + addCount:false（chooseToUse 版会因出杀次数被卡住）
	const es = load("extraSha", { limit: 1 });
	ok("extraSha 手动 useCard", String(es.content).includes("player.useCard("));
	ok("extraSha 不计入出杀次数", String(es.content).includes('set("addCount", false)'));
	ok("extraSha 不再走 chooseToUse", !String(es.content).includes("chooseToUse"));

	// 驭狼：真召唤走 addPlayerOL，side 手动设；退回走自定义回收，绝不 removePlayerOL
	const yulang = rank4.find((e) => e.id === "驭狼蛊");
	const yl = yulang.skills.find((s) => s.name === "驭狼");
	ok("驭狼 走 addPlayerOL 真召唤", String(yl.code.content).includes("game.addPlayerOL"));
	ok("驭狼 手动设 side", String(yl.code.content).includes("wolf.side = player.side"));
	ok("驭狼 联机禁用", String(yl.code.filter).includes("_status.connectMode"));
	ok("驭狼 无印记不可发动", yl.code.filter({}, { countMark: () => 0, storage: {} }) === false);
	ok("驭狼 有印记且无狼可发动", yl.code.filter({}, { countMark: () => 1, storage: {} }) === true);

	const xy = yulang.skills.find((s) => s.name === "蓄印");
	ok("蓄印 未满三枚可涨", xy.code.filter({}, { countMark: () => 2 }) === true);
	ok("蓄印 满三枚后不再涨", xy.code.filter({}, { countMark: () => 3 }) === false);

	const ly = yulang.skills.find((s) => s.name === "狼殒");
	ok("狼殒 拦在 dieBegin", ly.code.trigger.global === "dieBegin");
	ok("狼殒 取消死亡", String(ly.code.content).includes("trigger.cancel()"));
	ok("狼殒 不走 removePlayerOL", !String(ly.code.content).includes("removePlayerOL"));
	ok("狼殒 摸两张并返一枚印", String(ly.code.content).includes("player.draw(2)") && String(ly.code.content).includes('addMark("gu_wolfmark"'));
	const deadWolf = { name: "狼" };
	ok("狼殒 只认自家的狼", ly.code.filter({ player: deadWolf }, { storage: { gu_wolf: deadWolf } }) === true);
	ok("狼殒 别人死不触发", ly.code.filter({ player: { name: "路人" } }, { storage: { gu_wolf: deadWolf } }) === false);

	const hl = yulang.skills.find((s) => s.name === "号令");
	ok("号令 狼不在场不加次数", hl.code.mod.cardUsable({ name: "sha" }, { storage: {} }, 1) === undefined);
	ok("号令 狼在场杀次数 +1", hl.code.mod.cardUsable({ name: "sha" }, { storage: { gu_wolf: { removed: false } } }, 1) === 2);
	ok("号令 非杀不加次数", hl.code.mod.cardUsable({ name: "tao" }, { storage: { gu_wolf: { removed: false } } }, 1) === undefined);

	const wolf = rank4.find((e) => e.id === "狼");
	ok("狼 是隐藏武将", wolf.hidden === true);
	ok("狼 3 血只带扑咬", wolf.hp === 3 && wolf.skills.length === 1 && wolf.skills[0].name === "扑咬");
	ok("扑咬 不计入出杀次数", String(wolf.skills[0].code.content).includes('set("addCount", false)'));
	ok("扑咬 排除召唤者（filterTarget）", String(wolf.skills[0].code.content).includes("gu_wolf_owner"));
	ok("扑咬 排除召唤者（filter）", String(wolf.skills[0].code.filter).includes("gu_wolf_owner"));
	ok("扑咬 targetEnabled 封死召唤者", String(wolf.skills[0].code.mod.targetEnabled).includes("gu_wolf_owner"));
	const wolfTE = wolf.skills[0].code.mod.targetEnabled;
	const wolfOwnerP = { name: "宿主" };
	const wolfSelfP = { storage: { gu_wolf_owner: wolfOwnerP } };
	ok("扑咬 targetEnabled 对召唤者返回 false", wolfTE({ name: "sha" }, wolfSelfP, wolfOwnerP) === false);
	ok("扑咬 targetEnabled 对其他人放行", wolfTE({ name: "sha" }, wolfSelfP, { name: "敌人" }) === undefined);
	ok("扑咬 targetEnabled 不管非杀", wolfTE({ name: "tao" }, wolfSelfP, wolfOwnerP) === undefined);
	ok("扑咬 有敌人时排友军", String(wolf.skills[0].code.content).includes("anyEnemy"));

	// 洗练：growSha max 4 + 每回合限一次
	const xilian = rank4.find((e) => e.id === "血颅蛊").skills.find((s) => s.name === "洗练");
	ok("洗练 max=4 且每回合限一次", xilian.params.max === 4 && xilian.params.oncePerTurn === true);
	const xilianObj = load("growSha", xilian.params);
	const sl = mkP({});
	const firstSha = { num: 1, card: { name: "sha" } };
	xilianObj.content({ triggername: "damageBegin3" }, firstSha, sl);
	ok("洗练 首刀 +1（1→2）", firstSha.num === 2, firstSha.num);
	xilianObj.content({ triggername: "damageEnd" }, { num: 1, card: { name: "sha" } }, sl);
	const secondSha = { num: 1, card: { name: "sha" } };
	xilianObj.content({ triggername: "damageBegin3" }, secondSha, sl);
	ok("洗练 命中一次后 +2（1→3）", secondSha.num === 3, secondSha.num);
	ok("洗练 累计层数不随回合清零", sl.countMark("gu_grow") === 1, sl.countMark("gu_grow"));

	// 血颅：只认队友，单挑哑火（用户明确要求不加兜底）
	const xl = rank4.find((e) => e.id === "血颅蛊").skills.find((s) => s.name === "血颅");
	const noFriend = mkP({});
	noFriend.getFriends = () => [];
	ok("血颅 无队友时不可发动", xl.code.filter({}, noFriend) === false);
	const friend = mkP({});
	friend.countCards = () => 2;
	const owner = mkP({});
	owner.getFriends = () => [friend];
	ok("血颅 有队友且有牌可发动", xl.code.filter({}, owner) === true);
	ok("血颅 弃的是队友", String(xl.code.content).includes("getFriends().includes(target)"));
	ok("血颅 判定区也能弃", String(xl.code.content).includes('["j", "判定"]'));
	ok("血颅 摸弃置数+2", String(xl.code.content).includes("picked.length + 2"));

	// 血亲：队友死亡 +1 体力上限，自己/敌人死亡不给
	const xq = rank4.find((e) => e.id === "血颅蛊").skills.find((s) => s.name === "血亲");
	const deadFriend = { name: "死掉的队友", maxHp: 4 };
	const owner2 = mkP({});
	owner2.getFriends = (fn, includeDie) => (includeDie ? [deadFriend] : []);
	ok("血亲 队友死亡触发", xq.code.filter({ player: deadFriend }, owner2) === true);
	ok("血亲 敌人死亡不触发", xq.code.filter({ player: { name: "敌人" } }, owner2) === false);
	ok("血亲 自己死亡不触发", xq.code.filter({ player: owner2 }, owner2) === false);
	const owner3 = mkP({ hp: 4, maxHp: 4 });
	owner3.draw = (n) => {
		owner3.__drawn = (owner3.__drawn || 0) + n;
	};
	xq.code.content({}, { player: deadFriend }, owner3);
	ok("血亲 上限加死者上限（4→8）", owner3.maxHp === 8, owner3.maxHp);
	ok("血亲 不摸牌了", !owner3.__drawn, owner3.__drawn);
	ok("血亲 是锁定技", xq.code.forced === true);

	// 扮常：弃一类牌，直到下个回合开始挡同类
	const bc = rank4.find((e) => e.id === "敛息蛊").skills.find((s) => s.name === "扮常");
	ok("扮常 有牌可发动", bc.code.filter({}, mkP({})) === true);
	const aura = rank4.find((e) => e.id === "敛息蛊").extraSkills.find((s) => s.name === "扮常·隐");
	const banned = mkP({});
	banned.storage.gu_banchang = "basic";
	ok("扮常·隐 弃基本牌后挡【杀】", aura.code.mod.targetEnabled({ name: "sha" }, banned) === false);
	ok("扮常·隐 不挡锦囊", aura.code.mod.targetEnabled({ name: "wuzhong" }, banned) !== false);
	const unbanned = mkP({});
	ok("扮常·隐 未发动时不拦截", aura.code.mod.targetEnabled({ name: "sha" }, unbanned) !== false);

	// 金光：属性伤害 -1（nature 传数组，三种属性都覆盖）
	const jg = rank4.find((e) => e.id === "黄金舍利蛊").skills.find((s) => s.name === "金光");
	ok("金光 覆盖火冰雷", Array.isArray(jg.params.nature) && jg.params.nature.join(",") === "fire,ice,thunder");
	const jgObj = load("reduceDamage", jg.params);
	const iceEv = { num: 2, hasNature: (n) => n === "ice" };
	jgObj.content({ triggername: "damageBegin3" }, iceEv, mkP());
	ok("金光 冰伤 2→1", iceEv.num === 1, iceEv.num);
	const normalEv = { num: 2, hasNature: () => false };
	ok("金光 普通伤不触发 filter", jgObj.filter(normalEv, mkP(), "damageBegin3") === false);
	ok("金光 雷伤也认得", jgObj.filter({ hasNature: (n) => n === "thunder" }, mkP(), "damageBegin3") === true);

	// 掠空：射程 3
	const lk = rank4.find((e) => e.id === "鹰扬蛊").skills.find((s) => s.name === "掠空");
	ok("掠空 参数 range=3", lk.params.range === 3);

	// 舍利两口：都必须是限定技，且各觉醒自己
	const js = rank4.find((e) => e.id === "黄金舍利蛊").skills.find((s) => s.name === "金舍");
	const sz = rank4.find((e) => e.id === "黄金舍利蛊").skills.find((s) => s.name === "舍利子");
	ok("金舍 加 3 上限", js.params.up === 3);
	ok("金舍 是限定技", load("relicHp", js.params).limited === true);
	ok("舍利子 加 1 上限", sz.params.value === 1);
	ok("舍利子 是限定技", load("gainMaxHp", sz.params).limited === true);
}

// ---------- 五转（2.58）：血河蟒从四转挪回五转 ----------
{
	ok("五转目前只有血河蟒", rank5.length === 1 && rank5[0].id === "血河蟒");
	const mang = rank5[0];
	ok("血河蟒 是 5 转 5 血 5 技能", mang.rank === 5 && mang.skills.length === 5, `${mang.rank}/${mang.skills.length}`);
	const names5 = mang.skills.map((s) => s.name);
	ok("血河蟒 五技能名", ["血河", "蟒缠", "血债", "血鳞", "血噬"].every((n) => names5.indexOf(n) >= 0), names5.join("、"));

	// 血河：lifesteal 传 2，回 2 而不是固定的 1
	const xuehe = mang.skills.find((s) => s.name === "血河");
	ok("血河 参数 value=2", xuehe.params.value === 2);
	const xueheObj = load("lifesteal", xuehe.params);
	const hb = mkP({ hp: 2, maxHp: 5 });
	hb.recover = (n) => {
		hb.__recovered = (hb.__recovered || 0) + n;
	};
	xueheObj.content({ triggername: "damageEnd" }, { num: 1 }, hb);
	ok("血河 造成伤害后回 2 点", hb.__recovered === 2, hb.__recovered);
	ok("血河 同回合只回一次", xueheObj.filter({ num: 1 }, hb, "damageEnd") === false);

	// 血债：回复体力后摸牌，每回合封顶 2 张（清零挂 global phaseEnd，不是自己回合的 phaseBegin）
	const xuezhai = mang.skills.find((s) => s.name === "血债");
	ok("血债 是 custom 不挂模板", xuezhai.kind === "custom" && !xuezhai.template);
	ok("血债 触发时机含 global phaseEnd", xuezhai.code.trigger.player === "recoverEnd" && xuezhai.code.trigger.global === "phaseEnd", xuezhai.code.trigger);
	const xzP = mkP({});
	xzP.draw = (n) => {
		xzP.__drawn = (xzP.__drawn || 0) + n;
	};
	xuezhai.code.content({ triggername: "recoverEnd" }, { num: 1 }, xzP);
	ok("血债 回复1点摸1张", xzP.__drawn === 1, xzP.__drawn);
	xuezhai.code.content({ triggername: "recoverEnd" }, { num: 2 }, xzP);
	ok("血债 单回合封顶摸2张", xzP.__drawn === 2, xzP.__drawn);
	ok("血债 到顶后 filter 关闭", xuezhai.code.filter({ num: 1 }, xzP, "recoverEnd") === false);
	// 关键回归点：别人回合结束也要清零，否则实际是"每轮限两张"
	xuezhai.code.content({ triggername: "phaseEnd" }, {}, xzP);
	ok("血债 任一角色回合结束清零计数", xzP.countMark("gu_blooddebt") === 0, xzP.countMark("gu_blooddebt"));
	ok("血债 只在有计数时才响应 phaseEnd", xuezhai.code.filter({}, mkP({}), "phaseEnd") === false);
	ok("血河蟒 不再有逆血", !mang.skills.some((s) => s.name === "逆血"));

	// 血噬：以血为食——咬中补一张，咬在已受伤的人身上补两张
	const xueshi = mang.skills.find((s) => s.name === "血噬");
	ok("血噬 是锁定技", xueshi.code.forced === true);
	ok("血噬 走 damageEnd 而不是改伤害数值", xueshi.code.trigger.source === "damageEnd");
	const wounded = mkP({ hp: 1, maxHp: 4 });
	const healthy = mkP({ hp: 4, maxHp: 4 });
	const mang5 = mkP({});
	ok(
		"血噬 杀命中受伤角色才触发",
		xueshi.code.filter({ num: 1, card: { name: "sha" }, player: wounded }, mang5) === true &&
			xueshi.code.filter({ num: 1, card: { name: "tao" }, player: wounded }, mang5) === false
	);
	ok("血噬 不能以自己为受益对象", xueshi.code.filter({ num: 1, card: { name: "sha" }, player: mang5 }, mang5) === false);
	const xsP = mkP({});
	xsP.draw = (n) => {
		xsP.__drawn = (xsP.__drawn || 0) + n;
	};
	xueshi.code.content({ triggername: "damageEnd" }, { num: 1, card: { name: "sha" }, player: wounded }, xsP);
	ok("血噬 伤害角色已受伤摸2张", xsP.__drawn === 2, xsP.__drawn);
	xsP.__drawn = 0;
	xueshi.code.content({ triggername: "damageEnd" }, { num: 1, card: { name: "sha" }, player: healthy }, xsP);
	ok("血噬 伤害角色未受伤摸1张", xsP.__drawn === 1, xsP.__drawn);
}

// ================= 2.59 补漏三只 + 兜率花改名 =================
{
	// 兜率花：原文写作「兜率花」，仓库不再带「蛊」字
	ok("兜率花 已改名（无「蛊」字）", all.every((e) => e.id !== "兜率花蛊"));
	const dh = byId("兜率花");
	ok("兜率花 三转 3 血", dh.rank === 3, dh.rank);
	ok(
		"兜率花 三技能齐",
		dh.skills.map((x) => x.name).join("/") === "花藏/花甲/花开",
		dh.skills.map((x) => x.name)
	);

	// 火衣蛊：一转，只挡火属性
	const hy = byId("火衣蛊");
	ok("火衣蛊 一转 1 血 1 技能", hy.rank === 1 && hy.skills.length === 1, hy.rank);
	const { obj: fireCoat } = sk("火衣蛊", "火衣");
	const hf = mkP();
	ok("火衣 火伤害触发", fireCoat.filter(dmg(hf, 1, "fire"), hf, "damageBegin3") === true);
	ok("火衣 普通伤害不挡", fireCoat.filter(dmg(hf, 1, null), hf, "damageBegin3") === false);
	const fcT = dmg(hf, 2, "fire");
	await fireCoat.content(skEvt("火衣", "damageBegin3"), fcT, hf);
	ok("火衣 火伤 2→1", fcT.num === 1, fcT.num);

	// 灵涎蛊：一转，暗中疗伤——濒死时回 1，每回合限一次
	const ly = byId("灵涎蛊");
	ok("灵涎蛊 一转 1 血 1 技能", ly.rank === 1 && ly.skills.length === 1, ly.rank);
	const lingS = byId("灵涎蛊").skills[0];
	const lingxian = lingS.code;
	ok("灵涎 是 custom（不再是 emptyDraw）", lingS.kind === "custom" && !lingS.template);
	ok("灵涎 走 dying 触发", lingxian.trigger.player === "dying", lingxian.trigger);
	ok("灵涎 每回合限一次", lingxian.usable === 1, lingxian.usable);
	ok("灵涎 是锁定技", lingxian.forced === true);
	ok("灵涎 满血不触发", lingxian.filter({}, mkP({ hp: 1, maxHp: 1 })) === false);
	ok("灵涎 0 血触发", lingxian.filter({}, mkP({ hp: 0, maxHp: 1 })) === true);
	const lxP = mkP({ hp: 0, maxHp: 1 });
	lxP.recover = (n) => {
		lxP.__recovered = (lxP.__recovered || 0) + n;
	};
	await lingxian.content(skEvt("灵涎", "dying"), {}, lxP);
	ok("灵涎 濒死回 1 点", lxP.__recovered === 1, lxP.__recovered);

	// 螺旋水箭蛊：二转，水箭蛊进阶
	const lx = byId("螺旋水箭蛊");
	ok("螺旋水箭蛊 二转 2 血 2 技能", lx.rank === 2 && lx.skills.length === 2, lx.rank);
	const { obj: xuanShui } = sk("螺旋水箭蛊", "旋水");
	ok("旋水 攻击范围 +9", xuanShui.mod.attackRange(mkP(), 1) === 10, xuanShui.mod.attackRange(mkP(), 1));
	const equipped = mkP({ equip: 1 });
	ok(
		"旋水 对有装备角色伤害 +1",
		xuanShui.filter({ card: { name: "sha" }, player: equipped }, mkP(), "damageBegin3") === true
	);
	const xT = { num: 1, card: { name: "sha" }, player: equipped };
	xuanShui.content({ triggername: "damageBegin3" }, xT, mkP());
	ok("旋水 伤害 1→2", xT.num === 2, xT.num);
	const { obj: guanLiu } = sk("螺旋水箭蛊", "贯流");
	const glP = mkP({ draw: true });
	await guanLiu.content(skEvt("贯流", "damageEnd"), { num: 1, card: { name: "sha" } }, glP);
	ok("贯流 杀命中后摸 1 张", glP.__drawn === 1, glP.__drawn);
}

// ================= 2.73 苦力蛊按原文重做 + 大蜥屋蛊〖屋重〗反向 =================
{
	// 苦力蛊：卷三「身体越是受伤，力量便越强的四转苦力蛊」
	const kl = rank4.find((e) => e.id === "苦力蛊");
	ok("苦力蛊 四转 4 技能", kl.rank === 4 && kl.skills.length === 4, `${kl.rank}/${kl.skills.length}`);
	ok("苦力蛊 四技能名", kl.skills.map((s) => s.name).join("/") === "苦力/死磕/苦役/绵长", kl.skills.map((s) => s.name));
	ok("苦力蛊 旧〖耐战〗已移除", !kl.skills.some((s) => s.name === "耐战"));

	// 〖苦力〗：已损体力换杀伤害，封顶 +2
	const kuli = kl.skills.find((s) => s.name === "苦力");
	ok("苦力 是 custom", kuli.kind === "custom" && !kuli.template);
	ok("苦力 走 source damageBegin3", kuli.code.trigger.source === "damageBegin3", kuli.code.trigger);
	ok("苦力 是锁定技", kuli.code.forced === true);
	const full = mkP({ hp: 4, maxHp: 4 });
	const hurt1 = mkP({ hp: 3, maxHp: 4 });
	const hurt3 = mkP({ hp: 1, maxHp: 4 });
	ok("苦力 满血不触发", kuli.code.filter(dmg(full), full, "damageBegin3") === false);
	ok("苦力 掉 1 血触发", kuli.code.filter(dmg(hurt1), hurt1, "damageBegin3") === true);
	const tk1 = { num: 1, card: { name: "sha" } };
	kuli.code.content(skEvt("苦力", "damageBegin3"), tk1, hurt1);
	ok("苦力 掉 1 血 伤害 1→2", tk1.num === 2, tk1.num);
	const tk3 = { num: 1, card: { name: "sha" } };
	kuli.code.content(skEvt("苦力", "damageBegin3"), tk3, hurt3);
	ok("苦力 掉 3 血封顶 +2", tk3.num === 3, tk3.num);
	ok("苦力 非【杀】不加伤", kuli.code.filter({ num: 1, card: { name: "juedou" } }, hurt1, "damageBegin3") === false);

	// 〖死磕〗：受伤后来源须弃一张牌，不弃则自己摸一张
	const sike = kl.skills.find((s) => s.name === "死磕");
	ok("死磕 是 custom 走 damageEnd", sike.kind === "custom" && sike.code.trigger.player === "damageEnd", sike.code.trigger);
	const src = mkP({ cards: 1 });
	const klP = mkP({});
	await sike.code.content(skEvt("死磕", "damageEnd"), { source: src, num: 1 }, klP);
	ok("死磕 来源弃 1 张", src.__discarded === 1, src.__discarded);
	ok("死磕 来源弃了就不摸牌", !klP.__drawn, klP.__drawn);
	const src2 = mkP({ cards: 1, discard: false });
	const klP2 = mkP({});
	await sike.code.content(skEvt("死磕", "damageEnd"), { source: src2, num: 1 }, klP2);
	ok("死磕 来源不弃则摸 1 张", klP2.__drawn === 1, klP2.__drawn);
	const klP3 = mkP({});
	await sike.code.content(skEvt("死磕", "damageEnd"), { source: mkP({ cards: 0 }), num: 1 }, klP3);
	ok("死磕 来源无牌直接摸", klP3.__drawn === 1, klP3.__drawn);
	const klP4 = mkP({});
	await sike.code.content(skEvt("死磕", "damageEnd"), { source: null, num: 1 }, klP4);
	ok("死磕 无来源也摸 1 张", klP4.__drawn === 1, klP4.__drawn);

	// 〖苦役〗：回合结束若已受伤摸一张
	const kuyi = kl.skills.find((s) => s.name === "苦役");
	ok("苦役 是 custom 走 phaseEnd", kuyi.kind === "custom" && kuyi.code.trigger.player === "phaseEnd");
	ok("苦役 已受伤触发", kuyi.code.filter({}, mkP({ hp: 2, maxHp: 4 })) === true);
	ok("苦役 满血不触发", kuyi.code.filter({}, mkP({ hp: 3, maxHp: 3 })) === false);
	const kp = mkP({ hp: 2, maxHp: 4 });
	await kuyi.code.content(skEvt("苦役", "phaseEnd"), {}, kp);
	ok("苦役 摸 1 张", kp.__drawn === 1, kp.__drawn);

	// 大蜥屋蛊〖屋重〗：由「别人更难够到你」反转为「谁都能贴上来」
	const dxy = rank3.find((e) => e.id === "大蜥屋蛊");
	const wz = dxy.skills.find((s) => s.name === "屋重");
	ok("屋重 参数已反转为 -1", wz.params.value === -1, wz.params.value);
	const wzObj = load("guardOthers", { ...wz.params, __name: "屋重" });
	ok("屋重 其他角色到你距离 -1", wzObj.mod.globalTo({}, {}, 2) === 1, wzObj.mod.globalTo({}, {}, 2));
	ok("屋重 info 写明减距离", /距离-1/.test(wz.info), wz.info);
}

// ================= 2.74 鳄力蛊改成养成型（鳄肉喂养，养满一鳄之力） =================
{
	const el = mass.find((e) => e.id === "鳄力蛊");
	ok("鳄力蛊 仍是二转 2 技能", el.rank === 2 && el.skills.length === 2, `${el.rank}/${el.skills.length}`);
	const ey = el.skills.find((s) => s.name === "鳄力");
	ok("鳄力 是 custom，不再走 growSha 滚雪球", ey.kind === "custom" && !ey.template);
	ok(
		"鳄力 双触发（准备阶段 + 造伤）",
		ey.code.trigger.player === "phaseZhunbeiBegin" && ey.code.trigger.source === "damageBegin3",
		ey.code.trigger
	);
	ok("鳄力 是锁定技", ey.code.forced === true);

	const p0 = mkP({ cards: 2 });
	ok("鳄力 无标记时可喂养", ey.code.filter({}, p0, "phaseZhunbeiBegin") === true);
	await ey.code.content({ triggername: "phaseZhunbeiBegin" }, {}, p0);
	ok("鳄力 喂养后得 1 枚「鳄力」", p0.countMark("gu_eli") === 1, p0.countMark("gu_eli"));
	ok("鳄力 喂养要弃一张手牌", p0.__discarded === 1, p0.__discarded);
	await ey.code.content({ triggername: "phaseZhunbeiBegin" }, {}, p0);
	ok("鳄力 第二回合养满 2 枚", p0.countMark("gu_eli") === 2, p0.countMark("gu_eli"));
	ok("鳄力 满 2 枚不再询问", ey.code.filter({}, p0, "phaseZhunbeiBegin") === false);
	ok("鳄力 无手牌不能喂养", ey.code.filter({}, mkP({ cards: 0 }), "phaseZhunbeiBegin") === false);

	// 伤害：未养/1 枚 +1，养满 2 枚 +2（「一鳄之力」是固定量，不靠打人涨）
	const pA = mkP({});
	const tA = { num: 1, card: { name: "sha" } };
	ey.code.content({ triggername: "damageBegin3" }, tA, pA);
	ok("鳄力 未养 杀伤害 1→2", tA.num === 2, tA.num);
	pA.addMark("gu_eli", 2, false);
	const tB = { num: 1, card: { name: "sha" } };
	ey.code.content({ triggername: "damageBegin3" }, tB, pA);
	ok("鳄力 养满 杀伤害 1→3", tB.num === 3, tB.num);
	ok("鳄力 非【杀】不加伤", ey.code.filter({ card: { name: "juedou" } }, pA, "damageBegin3") === false);

	const yh = el.skills.find((s) => s.name === "咬合");
	ok("咬合 仍走 pickOnHit（鳄力在于咬合，未动）", yh.kind === "template" && yh.template === "pickOnHit");
}

// ================= 2.75 影殇蛊改成伤害链接（单向、距离 1、身死照传） =================
{
	const ys = rank2.find((e) => e.id === "影殇蛊");
	ok("影殇蛊 仍是二转 2 技能", ys.rank === 2 && ys.skills.length === 2, `${ys.rank}/${ys.skills.length}`);
	const ysh = ys.skills.find((s) => s.name === "影殇");
	const syj = ys.skills.find((s) => s.name === "殇及");
	ok("影殇 是 custom，不再走 reflectDiscard 拆牌", ysh.kind === "custom" && !ysh.template);
	ok("影殇蛊 已无自拟的〖影遁〗", !ys.skills.some((s) => s.name === "影遁"));
	ok(
		"影殇 触发含 gameStart / phaseEnd / damageEnd",
		ysh.code.trigger.global.includes("gameStart") &&
			ysh.code.trigger.global.includes("phaseEnd") &&
			ysh.code.trigger.player === "damageEnd",
		ysh.code.trigger
	);
	ok("影殇 是锁定技", ysh.code.forced === true);

	// 开局选「影」：只有距离 1 的其他角色合法
	const p = mkP({ name: "我" });
	const near = mkP({ name: "近" });
	const far = mkP({ name: "远" });
	p.dist = { 近: 1, 远: 2 };
	game.players = [p, near, far];
	ok("影殇 开局可触发（有距离1的角色）", ysh.code.filter({}, p, "gameStart") === true);
	const onlyFar = mkP({ name: "孤立" });
	onlyFar.dist = { 近: 2, 远: 3 };
	game.players = [onlyFar, near, far];
	ok("影殇 附近没人时不触发", ysh.code.filter({}, onlyFar, "gameStart") === false);
	game.players = [];

	// 受伤后「影」失去 1 点体力，同一轮只传一次
	p.storage.gu_ying = near;
	near.hp = 2;
	ok("影殇 受伤后触发", ysh.code.filter({}, p, "damageEnd") === true);
	await ysh.code.content({ triggername: "damageEnd" }, { num: 1 }, p);
	ok("影殇 影失去 1 点体力", near.hp === 1, near.hp);
	ok("影殇 本轮传过后 filter 关掉", ysh.code.filter({}, p, "damageEnd") === false);
	ok("影殇 回合结束需要清计数", ysh.code.filter({}, p, "phaseEnd") === true);
	await ysh.code.content({ triggername: "phaseEnd" }, {}, p);
	ok("影殇 计数已清零", p.countMark("gu_yingshang") === 0, p.countMark("gu_yingshang"));
	ok("影殇 新回合可再传", ysh.code.filter({}, p, "damageEnd") === true);

	// 影阵亡后链接失效
	near.alive = false;
	ok("影殇 影阵亡后不再传", ysh.code.filter({}, p, "damageEnd") === false);

	// 身死传递（熊姜身死，伤势顺着影子传给白凝冰）
	const p2 = mkP({ name: "我2" });
	const y2 = mkP({ name: "影2" });
	p2.storage.gu_ying = y2;
	y2.hp = 3;
	ok("殇及 影活着才触发", syj.code.filter({}, p2) === true);
	await syj.code.content({ triggername: "die" }, {}, p2);
	ok("殇及 影失去 2 点体力", y2.hp === 1, y2.hp);
	y2.alive = false;
	ok("殇及 影已死不触发", syj.code.filter({}, p2) === false);
}

// ---------- 结果 ----------
const total = pass + fails.length;
if (fails.length) {
	console.log("FAIL " + fails.length + "/" + total);
	for (const f of fails) console.log("  ✗ " + f);
	process.exitCode = 1;
} else {
	console.log("PASS " + total + "/" + total + " — 二转防御系六技能全部通过");
}
