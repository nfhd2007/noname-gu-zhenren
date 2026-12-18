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
import { entries as rank2 } from "../src/data/rank2.mjs";
import { entries as rank3 } from "../src/data/rank3.mjs";

// ---------- mock ----------
const get = {
	prompt2: () => "prompt",
	value: () => 5,
	translation: (x) => (typeof x === "string" ? x : "[某角色]"),
	name: (c) => (c && c.name) || "sha",
	color: () => "red",
};
const game = { hasPlayer: () => true };
const ui = {};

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
		maxHp: 3,
		alive: opt.alive ?? true,
		__answer: opt.discard ?? true,
		__storage: {},
		__discarded: 0,
		countCards: () => cards.length,
		countDiscardableCards: () => cards.length,
		hasDiscardableCards: () => cards.length > 0,
		isAlive: () => p.alive,
		isDamaged: () => p.hp < p.maxHp,
		chooseToDiscard: (arg) => {
			// 新写法传的是对象；旧写法是 (prompt, num, position)。两种都记下来方便断言
			p.__lastArgs = arg;
			const self = {
				set() {
					return self;
				},
				forResult: async () => {
					if (!p.__answer || !cards.length) return { bool: false, cards: [] };
					const taken = [cards.shift()];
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
		recover: () => {
			p.hp++;
		},
		judge: () => ({ forResult: async () => ({ judge: 1 }) }),
		draw: () => {},
		damage: () => {},
		skip: () => {},
		addSkill: (s) => {
			p.__skills = p.__skills || [];
			if (!p.__skills.includes(s)) p.__skills.push(s);
		},
		hasSkill: (s) => !!(p.__skills && p.__skills.includes(s)),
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
const all = [...rank2, ...rank3];
const byId = (id) => {
	const e = all.find((x) => x.id === id);
	if (!e) throw new Error("找不到武将：" + id);
	return e;
};
const sk = (id, name) => {
	const s = byId(id).skills.find((x) => x.name === name);
	if (!s) throw new Error("找不到技能：" + id + "/" + name);
	return { s, obj: load(s.template, s.params) };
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
			const shaped = obj && (obj.trigger || obj.mod || obj.enable || obj.viewAs);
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

// ---------- 结果 ----------
const total = pass + fails.length;
if (fails.length) {
	console.log("FAIL " + fails.length + "/" + total);
	for (const f of fails) console.log("  ✗ " + f);
	process.exitCode = 1;
} else {
	console.log("PASS " + total + "/" + total + " — 二转防御系六技能全部通过");
}
