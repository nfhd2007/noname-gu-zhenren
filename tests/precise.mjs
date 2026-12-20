// tests/precise.mjs —— 三转 16 只未验蛊虫的「数值级」精确断言
//
// 与另外两套测试分工：
//   tests/live.mjs    结构层：技能挂没挂、参数对不对、注册齐不齐
//   tests/auto.mjs    交互层：需要弹窗选目标/选牌的技能能不能跑到尾
//   tests/precise.mjs 数值层：发动后体力、伤害数、标记、手牌上限、距离到底变了多少
//
// 关键设计：这一类技能绝大多数是「触发/修正」型，不依赖主循环推进事件队列，
// 所以可以直接拿一个探针对象当 player，手工构造 event/trigger 调 filter+content，
// 或者直接调 mod。全程不碰真实玩家、不碰 UI、不改 game 状态，跑多少次都不会干扰对局。
//
// 运行：node tests/cdp.mjs -f tests/precise.mjs
(async () => {
	const { lib } = await import("/noname/library/index.js");
	const { game } = await import("/noname/game/index.js");

	let pass = 0;
	let fail = 0;
	const R = [];
	const ok = (title, cond, extra) => {
		if (cond) {
			pass++;
			R.push("  PASS " + title);
		} else {
			fail++;
			R.push("  FAIL " + title + (extra === undefined ? "" : " → 实际 " + JSON.stringify(extra)));
		}
	};

	// ── 探针：只实现技能代码真正会读会写的那几个成员 ──────────────────────
	const mk = (o = {}) => {
		const p = {
			name: o.name || "探针",
			hp: o.hp === undefined ? 4 : o.hp,
			maxHp: o.maxHp === undefined ? 4 : o.maxHp,
			hand: o.hand === undefined ? 2 : o.hand,
			equip: o.equip === undefined ? 0 : o.equip,
			dist: o.dist === undefined ? 1 : o.dist,
			hist: o.hist || [],
			targets: o.targets || [],
			marks: {},
			storage: {},
			awakenedSkills: [],
			disabledSkills: {},
			log: [],
			skipList: [],
			turnedOver: false,
			alive: true,
			poisonImmune: !!o.poisonImmune,
			countCards(pos) {
				if (pos === "h") return this.hand;
				if (pos === "e") return this.equip;
				if (pos === "he" || pos === "eh") return this.hand + this.equip;
				return 0;
			},
			countMark(k) {
				return this.marks[k] || 0;
			},
			hasMark(k) {
				return this.countMark(k) > 0;
			},
			addMark(k, n) {
				this.marks[k] = (this.marks[k] || 0) + (n === undefined ? 1 : n);
				this.log.push("addMark:" + k);
			},
			setMark(k, n) {
				this.marks[k] = n;
				this.log.push("setMark:" + k + "=" + n);
			},
			removeMark(k, n) {
				this.marks[k] = Math.max(0, (this.marks[k] || 0) - (n === undefined ? 1 : n));
				this.log.push("removeMark:" + k);
			},
			markSkill(k) {
				this.log.push("markSkill:" + k);
			},
			unmarkSkill(k) {
				this.log.push("unmarkSkill:" + k);
			},
			hasSkillTag(tag) {
				return tag === "guPoisonImmune" ? this.poisonImmune : false;
			},
			awakenSkill(name) {
				if (!this.awakenedSkills.includes(name)) this.awakenedSkills.push(name);
				// 贴近真实：awakenSkill 内部就是 disableSkill(name + "_awake", name)
				this.disableSkill(name + "_awake", name);
				this.log.push("awaken:" + name);
			},
			disableSkill(reason, name) {
				// 真实签名 disableSkill(原因, 目标技能)；只传一个参数时函数空转
				const key = typeof name === "string" ? name : reason;
				this.disabledSkills[key] = this.disabledSkills[key] || [];
				if (!this.disabledSkills[key].includes(reason)) this.disabledSkills[key].push(reason);
				this.log.push("disable:" + key);
			},
			enableSkill(name) {
				delete this.disabledSkills[name];
				this.log.push("enable:" + name);
			},
			gainMaxHp(n = 1) {
				this.maxHp += n;
				this.log.push("gainMaxHp:" + n);
			},
			recover(n = 1) {
				this.hp = Math.min(this.maxHp, this.hp + n);
				this.log.push("recover:" + n);
			},
			isDamaged() {
				return this.hp < this.maxHp;
			},
			isAlive() {
				return this.alive;
			},
			isTurnedOver() {
				return this.turnedOver;
			},
			turnOver() {
				this.turnedOver = !this.turnedOver;
				this.log.push("turnOver");
			},
			skip(k) {
				this.skipList.push(k);
				this.log.push("skip:" + k);
			},
			getHistory(key, fn) {
				return fn ? this.hist.filter(fn) : this.hist;
			},
			distanceTo(other) {
				return other && other.dist !== undefined ? other.dist : 1;
			},
			recover(n = 1) {
				this.hp = Math.min(this.maxHp, this.hp + n);
				this.log.push("recover:" + n);
				return Promise.resolve();
			},
			loseHp(n = 1) {
				this.hp -= n;
				this.log.push("loseHp:" + n);
				return Promise.resolve();
			},
			loseMaxHp(n = 1) {
				this.maxHp -= n;
				this.log.push("loseMaxHp:" + n);
				return Promise.resolve();
			},
			gainMaxHp(n = 1) {
				this.maxHp += n;
				return Promise.resolve();
			},
			draw(n = 1) {
				this.hand += n;
				this.log.push("draw:" + n);
				return Promise.resolve();
			},
			damage(n) {
				this.hp -= n;
				this.log.push("damage:" + n);
				return Promise.resolve();
			},
			discard(cards) {
				const n = Array.isArray(cards) ? cards.length : 1;
				this.hand = Math.max(0, this.hand - n);
				this.log.push("discard:" + n);
				return Promise.resolve();
			},
			discardPlayerCard(opt) {
				this.log.push("discardPlayerCard:" + (opt && opt.position));
				return Promise.resolve();
			},
			chooseToDiscard(pos) {
				this.log.push("chooseToDiscard:" + (typeof pos === "string" ? pos : ""));
				return { forResult: () => Promise.resolve({ bool: true }) };
			},
			chooseCard() {
				return { forResult: () => Promise.resolve({ bool: true, cards: [{ name: "sha" }, { name: "shan" }] }) };
			},
			chooseTarget() {
				return { forResult: () => Promise.resolve({ bool: true, targets: this.targets || [] }) };
			},
			setStorage(k, v) {
				this.storage[k] = v;
				this.log.push("setStorage:" + k);
			},
			getStorage(k, d) {
				return this.storage[k] === undefined ? d : this.storage[k];
			},
			chooseToUse() {
				return { forResult: () => Promise.resolve({ bool: true }) };
			},
		};
		return p;
	};

	// 技能事件：阶段名看 triggername，伤害数值挂在 trigger 上
	const ev = (tn, p, extra = {}) => ({ name: tn, skill: "t", player: p, triggername: tn, ...extra });
	const dmg = (num, o = {}) => ({
		num,
		player: o.target,
		source: o.source || null,
		card: o.card || null,
		hasNature: o.hasNature || (() => false),
	});
	const run = async (sn, tn, trigger, p) => {
		const s = lib.skill[sn];
		await s.content(ev(tn, p), trigger, p);
	};

	// ===== 雪球蛊：冰杀 / 冰封跳阶段 / 冰伤 -1 =====
	{
		const sHa = lib.skill["雪球"];
		ok("雪球 出牌阶段限一次", sHa.usable === 1);
		ok("雪球 当冰属性【杀】", sHa.viewAs && sHa.viewAs.name === "sha" && sHa.viewAs.nature === "ice");
		ok("雪球 无手牌不可用（position 限手牌）", sHa.position === "h");

		const P = mk();
		const T = mk();
		const s = lib.skill["冰封"];
		const t = dmg(1, { target: T, source: P, hasNature: (n) => n === "ice" });
		ok("冰封 filter 认冰伤", s.filter(t, P, "damageEnd") === true);
		await run("冰封", "damageEnd", t, P);
		ok("冰封 目标挂 gu_freeze", T.countMark("gu_freeze") === 1);
		ok("冰封 目标跳过下个出牌阶段", T.skipList.includes("phaseUse"));
		const t2 = dmg(1, { target: mk(), source: P, hasNature: () => false });
		ok("冰封 普通伤害不触发", s.filter(t2, P, "damageEnd") === false);

		const S2 = lib.skill["凝霜"];
		const a = dmg(2, { target: P, hasNature: (n) => n === "ice" });
		ok("凝霜 filter 认冰伤", S2.filter(a, P, "damageBegin3") === true);
		await run("凝霜", "damageBegin3", a, P);
		ok("凝霜 冰伤 2→1", a.num === 1, a.num);
		const b = dmg(2, { target: P, hasNature: () => false });
		ok("凝霜 普通伤害不减", S2.filter(b, P, "damageBegin3") === false);
	}

	// ===== 天蓬蛊：普伤 -1 / 别人到你 +1 距离 / 手牌上限 -1 =====
	{
		const P = mk();
		const a = dmg(3, { target: P, hasNature: () => false });
		ok("天蓬 filter 只认普通伤害", lib.skill["天蓬"].filter(a, P, "damageBegin3") === true);
		await run("天蓬", "damageBegin3", a, P);
		ok("天蓬 普伤 3→2", a.num === 2, a.num);
		const b = dmg(3, { target: P, hasNature: (n) => (n ? n === "fire" : true) });
		ok("天蓬 火伤不触发", lib.skill["天蓬"].filter(b, P, "damageBegin3") === false);
		ok("水甲 别人到你距离 2→3", lib.skill["水甲"].mod.globalTo(mk(), P, 2) === 3);
		ok("蓬身 手牌上限 5→4", lib.skill["蓬身"].mod.maxHandcard(P, 5) === 4);
	}

	// ===== 七香酒虫：弃1摸2 / 杀伤害+1 / 未动手摸1 =====
	{
		const P = mk({ hand: 2 });
		const s = lib.skill["七香"];
		ok("七香 有手牌可发动", s.filter({}, P) === true);
		await run("七香", "phaseUse", { player: P }, P);
		ok("七香 要求弃1张手牌", P.log.includes("chooseToDiscard:h"));
		ok("七香 摸2张", P.log.includes("draw:2"));
		ok("七香 无手牌不可发动", s.filter({}, mk({ hand: 0 })) === false);

		const t = dmg(1, { card: { name: "sha" } });
		ok("凝元 filter 认【杀】", lib.skill["凝元"].filter(t, P, "damageBegin3") === true);
		await run("凝元", "damageBegin3", t, P);
		ok("凝元 杀伤害 1→2", t.num === 2, t.num);

		const Q = mk({ hist: [] });
		ok("酒香 本回合未造成伤害可发动", lib.skill["酒香"].filter({}, Q, "phaseEnd") === true);
		await run("酒香", "phaseEnd", { player: Q }, Q);
		ok("酒香 摸1张", Q.log.includes("draw:1"));
		const Q2 = mk({ hist: [{ num: 1 }] });
		ok("酒香 已造成伤害不发动", lib.skill["酒香"].filter({}, Q2, "phaseEnd") === false);
	}

	// ===== 力气蛊：杀伤害+1 / 伤害后弃目标牌 / 弃2摸2 =====
	{
		const P = mk({ hand: 2 });
		const t = dmg(1, { card: { name: "sha" } });
		await run("力气", "damageBegin3", t, P);
		ok("力气 杀伤害 1→2", t.num === 2, t.num);

		const T = mk({ hand: 2 });
		const de = dmg(1, { target: T, source: P });
		ok("气散 伤害后 filter", lib.skill["气散"].filter(de, P) === true);
		await run("气散", "damageEnd", de, P);
		ok("气散 弃受伤角色一张（手牌/装备区）", P.log.includes("discardPlayerCard:he"));
		const de0 = dmg(1, { target: mk({ hand: 0, equip: 0 }), source: P });
		ok("气散 目标无牌不触发", lib.skill["气散"].filter(de0, P) === false);

		const s = lib.skill["借力"];
		ok("借力 两张手牌可发动", s.filter({}, mk({ hand: 2 })) === true);
		ok("借力 一张手牌不可发动", s.filter({}, mk({ hand: 1 })) === false);
		const P2 = mk({ hand: 2 });
		await run("借力", "phaseUse", { player: P2 }, P2);
		ok("借力 要求弃2张手牌", P2.log.includes("chooseToDiscard:h"));
		ok("借力 摸2张", P2.log.includes("draw:2"));
	}

	// ===== 三星洞：距离+1 / 置牌攒上限（最多3） / 手牌上限-1 =====
	{
		const P = mk({ hand: 2 });
		ok("洞天 别人到你距离 2→3", lib.skill["洞天"].mod.globalTo(mk(), P, 2) === 3);
		const s = lib.skill["三层"];
		ok("三层 有手牌且未满可发动", s.filter({ player: P }, P) === true);
		await run("三层", "phaseEnd", { player: P }, P);
		ok("三层 置2张 → gu_store=2", P.countMark("gu_store") === 2, P.countMark("gu_store"));
		ok("三层 手牌上限吃 gu_store（4→6）", s.mod.maxHandcard(P, 4) === 6);
		P.marks.gu_store = 3;
		ok("三层 满3后不可再发动", s.filter({ player: P }, P) === false);
		ok("屋窄 手牌上限 5→4", lib.skill["屋窄"].mod.maxHandcard(mk(), 5) === 4);
	}

	// ===== 大蜥屋蛊：手牌多于体力再多减 / 上限+2 / 距离+1 =====
	{
		const A = mk({ hp: 2, hand: 3 });
		const a = dmg(3, { target: A });
		await run("蜥甲", "damageBegin3", a, A);
		ok("蜥甲 手牌3>体力2 伤害 3→1（-2）", a.num === 1, a.num);
		const B = mk({ hp: 2, hand: 1 });
		const b = dmg(3, { target: B });
		await run("蜥甲", "damageBegin3", b, B);
		ok("蜥甲 手牌1≤体力2 伤害 3→2（-1）", b.num === 2, b.num);
		ok("藏身 手牌上限 5→7", lib.skill["藏身"].mod.maxHandcard(mk(), 5) === 7);
		ok("屋重 别人到你距离 2→3", lib.skill["屋重"].mod.globalTo(mk(), mk(), 2) === 3);
	}

	// ===== 剑影蛊：范围+1、有装备目标+1伤 / 杀命中摸1 / 首杀+1且限1张 =====
	{
		const P = mk();
		const s = lib.skill["剑影"];
		ok("剑影 攻击范围 1→2", s.mod.attackRange(P, 1) === 2);
		const T = mk({ equip: 1 });
		const t = dmg(1, { target: T, source: P, card: { name: "sha" } });
		ok("剑影 filter 认「杀 + 目标有装备」", s.filter(t, P) === true);
		await run("剑影", "damageBegin3", t, P);
		ok("剑影 有装备目标伤害 1→2", t.num === 2, t.num);
		const t0 = dmg(1, { target: mk({ equip: 0 }), source: P, card: { name: "sha" } });
		ok("剑影 目标无装备不加伤", s.filter(t0, P) === false);

		const de = dmg(1, { target: mk(), source: P, card: { name: "sha" } });
		ok("影击 filter 认【杀】伤害", lib.skill["影击"].filter(de, P, "damageEnd") === true);
		await run("影击", "damageEnd", de, P);
		ok("影击 摸1张", P.log.includes("draw:1"));

		const t3 = dmg(1, { card: { name: "sha" } });
		await run("剑罡", "damageBegin3", t3, P);
		ok("剑罡 首杀伤害 1→2", t3.num === 2, t3.num);
		ok("剑罡 每回合【杀】可用数压到 1", lib.skill["剑罡"].mod.cardUsable({ name: "sha" }, P, 5) === 1);
	}

	// ===== 鹰翼蛊：距离-1（受伤失效） / 手牌当杀 / 每回合首伤-1 =====
	{
		const s = lib.skill["鹰翼"];
		ok("鹰翼 未受伤 距离 2→1", s.mod.globalFrom(mk(), mk(), 2) === 1);
		const hurt = mk();
		hurt.marks.gu_winghurt = 1;
		ok("鹰翼 受伤后距离修正失效（2→2）", s.mod.globalFrom(hurt, mk(), 2) === 2);

		const s2 = lib.skill["俯冲"];
		ok("俯冲 出牌阶段限一次", s2.usable === 1);
		ok("俯冲 有手牌可发动", s2.filter({}, mk({ hand: 1 })) === true);
		ok("俯冲 无手牌不可发动", s2.filter({}, mk({ hand: 0 })) === false);

		const P = mk();
		const s3 = lib.skill["乘风"];
		const a = dmg(2, { target: P });
		ok("乘风 首伤 filter", s3.filter(a, P, "damageBegin3") === true);
		await run("乘风", "damageBegin3", a, P);
		ok("乘风 首伤 2→1", a.num === 1, a.num);
		ok("乘风 记录本回合已挡", P.countMark("gu_yingyi") === 1);
		const b = dmg(2, { target: P });
		ok("乘风 同回合第二次不再减伤", s3.filter(b, P, "damageBegin3") === false);
		const de = dmg(1, { target: P, source: mk() });
		await run("乘风", "damageEnd", de, P);
		ok("乘风 受伤后挂 gu_winghurt（供鹰翼失效）", P.countMark("gu_winghurt") === 1);
	}

	// ===== 钢筋蛊：首伤-1 / 上限+1 / 到别人距离+1 =====
	{
		const P = mk();
		const s = lib.skill["钢筋"];
		const a = dmg(2, { target: P });
		ok("钢筋 首伤 filter", s.filter(a, P, "damageBegin3") === true);
		await run("钢筋", "damageBegin3", a, P);
		ok("钢筋 首伤 2→1", a.num === 1, a.num);
		ok("钢筋 记录本回合已挡", P.countMark("gu_gangjin") === 1);
		const b = dmg(2, { target: P });
		ok("钢筋 同回合第二次不减伤", s.filter(b, P, "damageBegin3") === false);
		ok("硬骨 手牌上限 5→6", lib.skill["硬骨"].mod.maxHandcard(mk(), 5) === 6);
		ok("僵直 到别人距离 2→3", lib.skill["僵直"].mod.globalFrom(mk(), mk(), 2) === 3);
	}

	// ===== 丹火蛊：火杀 / 摸2 / 杀伤害+1 =====
	{
		const sHa = lib.skill["丹火"];
		ok("丹火 当火属性【杀】", sHa.viewAs && sHa.viewAs.name === "sha" && sHa.viewAs.nature === "fire");
		ok("丹火 出牌阶段限一次", sHa.usable === 1);
		const P = mk({ hand: 2 });
		const s = lib.skill["炼丹"];
		ok("炼丹 无代价可发动", s.filter({}, P) === true);
		await run("炼丹", "phaseUse", { player: P }, P);
		ok("炼丹 摸2张", P.log.includes("draw:2"));
		const t = dmg(1, { card: { name: "sha" } });
		await run("火毒", "damageBegin3", t, P);
		ok("火毒 杀伤害 1→2", t.num === 2, t.num);
	}

	// ===== 骨刺蛊：范围+9 / 命中挑牌 / 属性伤害+1 =====
	{
		const P = mk();
		const s = lib.skill["骨刺"];
		ok("骨刺 攻击范围 1→2（贴档，不再无限）", s.mod.attackRange(P, 1) === 2);
		const t = dmg(2, { target: mk({ equip: 1 }), source: P, card: { name: "sha" } });
		ok("骨刺 filter 认「杀 + 目标有装备」", s.filter(t, P) === true);
		await run("骨刺", "damageBegin3", t, P);
		ok("骨刺 伤害不增（value=0）", t.num === 2, t.num);

		const T = mk({ hand: 3 });
		const de = { num: 1, player: T, card: { name: "sha" } };
		ok("穿刺 filter（目标手牌多于你）", lib.skill["穿刺"].filter(de, mk({ hand: 0 })) === true);
		await run("穿刺", "damageEnd", de, P);
		ok("穿刺 弃目标一张手牌", P.log.includes("discardPlayerCard:h"));
		const de2 = { num: 1, player: mk({ hand: 1 }), card: { name: "sha" } };
		ok("穿刺 目标手牌不多则不触发", lib.skill["穿刺"].filter(de2, mk({ hand: 3 })) === false);

		const nat = dmg(2, { target: P, hasNature: () => true });
		await run("骨脆", "damageBegin3", nat, P);
		ok("骨脆 属性伤害 2→3", nat.num === 3, nat.num);
		const nor = dmg(2, { target: P, hasNature: () => false });
		await run("骨脆", "damageBegin3", nor, P);
		ok("骨脆 普通伤害不增（penalty=0）", nor.num === 2, nor.num);
	}

	// ===== P0 射程压档（2.31）：骨枪 / 旋枪 / 芒刺 / 月痕 / 铁骨 =====
	{
		// 骨枪蛊（一转）：只加范围，不再加伤
		const sp = lib.skill["骨枪"];
		ok("骨枪 攻击范围 1→3（不再是+9）", sp.mod.attackRange(mk(), 1) === 3, sp.mod.attackRange(mk(), 1));
		ok("骨枪 已无伤害 trigger（不再+1）", !sp.trigger);

		// 螺旋骨枪蛊（二转）：范围+4、有装备+1
		const s2 = lib.skill["旋枪"];
		ok("旋枪 攻击范围 1→5（不再是+9）", s2.mod.attackRange(mk(), 1) === 5, s2.mod.attackRange(mk(), 1));
		const P2 = mk();
		const t2 = dmg(2, { target: mk({ equip: 1 }), source: P2, card: { name: "sha" } });
		await run("旋枪", "damageBegin3", t2, P2);
		ok("旋枪 有装备 2→3（+1 不再是+2）", t2.num === 3, t2.num);
		const t2b = dmg(2, { target: mk({ equip: 0 }), source: P2, card: { name: "sha" } });
		ok("旋枪 filter 不认无装备目标（故不加伤）", s2.filter(t2b, P2, "damageBegin3") === false);

		// 月芒蛊（二转）：范围+4、有装备+1
		const s3 = lib.skill["芒刺"];
		ok("芒刺 攻击范围 1→10（远档：无距离）", s3.mod.attackRange(mk(), 1) === 10, s3.mod.attackRange(mk(), 1));
		const P3 = mk();
		const t3 = dmg(2, { target: mk({ equip: 1 }), source: P3, card: { name: "sha" } });
		await run("芒刺", "damageBegin3", t3, P3);
		ok("芒刺 有装备 2→3", t3.num === 3, t3.num);

		// 月痕蛊（二转）：射程保留，贴身吃不到 +1
		const s4 = lib.skill["月痕"];
		ok("月痕 攻击范围 1→10（射程照旧保留）", s4.mod.attackRange(mk(), 1) === 10, s4.mod.attackRange(mk(), 1));
		const P4 = mk();
		const farTrig = { baseDamage: 1, targets: [mk({ dist: 3 })] };
		await s4.content(ev("useCard", P4), farTrig, P4);
		ok("月痕 距离3目标 伤害 1→2", farTrig.baseDamage === 2, farTrig.baseDamage);
		const nearTrig = { baseDamage: 1, targets: [mk({ dist: 1 })] };
		await s4.content(ev("useCard", P4), nearTrig, P4);
		ok("月痕 贴身目标 伤害不增（破绽：近身贴脸）", nearTrig.baseDamage === 1, nearTrig.baseDamage);

		// 铁骨蛊（一转）：门槛提到"手牌 ≥ 体力+2"才 -2
		const P5 = mk({ hp: 2, hand: 3 });
		const a5 = dmg(3, { target: P5 });
		await run("铁骨", "damageBegin3", a5, P5);
		ok("铁骨 手牌仅多1张 3→2（只-1）", a5.num === 2, a5.num);
		const P6 = mk({ hp: 2, hand: 4 });
		const a6 = dmg(3, { target: P6 });
		await run("铁骨", "damageBegin3", a6, P6);
		ok("铁骨 手牌多满2张 3→1（-2）", a6.num === 1, a6.num);
		// 同模板的蜥甲/冰晶必须保持原行为（gap 默认 1 = 手牌>体力即 -2）
		const P7 = mk({ hp: 2, hand: 3 });
		const a7 = dmg(3, { target: P7 });
		await run("蜥甲", "damageBegin3", a7, P7);
		ok("蜥甲 手牌多1张即 3→1（gap 默认未变）", a7.num === 1, a7.num);
		const P8 = mk({ hp: 2, hand: 3 });
		const a8 = dmg(3, { target: P8 });
		await run("冰晶", "damageBegin3", a8, P8);
		ok("冰晶 手牌多1张即 3→1（gap 默认未变）", a8.num === 1, a8.num);
	}

	// ===== 白银舍利蛊（2.44 改回原著）：一次性消耗，拔高空窍底蕴 =====
	{
		const P = mk({ hp: 2, maxHp: 3 });
		const s = lib.skill["银舍"];
		ok("银舍 未消耗时可用", s.filter({ name: "phaseUse" }, P) === true);
		await run("银舍", "phaseUse", { name: "phaseUse" }, P);
		ok("银舍 消耗后体力上限 +2", P.maxHp === 5, P.maxHp);
		ok("银舍 消耗后回 2 点血", P.hp === 4, P.hp);
		ok("银舍 消耗后记入 awakenedSkills", P.awakenedSkills.includes("银舍"));
		ok("银舍 用掉之后 filter 挡住第二次", s.filter({ name: "phaseUse" }, P) === false);
		ok("银舍 用后真的被禁用（disabledSkills 有值，按钮才置灰）", !!(P.disabledSkills["银舍"] || []).length, P.disabledSkills);

		const s5 = lib.skill["银辉"];
		ok("银辉 有牌且已受伤可发动", s5.filter({}, mk({ hand: 1, hp: 2, maxHp: 3 })) === true);
		ok("银辉 满血不可发动", s5.filter({}, mk({ hand: 1, hp: 3, maxHp: 3 })) === false);
		ok("银辉 无牌不可发动", s5.filter({}, mk({ hand: 0, hp: 2, maxHp: 3 })) === false);

		const Q = mk({ hp: 2, maxHp: 3 });
		const d1 = dmg(1, { target: Q, source: mk() });
		ok("净障 首伤 filter", lib.skill["净障"].filter(d1, Q, "damageEnd") === true);
		await run("净障", "damageEnd", d1, Q);
		ok("净障 首次受伤后回1（2→3）", Q.hp === 3, Q.hp);
		Q.hp = 2;
		const d2 = dmg(1, { target: Q, source: mk() });
		ok("净障 同回合第二次不回复", lib.skill["净障"].filter(d2, Q, "damageEnd") === false);
		Q.hp = 2;
		await run("净障", "phaseBegin", { player: Q }, Q);
		ok("净障 新回合重置计数", Q.getStorage("gu_recover") === 0);
	}

	// ===== 雷翼蛊：距离-1 / 雷杀 / 雷伤+1 =====
	{
		const P = mk();
		ok("雷翼 到别人距离 2→1", lib.skill["雷翼"].mod.globalFrom(mk(), mk(), 2) === 1);
		const sHa = lib.skill["雷鸣"];
		ok("雷鸣 当雷属性【杀】", sHa.viewAs && sHa.viewAs.name === "sha" && sHa.viewAs.nature === "thunder");
		const t = dmg(2, { target: P, hasNature: (n) => n === "thunder" });
		ok("翼脆 filter 认雷伤", lib.skill["翼脆"].filter(t, P, "damageBegin3") === true);
		await run("翼脆", "damageBegin3", t, P);
		ok("翼脆 雷伤 2→3", t.num === 3, t.num);
	}

	// ===== 火爪蛊：火杀 / 命中挑牌 / 空手反而钝 =====
	{
		const sHa = lib.skill["火爪"];
		ok("火爪 当火属性【杀】", sHa.viewAs && sHa.viewAs.name === "sha" && sHa.viewAs.nature === "fire");

		const T = mk({ hand: 2 });
		const de = { num: 1, player: T, card: { name: "sha" } };
		const P0 = mk({ hand: 0 });
		ok("灼烧 filter（目标手牌多于你）", lib.skill["灼烧"].filter(de, P0) === true);
		await run("灼烧", "damageEnd", de, P0);
		ok("灼烧 弃目标一张手牌", P0.log.includes("discardPlayerCard:h"));

		const s = lib.skill["爪钝"];
		const a = dmg(2, { card: { name: "sha" } });
		ok("爪钝 filter 认【杀】", s.filter(a, mk({ hand: 1 }), "damageBegin3") === true);
		await run("爪钝", "damageBegin3", a, mk({ hand: 1 }));
		ok("爪钝 有手牌伤害不变（2→2）", a.num === 2, a.num);
		const b = dmg(2, { card: { name: "sha" } });
		await run("爪钝", "damageBegin3", b, mk({ hand: 0 }));
		ok("爪钝 空手伤害 2→1（-1）", b.num === 1, b.num);
	}

	// ===== 血月蛊：杀伤害+1 / 叠毒两回合 / 回合开始渗血 =====
	{
		const P = mk();
		const t = dmg(1, { card: { name: "sha" } });
		await run("血月", "damageBegin3", t, P);
		ok("血月 杀伤害 1→2", t.num === 2, t.num);

		const s = lib.skill["流血"];
		const T = mk();
		const de = dmg(1, { target: T, source: P });
		ok("流血 damageEnd filter", s.filter(de, P, "damageEnd") === true);
		await run("流血", "damageEnd", de, P);
		ok("流血 目标获得1个「毒」", T.countMark("gu_poison") === 1);
		ok("流血 毒标记可见（markSkill）", T.log.includes("markSkill:毒"));
		const pe = { name: "phaseEnd", player: T };
		ok("流血 1 毒清算阶段不触发", s.filter(pe, P, "phaseEnd") === false);
		T.marks.gu_poison = 2;
		ok("流血 2 毒清算阶段触发", s.filter(pe, P, "phaseEnd") === true);
		await run("流血", "phaseEnd", pe, P);
		ok("流血 2 毒 → 失去1点体力", T.hp === 3, T.hp);
		ok("流血 结算后清空毒", T.countMark("gu_poison") === 0);

		const s2 = lib.skill["渗血"];
		const A = mk({ hp: 3 });
		ok("渗血 filter（体力>1）", s2.filter({ player: A }, A) === true);
		await run("渗血", "phaseBegin", { player: A }, A);
		ok("渗血 回合开始失去1点体力（3→2）", A.hp === 2, A.hp);
		ok("渗血 体力1时不发动", s2.filter({ player: mk({ hp: 1 }) }, mk({ hp: 1 })) === false);
	}

	// ===== 横冲蛊：范围1群伤+留痕 / 命中挑牌 / 用过才压上限 =====
	{
		const P = mk();
		const T1 = mk({ dist: 1 });
		const T2 = mk({ dist: 3 });
		const oh = game.hasPlayer;
		const of = game.filterPlayer;
		game.hasPlayer = (fn) => [P, T1, T2].some(fn);
		game.filterPlayer = (fn) => [P, T1, T2].filter(fn);
		try {
			const s = lib.skill["横冲"];
			ok("横冲 filter（距离1内有目标）", s.filter({}, P) === true);
			await run("横冲", "phaseUse", { player: P }, P);
			ok("横冲 距离1内目标各受1点（T1 4→3）", T1.hp === 3, T1.hp);
			ok("横冲 距离外目标不受影响（T2 仍4）", T2.hp === 4, T2.hp);
			ok("横冲 发动后挂 gu_chong", P.countMark("gu_chong") === 1);
		} finally {
			game.hasPlayer = oh;
			game.filterPlayer = of;
		}

		const T3 = mk({ hand: 2 });
		const de = { num: 1, player: T3, card: { name: "sha" } };
		const P0 = mk({ hand: 0 });
		ok("侧击 filter（目标手牌多于你）", lib.skill["侧击"].filter(de, P0) === true);
		await run("侧击", "damageEnd", de, P0);
		ok("侧击 弃目标一张手牌", P0.log.includes("discardPlayerCard:h"));

		const s2 = lib.skill["横尽"];
		const Q = mk();
		ok("横尽 未发动时上限不变（5→5）", s2.mod.maxHandcard(Q, 5) === 5);
		Q.marks.gu_chong = 1;
		ok("横尽 发动过后上限 -1（5→4）", s2.mod.maxHandcard(Q, 5) === 4);
		await run("横尽", "phaseAfter", { player: Q }, Q);
		ok("横尽 阶段结束清掉标记", Q.countMark("gu_chong") === 0);
	}

	// ===== 刀翅血蝠蛊：吸血 / 群伤 / 削体力上限换伤害 =====
	{
		const P = mk({ hp: 2, maxHp: 4 });
		const s = lib.skill["血蝠"];
		const de = dmg(1, { target: mk(), source: P });
		ok("血蝠 filter（已受伤）", s.filter(de, P, "damageEnd") === true);
		await run("血蝠", "damageEnd", de, P);
		ok("血蝠 造成伤害后回复1点（2→3）", P.hp === 3, P.hp);
		ok("血蝠 每回合限一次", P.countMark("gu_stealhp") === 1);
		const de2 = dmg(1, { target: mk(), source: P });
		ok("血蝠 同回合第二次不触发", s.filter(de2, P, "damageEnd") === false);
		ok("血蝠 满血时不触发", s.filter(dmg(1, { target: mk(), source: mk({ hp: 4, maxHp: 4 }) }), mk({ hp: 4, maxHp: 4 }), "damageEnd") === false);

		const A = mk();
		const B = mk({ dist: 1 });
		const C = mk({ dist: 3 });
		const oh = game.hasPlayer;
		const of = game.filterPlayer;
		game.hasPlayer = (fn) => [A, B, C].some(fn);
		game.filterPlayer = (fn) => [A, B, C].filter(fn);
		try {
			await run("蝠群", "phaseUse", { player: A }, A);
			ok("蝠群 距离1内目标受1点（4→3）", B.hp === 3, B.hp);
			ok("蝠群 距离外不受影响（4→4）", C.hp === 4, C.hp);
		} finally {
			game.hasPlayer = oh;
			game.filterPlayer = of;
		}

		const s3 = lib.skill["孤雄"];
		const G = mk({ maxHp: 4 });
		await run("孤雄", "gameStart", { name: "gameStart", player: G }, G);
		ok("孤雄 开局体力上限 -1（4→3）", G.maxHp === 3, G.maxHp);
		const t = dmg(1, { card: { name: "sha" } });
		ok("孤雄 filter 认【杀】", s3.filter(t, G, "damageBegin3") === true);
		await run("孤雄", "damageBegin3", t, G);
		ok("孤雄 杀伤害 1→2", t.num === 2, t.num);
	}

	// ===== 花苞蛊：回合结束攒「苞」（上限3）/ 移苞治疗 / 首张杀 +2 =====
	{
		const P = mk();
		const s = lib.skill["含苞"];
		ok("含苞 0 枚时可获得", s.filter({}, P) === true, P.countMark("gu_leaf"));
		await run("含苞", "phaseEnd", { player: P }, P);
		ok("含苞 回合结束获得 1 枚「苞」", P.countMark("gu_leaf") === 1, P.countMark("gu_leaf"));
		P.marks.gu_leaf = 3;
		ok("含苞 满 3 枚后不再获得", s.filter({}, P) === false);

		const H = lib.skill["绽放"];
		const A = mk();
		A.marks.gu_leaf = 1;
		ok("绽放 无「苞」不可发动", H.filter({}, mk()) === false);
		const T = mk({ hp: 2, maxHp: 4 });
		A.targets = [T];
		let oh = game.hasPlayer;
		game.hasPlayer = (fn) => [A, T].some(fn);
		try {
			ok("绽放 有苞且有受伤角色可发动", H.filter({}, A) === true);
			await run("绽放", "phaseUse", { player: A }, A);
			ok("绽放 移去 1 枚「苞」", A.countMark("gu_leaf") === 0, A.countMark("gu_leaf"));
			ok("绽放 目标回复 1 点（2→3）", T.hp === 3, T.hp);
			game.hasPlayer = () => false;
			ok("绽放 无人受伤时不可发动", H.filter({}, A) === false);
		} finally {
			game.hasPlayer = oh;
		}

		const B = lib.skill["花期"];
		const Q = mk();
		await run("花期", "phaseUseBegin", { player: Q }, Q);
		ok("花期 出牌阶段开始蓄力（gu_burst=1）", Q.countMark("gu_burst") === 1, Q.countMark("gu_burst"));
		const sha = { name: "sha" };
		ok("花期 useCard filter（蓄力中且是【杀】）", B.filter({ card: sha }, Q, "useCard") === true);
		await run("花期", "useCard", { card: sha }, Q);
		ok("花期 用出第一张【杀】即消耗蓄力", Q.countMark("gu_burst") === 0, Q.countMark("gu_burst"));
		ok("花期 记下吃到蓄力的那张【杀】", Q.getStorage("gu_burst_card") === sha);
		const t = dmg(1, { card: sha, source: Q });
		ok("花期 damage filter（就是这张杀）", B.filter(t, Q, "damageBegin3") === true);
		await run("花期", "damageBegin3", t, Q);
		ok("花期 首杀伤害 1→3（+2）", t.num === 3, t.num);
		const t2 = dmg(1, { card: { name: "sha" }, source: Q });
		ok("花期 之后的【杀】不再加伤", B.filter(t2, Q, "damageBegin3") === false);
	}

	return "\n数值精确断言：通过 " + pass + " / 失败 " + fail + "\n" + R.join("\n");
})();
