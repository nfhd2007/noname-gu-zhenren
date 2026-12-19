// tests/live.mjs —— 三转蛊虫“实机内”自动断言
//
// 用法（游戏必须以调试端口启动，且处于任意对局中）：
//   node tests\cdp.mjs -f tests\live.mjs
//
// 原理：不依赖 UI 点击，直接 import 运行时的 lib / game 模块（ui、game、lib 都不是页面全局），
// 用 game.players[1] 当“技能宿主”、game.players[0] 当“对手”，构造 damage 事件调 filter/content，
// 并对需要特殊状态的分支用 Object.create 代理桩（不改真实玩家状态）。
// 有 await 交互（chooseToDiscard / chooseBool / chooseTarget）的分支无法自动，标记为 MANUAL，需真机验。
//
// 覆盖维度：注册完整性、触发时机、四属性 filter 判定、mod 数值、纯数值 content、usable/limited。

(async () => {
	const { lib } = await import("/noname/library/index.js");
	const { game } = await import("/noname/game/index.js");
	const H = game.players[1];
	const O = game.players[0];
	const R = [];
	let pass = 0;
	let fail = 0;
	let manual = 0;
	const ok = (t, c) => {
		if (c === "manual") {
			manual++;
			R.push("MANUAL " + t);
			return;
		}
		c ? pass++ : fail++;
		R.push((c ? "PASS " : "FAIL ") + t);
	};
	const proxy = (base, over) => Object.assign(Object.create(base), over || {});

	// 构造伤害事件：hasNature 无参返回“是否有任意属性”，有参判断具体属性（对齐框架 GameEvent 行为）
	const ev = (num, nature, p, src) => ({
		name: "damage",
		num,
		player: p || H,
		source: src === undefined ? O : src,
		card: { name: "sha" },
		hasNature: (n) => (n ? nature === n : !!nature),
	});
	const T = (sn) => ({ triggername: "damageBegin3", skill: sn });
	// 标记真实存放位置是 player.storage[标记名]（player.js:4669 countMark：数字取本身、数组取 length），
	// player.marks 是 UI 上的标记图标（DOM 节点），不是逻辑数据 —— 清标记必须走 storage。
	const GU_MARKS = [
		"gu_gangjin", "gu_yingyi", "gu_winghurt", "gu_kui", "gu_cao", "gu_poison",
		"gu_life", "gu_view", "gu_zangsheng", "gu_fei", "gu_armor", "gu_zangsheng_used",
	];
	const clearGuMarks = (p) => {
		for (const k of Object.keys(p.storage || {})) {
			if (k.indexOf("gu_") === 0) p.removeMark(k, p.countMark(k), false);
		}
		for (const k of GU_MARKS) p.setMark(k, 0, false);
	};
	const trig = (sn) => JSON.stringify((lib.skill[sn] || {}).trigger || "");
	const modv = (sn, key, ...args) => {
		const m = (lib.skill[sn] || {}).mod || {};
		return m[key] ? m[key](...args) : undefined;
	};

	// ── 0. 注册完整性 ────────────────────────────────────────────────
	const ids = [
		"雪球蛊", "木魅蛊", "留影存声蛊", "天蓬蛊", "七香酒虫", "力气蛊", "三星洞", "大蜥屋蛊", "剑影蛊",
		"飞剑传书蛊", "鹰翼蛊", "骨肉团圆蛊", "金罡蛊", "钢筋蛊", "人药蛊", "丹火蛊", "骨刺蛊", "毒蝎蛊",
		"雷翼蛊", "火爪蛊", "血月蛊", "横冲蛊", "刀翅血蝠蛊", "直撞蛊", "元老蛊", "草傀蛊", "人兽葬生蛊",
	];
	const miss = [];
	let skillTotal = 0;
	for (const id of ids) {
		const ch = lib.character[id];
		if (!ch) {
			miss.push(id + "(角色未注册)");
			continue;
		}
		for (const sk of ch.skills) {
			skillTotal++;
			if (!lib.skill[sk]) miss.push(id + ":" + sk);
		}
	}
	ok(`27 只角色 / ${skillTotal} 个技能全部注册`, miss.length === 0);

	// 转数 = 体力 = 技能数
	for (const id of ids) {
		const ch = lib.character[id];
		if (!ch) continue;
		ok(`${id} 体力=3 且技能数=3`, ch.hp === 3 && ch.maxHp === 3 && ch.skills.length === 3);
	}

	// ── 1. 属性抗性/易伤（filter 判定）────────────────────────────────
	// 先自检清标记有效，否则后面的首点伤类断言全是假失败
	H.setMark("gu_gangjin", 3, false);
	clearGuMarks(H);
	ok("清标记桩有效（gu_gangjin 归零）", H.countMark("gu_gangjin") === 0);
	// 期望值表：[技能, 无属性, 火, 冰, 雷]
	const natureTable = [
		["凝霜", false, false, true, false], // 仅冰伤
		["化魅", true, false, false, false], // 仅非属性
		["天蓬", true, false, false, false],
		["金罡", true, false, false, false],
		["罡气", false, false, false, true], // 仅雷伤
		["翼脆", false, false, false, true],
		["钢筋", true, true, true, true], // 每回合首点伤，不限属性
		["乘风", true, true, true, true],
		["凝元", true, true, true, true], // 杀伤 +1，不限属性
		["力气", true, true, true, true],
		["血月", true, true, true, true],
		["火毒", true, true, true, true],
		["孤雄", true, true, true, true],
		["枯草", true, true, true, true],
		["剑罡", true, true, true, true],
	];
	for (const [sn, n0, nf, ni, nt] of natureTable) {
		const s = lib.skill[sn];
		if (!s || typeof s.filter !== "function") {
			ok(`${sn} 存在 filter`, false);
			continue;
		}
		clearGuMarks(H);
		const got = [null, "fire", "ice", "thunder"].map((n) => {
			clearGuMarks(H); // 首点伤/无标记类要每次回到初始状态
			try {
				return s.filter(ev(2, n), H, "damageBegin3") === true;
			} catch (e) {
				return "ERR:" + e.message;
			}
		});
		ok(`${sn} 属性判定 [普通,火,冰,雷]=[${got}]`, JSON.stringify(got) === JSON.stringify([n0, nf, ni, nt]));
	}
	clearGuMarks(H);

	// ── 2. mod 数值 ────────────────────────────────────────────────
	ok("鹰翼 我算他人距离-1", modv("鹰翼", "globalFrom", H, O, 1) === 0);
	ok("雷翼 我算他人距离-1", modv("雷翼", "globalFrom", H, O, 1) === 0);
	ok("天蓬 他人算我+1", modv("水甲", "globalTo", O, H, 1) === 2);
	ok("三星洞 他人算我+1", modv("洞天", "globalTo", O, H, 1) === 2);
	ok("大蜥屋 他人算我+1", modv("屋重", "globalTo", O, H, 1) === 2);
	ok("钢筋 僵直 我算他人距离+1", modv("僵直", "globalFrom", H, O, 1) === 2);
	ok("骨刺 攻击范围+9 → 10", modv("骨刺", "attackRange", H, 1) === 10);
	ok("飞剑传书 破空 范围+2 → 3", modv("破空", "attackRange", H, 1) === 3);
	ok("剑影 攻击范围+1 → 2", modv("剑影", "attackRange", H, 1) === 2);
	ok("大蜥屋 藏身上限+2 → 7", modv("藏身", "maxHandcard", H, 5) === 7);
	ok("钢筋 硬骨上限+1 → 6", modv("硬骨", "maxHandcard", H, 5) === 6);
	ok("三星洞 屋窄上限-1 → 4", modv("屋窄", "maxHandcard", H, 5) === 4);
	ok("天蓬 蓬身上限-1 → 4", modv("蓬身", "maxHandcard", H, 5) === 4);
	ok("元老 倚老上限+2 → 7", modv("倚老", "maxHandcard", H, 5) === 7);
	ok("剑罡 每回合杀限1次", modv("剑罡", "cardUsable", { name: "sha" }, H, 5) === 1);
	// 留影：本回合标记改用 game.phaseNumber（全局阶段序号）判定，不再挂 phaseEnd 触发器（避免跟余音抢排序）
	// 并且只拦“使用”不拦“打出”——cardEnabled2 同时被 cardRespondable 读取，所以要看 _status.currentPhase
	const S = globalThis._status;
	const prevPhase = S && S.currentPhase;
	const asMe = () => {
		if (S) S.currentPhase = H;
	};
	const asOther = () => {
		if (S) S.currentPhase = O;
	};
	asMe();
	H.storage["gu_view"] = game.phaseNumber;
	ok("留影 发动后本回合不能用杀", modv("留影", "cardEnabled2", { name: "sha" }, H) === false);
	H.storage["gu_view"] = game.phaseNumber - 1;
	ok("留影 跨过阶段后自动恢复可出杀", modv("留影", "cardEnabled2", { name: "sha" }, H) !== false);
	H.storage["gu_view"] = game.phaseNumber;
	asOther();
	ok("留影 别人回合要打出杀（南蛮/决斗）不受影响", modv("留影", "cardEnabled2", { name: "sha" }, H) !== false);
	asMe();
	ok("留影 本回合内仍然禁杀", modv("留影", "cardEnabled2", { name: "sha" }, H) === false);
	ok("留影 只拦【杀】，不拦其它牌", modv("留影", "cardEnabled2", { name: "tao" }, H) !== false);
	if (S && prevPhase !== undefined) S.currentPhase = prevPhase;
	delete H.storage["gu_view"];
	ok("留影 不带触发时机（结束阶段不再弹技能排序）", !lib.skill["留影"].trigger);
	// 留影与直撞：次数校验走 getCardUsable
	{
		const blocked = proxy(H, { countCards: () => 3, distanceTo: () => 1, countUsed: () => 0, getCardUsable: () => 0 });
		const open = proxy(H, { countCards: () => 3, distanceTo: () => 1, countUsed: () => 0, getCardUsable: () => 1 });
		ok("直撞 已无出杀次数时不能发动", lib.skill["直撞"].filter({ name: "phaseUse" }, blocked) === false);
		ok("直撞 还有次数时可以发动", lib.skill["直撞"].filter({ name: "phaseUse" }, open) === true);
		const used = proxy(H, { countCards: () => 3, distanceTo: () => 1, countUsed: () => 1, getCardUsable: () => 1 });
		ok("留影 本回合已出过杀时不能发动", lib.skill["留影"].filter({ name: "phaseUse" }, used) === false);
		const fresh = proxy(H, { countCards: () => 3, distanceTo: () => 1, countUsed: () => 0, getCardUsable: () => 1 });
		ok("留影 本回合未出过杀时可以发动", lib.skill["留影"].filter({ name: "phaseUse" }, fresh) === true);
	}

	// 带标记条件的上限类：无标记时不扣
	ok("三层 无牌堆叠时上限不变", modv("三层", "maxHandcard", H, 5) === 5);
	ok("横尽 未发动横冲时上限不变", modv("横尽", "maxHandcard", H, 5) === 5);

	// ── 3. 纯数值 content ─────────────────────────────────────────
	const dmg = (sn, num, nature, p, src) => {
		clearGuMarks(H);
		const e = ev(num, nature, p, src);
		const r = lib.skill[sn].content(T(sn), e, p || H);
		return { num: e.num, promise: !!(r && r.then) };
	};
	let r;
	r = dmg("蜥甲", 3, null, proxy(H, {})); // H 手牌数与体力关系未知，先测不高于体力的情况
	ok("蜥甲 减伤≥1", r.num <= 2);
	r = dmg("蜥甲", 3, null, proxy(H, { countCards: () => 9 }));
	ok("蜥甲 手牌>体力时 3伤→1", r.num === 1);
	r = dmg("骨脆", 2, "fire");
	ok("骨脆 属性伤+1 → 3", r.num === 3);
	r = dmg("骨脆", 2, null);
	ok("骨脆 非属性伤不变 → 2", r.num === 2);
	r = dmg("爪钝", 2, null);
	ok("爪钝 有手牌时不变 → 2", r.num === 2);
	r = dmg("爪钝", 2, null, proxy(H, { countCards: () => 0 }));
	ok("爪钝 无手牌时-1 → 1", r.num === 1);
	r = dmg("枯草", 2, null);
	ok("枯草 无傀时+1 → 3", r.num === 3);
	r = dmg("乘风", 2, null);
	ok("乘风 首点伤-1 → 1", r.num === 1);
	r = dmg("钢筋", 2, null);
	ok("钢筋 首点伤-1 → 1", r.num === 1);
	r = dmg("罡气", 2, "thunder");
	ok("罡气 雷伤-1 → 1", r.num === 1);
	r = dmg("金罡", 2, null, proxy(H, { hasDiscardableCards: () => false }));
	ok("金罡 无牌可弃时直接减伤 → 1", r.num === 1);
	const richE = proxy(O, { countCards: (p) => (p === "e" ? 1 : O.countCards(p)) });
	ok("剑影 目标有装备时 filter=true", lib.skill["剑影"].filter(ev(2, null, richE), H, "damageBegin3") === true);
	ok("受阻 目标有装备时 filter=true", lib.skill["受阻"].filter(ev(2, null, richE), H, "damageBegin3") === true);
	r = dmg("受阻", 2, null, richE);
	ok("受阻 目标有装备时 2伤→1", r.num === 1);
	r = dmg("剑影", 2, null, richE);
	ok("剑影 目标有装备时 2伤→3", r.num === 3);
	for (const [sn, expect] of [
		["血月", 3],
		["火毒", 3],
		["凝元", 3],
		["力气", 3],
		["孤雄", 3],
		["剑罡", 3],
		["倚老", 1], // 倚老：自己造成的伤害 -1
	]) {
		const src = sn === "倚老" || sn === "孤雄" || sn === "血月" || sn === "火毒" || sn === "凝元" || sn === "力气" || sn === "剑罡" ? H : O;
		r = dmg(sn, 2, null, H, src);
		ok(`${sn} 2伤→${expect}`, r.num === expect);
	}

	// ── 4. 毒系统 ─────────────────────────────────────────────────
	H.addSkill("毒抗");
	ok("毒抗 提供 guPoisonImmune 标签（蝎钩结算据此免伤）", H.hasSkillTag("guPoisonImmune") === true);
	H.removeSkill("毒抗");
	ok("蝎钩 触发=造伤后+回合末", trig("蝎钩").includes("damageEnd") && trig("蝎钩").includes("phaseEnd"));
	ok("流血 触发=造伤后+回合末", trig("流血").includes("damageEnd") && trig("流血").includes("phaseEnd"));

	// ── 5. 触发时机 ───────────────────────────────────────────────
	const timing = [
		["冰封", "damageEnd"],
		["存声", "damageEnd"],
		["魅息", "phaseEnd"],
		["余音", "phaseEnd"],
		["酒香", "phaseEnd"],
		["锋锐", "phaseEnd"],
		["气散", "damageEnd"],
		["药引", "damageEnd"],
		["穿刺", "damageEnd"],
		["灼烧", "damageEnd"],
		["侧击", "damageEnd"],
		["冲势", "damageEnd"],
		["渗血", "phaseBegin"],
		["草傀", "phaseBegin"],
		["反噬", "phaseEnd"],
		["横尽", "phaseAfter"],
	];
	for (const [sn, t] of timing) ok(`${sn} 挂在 ${t}`, trig(sn).includes(t));

	// ── 6. 主动技可用性与限定技 ────────────────────────────────────
	const usableList = [
		"七香", "借力", "留影", "缠绕", "飞书", "飞剑", "团圆", "骨肉", "采药", "炼丹",
		"尾刺", "俯冲", "横冲", "蝠群", "直撞", "元老", "训诫", "人兽", "葬生",
	];
	for (const sn of usableList) {
		const s = lib.skill[sn] || {};
		ok(`${sn} 出牌阶段限一次`, s.enable === "phaseUse" && s.usable === 1);
	}
	// 牌当杀类：走 chooseToUse，不是 phaseUse
	for (const [sn, nature] of [["雪球", "ice"], ["雷鸣", "thunder"], ["火爪", "fire"]]) {
		const s = lib.skill[sn] || {};
		const nat = s.viewAs && s.viewAs.nature;
		ok(`${sn} 手牌当${nature === "ice" ? "冰" : nature === "thunder" ? "雷" : "火"}杀（used 1）`, s.enable === "chooseToUse" && s.usable === 1 && nat === nature);
	}
	ok("葬生 是限定技", !!lib.skill["葬生"].limited);
	ok("骨肉 是限定技", !!lib.skill["骨肉"].limited);
	ok("葬生/骨肉 之外无多余限定技", usableList.filter((sn) => lib.skill[sn].limited).length === 2);

	// ── 7. 需真机（交互型 content）─────────────────────────────────
	// 2.27 已逐条真机验收：金罡 / 替死 / 团圆 / 缠绕 / 飞剑 / 尾刺 / 采药 / 训诫 / 元老 / 人兽葬生
	// 全部符合预期，用户确认"均已验证"。此处保留清单，作为回归时的人工核对项。
	for (const t of [
		"金罡 有牌时必须弃牌且弃牌框标题为陈述句",
		"替死 chooseBool：移傀-2伤 / 取消不减",
		"团圆 chooseTarget：受伤角色回1",
		"缠绕 chooseTarget：目标不能出杀",
		"飞剑 chooseTarget：视为出杀",
		"尾刺/采药/训诫/元老/人兽/葬生 的目标与牌数交互",
		"蝎钩 回合末「毒」达2失1体力并清空",
		"魅息/余音/酒香/锋锐 回合末未造伤摸牌",
		"存声/药引/穿刺/灼烧/侧击/冲势 造伤后的后续动作",
	])
		ok(t, "manual");

	return `\n通过 ${pass} / 失败 ${fail} / 需真机 ${manual}\n` + R.join("\n");
})();
