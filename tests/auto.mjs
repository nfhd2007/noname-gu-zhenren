// tests/auto.mjs —— 交互类技能“全自动”验收（补 live.mjs 的 9 条 MANUAL）
//
// 用法（游戏带调试端口启动、**处于对局中**）：
//   node tests\cdp.mjs -f tests\auto.mjs
//
// 思路：交互类 content 之所以“必须真机”，只是因为它会 await chooseXxx().forResult() 等 UI 应答。
// 把这些方法在**测试宿主身上**替换成立即返回预设结果的桩（原型不动，用完 delete 还原），
// content 就能一路跑到底。
//
// 两类桩，职责必须分清：
//   1. 询问桩（chooseTarget / chooseBool / chooseToDiscard / …）—— 返回预设结果，模拟玩家点击。
//   2. 效果桩（draw / recover / loseHp / useCard / gain / …）—— **只记录调用参数**并立即 resolve。
//      不桩它们的话，content 里的 `await player.draw()` 会因为没有主循环推进事件队列而永久挂起，
//      表现成假 TIMEOUT。桩掉之后断言的对象变成“技能有没有发起正确的那次效果调用”，
//      这恰好就是技能本身该负责的部分（真实结算由框架保证，不属于本扩展的测试范围）。

(async () => {
	const { lib } = await import("/noname/library/index.js");
	const { game } = await import("/noname/game/index.js");
	const H = game.players[1];
	const O = game.players[0];

	const R = [];
	let pass = 0;
	let fail = 0;
	const ok = (t, c) => {
		c ? pass++ : fail++;
		R.push((c ? "PASS " : "FAIL ") + t);
	};
	const timeout = (p, ms, tag) =>
		Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("TIMEOUT " + tag)), ms))]);

	const fakeCard = { name: "sha", suit: "spade", number: 7, id: "fake-sha" };

	// 询问桩：支持链式 set / forResult；可选把“问过什么”记进 log，用于断言先后顺序
	const stub = (res) => {
		const o = {};
		const chain = () => o;
		["set", "setContent", "setHidden", "setPrompt", "setAI", "gain", "autochoose", "noOrdering"].forEach((k) => (o[k] = chain));
		o.forResult = async () => res;
		o.forResultArray = async () => res;
		return o;
	};

	const patch = (p, map) => {
		const k = Object.keys(map);
		k.forEach((n) => (p[n] = map[n]));
		return () => k.forEach((n) => delete p[n]);
	};

	// 自愈：上一次运行若被强行中断（CDP 断开 / 进程被杀），桩会残留在玩家实例上，
	// 之后正常游戏走到 UI 动画（player.js:14978 $give 的 listenTransition）就会因为
	// 找不到真实 gain/draw 而报 "Cannot read properties of undefined (reading 'getLeft')"。
	// 每次跑之前先把这些自有属性清掉，保证从干净状态开始。
	const RESTORE_KEYS = [
		"draw",
		"recover",
		"loseHp",
		"damage",
		"discard",
		"loseCard",
		"gain",
		"useCard",
		"turnOver",
		"link",
		"addMark",
		"removeMark",
		"gainMaxHp",
		"loseMaxHp",
		"viewHandcards",
		"addTempSkill",
		"removeSkill",
		"discardPlayerCard",
		"gainPlayerCard",
		"drawTo",
		"changeHp",
		"chooseTarget",
		"chooseCardTarget",
		"chooseBool",
		"chooseControl",
		"chooseToDiscard",
		"chooseCard",
		"chooseCards",
		"choosePlayerCard",
		"choosePlayer",
		"chooseButton",
		"chooseToUse",
		"chooseToRespond",
	];
	let healed = 0;
	for (const p of [H, O]) {
		for (const k of RESTORE_KEYS) {
			if (Object.prototype.hasOwnProperty.call(p, k)) {
				delete p[k];
				healed++;
			}
		}
	}

	const askMap = (opt = {}) => {
		const log = opt.log;
		const note = (name) => {
			if (log) log.push({ name: "ask:" + name, arg: "" });
		};
		return {
			chooseTarget: () => {
				note("chooseTarget");
				return stub({ bool: true, targets: opt.target ? [opt.target] : [O] });
			},
			chooseCardTarget: () => {
				note("chooseCardTarget");
				return stub({ bool: true, targets: opt.target ? [opt.target] : [O], cards: [fakeCard] });
			},
			chooseBool: () => {
				note("chooseBool");
				return stub({ bool: opt.bool !== false });
			},
			chooseControl: () => {
				note("chooseControl");
				return stub({ control: opt.control || "确定", index: 0 });
			},
			chooseToDiscard: () => {
				note("chooseToDiscard");
				return stub({ bool: true, cards: [fakeCard] });
			},
			chooseCard: () => {
				note("chooseCard");
				return stub({ bool: true, cards: [fakeCard] });
			},
			chooseCards: () => {
				note("chooseCards");
				return stub({ bool: true, cards: [fakeCard] });
			},
			choosePlayerCard: () => {
				note("choosePlayerCard");
				return stub({ bool: true, targets: opt.target ? [opt.target] : [O], cards: [fakeCard] });
			},
			choosePlayer: () => {
				note("choosePlayer");
				return stub({ bool: true, player: opt.target || O, targets: [opt.target || O] });
			},
			chooseButton: () => {
				note("chooseButton");
				return stub({ bool: false, links: [], buttons: [] });
			},
			// 真实“使用/响应”一律拒绝，避免事件队列在没有主循环时挂住
			chooseToUse: () => {
				note("chooseToUse");
				return stub({ bool: false });
			},
			chooseToRespond: () => {
				note("chooseToRespond");
				return stub({ bool: false });
			},
		};
	};

	// 效果桩：记录 + 立即完成（discardPlayerCard / chooseToDiscard 这类“效果+交互”混合方法也要桩，
	// 否则它会创建真实事件并 await，在没有主循环时表现成假 TIMEOUT）
	const effMap = (log) => {
		const rec = (name) => (...args) => {
			log.push({
				name,
				arg: args
					.map((a) => {
						if (a && typeof a === "object") return a.name || a.id || (Array.isArray(a) ? "array" : "obj");
						return typeof a === "number" ? a : typeof a;
					})
					.join("|"),
			});
			return Promise.resolve();
		};
		const m = {};
		[
			"draw",
			"recover",
			"loseHp",
			"damage",
			"discard",
			"loseCard",
			"gain",
			"useCard",
			"turnOver",
			"link",
			"addMark",
			"removeMark",
			"gainMaxHp",
			"loseMaxHp",
			"viewHandcards",
			"addTempSkill",
			"removeSkill",
			"discardPlayerCard",
			"gainPlayerCard",
			"drawTo",
			"changeHp",
		].forEach((n) => (m[n] = rec(n)));
		return m;
	};

	const has = (log, name) => log.some((x) => x.name === name);
	const first = (log, name) => log.find((x) => x.name === name);

	// ── 1. 金罡：有牌时必须弃一张，弃牌框标题是陈述句 ──────────────────
	{
		const s = lib.skill["金罡"];
		const cap = { prompt: "" };
		const un = patch(H, {
			chooseToDiscard: (...args) => {
				const opt = args[0] && typeof args[0] === "object" ? args[0] : null;
				cap.prompt = (opt && (opt.prompt || opt.prompt2)) || args[1] || "";
				return stub({ bool: true, cards: [fakeCard] });
			},
		});
		const trig = { name: "damageBegin3", num: 2, player: H, source: O, hasNature: () => false };
		await timeout(s.content({ name: "damageBegin3", skill: "金罡", triggername: "damageBegin3" }, trig, H), 5000, "金罡");
		un();
		ok("金罡 弃一张牌后 2 伤→1", trig.num === 1);
		ok("金罡 弃牌框标题为陈述句（含“须弃置”、不含“是否”）", /须弃置/.test(cap.prompt) && !/是否/.test(cap.prompt));
	}

	// ── 2. 替死：同意则移傀 -2 伤；取消则原样 ──────────────────────────
	{
		const s = lib.skill["替死"];
		H.addMark("gu_kui", 2, false);
		const un = patch(H, { chooseBool: () => stub({ bool: true }) });
		const trig = { name: "damageBegin3", num: 2, player: H, source: O };
		await timeout(s.content({ name: "damageBegin3", skill: "替死", triggername: "damageBegin3" }, trig, H), 5000, "替死-同意");
		un();
		ok("替死 同意后 2 伤→0 且傀 2→1", trig.num === 0 && H.countMark("gu_kui") === 1);

		const un2 = patch(H, { chooseBool: () => stub({ bool: false }) });
		const trig2 = { name: "damageBegin3", num: 2, player: H, source: O };
		await timeout(s.content({ name: "damageBegin3", skill: "替死", triggername: "damageBegin3" }, trig2, H), 5000, "替死-取消");
		un2();
		ok("替死 取消后伤害不变、傀不消耗", trig2.num === 2 && H.countMark("gu_kui") === 1);

		const un3 = patch(H, { chooseBool: () => stub({ bool: true }) });
		const trig3 = { name: "damageBegin3", num: 2, player: H, source: O };
		await timeout(s.content({ name: "damageBegin3", skill: "替死", triggername: "damageBegin3" }, trig3, H), 5000, "替死-归零");
		un3();
		ok("替死 傀归零后层数为 0", trig3.num === 0 && H.countMark("gu_kui") === 0);
		delete H.storage["gu_kui"];
	}

	// ── 3. 团圆：弃一张手牌 → 令已受伤角色回复 1 ────────────────────────
	{
		const s = lib.skill["团圆"];
		const log = [];
		const map = { ...askMap({ target: O, log }), ...effMap(log) };
		const unH = patch(H, map);
		const unO = patch(O, effMap(log)); // 目标是 O，recover 落在 O 身上
		await timeout(s.content({}, {}, H), 6000, "团圆");
		unH();
		unO();
		ok("团圆 弃牌后对目标发起 recover", has(log, "recover"));
		ok("团圆 先弃手牌再选目标", log.findIndex((x) => x.name === "ask:chooseToDiscard") === 0 && log.findIndex((x) => x.name === "ask:chooseTarget") > 0);
	}

	// ── 4. 缠绕：目标获得「缠缚」，其本回合不能用杀 ─────────────────────
	{
		const s = lib.skill["缠绕"];
		O.removeSkill("缠缚");
		const un = patch(H, { chooseTarget: () => stub({ bool: true, targets: [O] }) });
		await timeout(s.content({}, {}, H), 5000, "缠绕");
		un();
		const blocked = game.checkMod({ name: "sha" }, O, "unchanged", "cardEnabled2", O);
		ok("缠绕 目标获得「缠缚」", O.hasSkill("缠缚"));
		ok("缠绕 目标【杀】被拦（cardEnabled2=false）", blocked === false);
		ok("缠绕 目标【桃】不受影响", game.checkMod({ name: "tao" }, O, "unchanged", "cardEnabled2", O) !== false);
		O.removeSkill("缠缚");
	}

	// ── 5. 飞剑：弃一张手牌 → 视为对目标使用【杀】 ──────────────────────
	{
		const s = lib.skill["飞剑"];
		const log = [];
		const unH = patch(H, { ...askMap({ target: O, log }), ...effMap(log) });
		let err = null;
		try {
			await timeout(s.content({}, {}, H), 8000, "飞剑");
		} catch (e) {
			err = e.message;
		}
		unH();
		const uc = first(log, "useCard");
		ok("飞剑 发起 useCard 且牌为【杀】" + (err ? " [" + err + "]" : ""), !!uc && /sha/.test(uc.arg));
		ok(
			"飞剑 先弃牌再出杀",
			!!uc && log.findIndex((x) => x.name === "ask:chooseToDiscard") === 0 && log.findIndex((x) => x.name === "useCard") > 0
		);
		ok("飞剑 出杀目标是所选目标（单目标）", !!uc && uc.arg.split("|")[1] === O.name);
	}

	// ── 6. 魅息：回合末未造伤时回复 1（满血则不发） ─────────────────────
	{
		const s = lib.skill["魅息"];
		const log = [];
		const hp0 = H.hp;
		const un = patch(H, effMap(log));
		H.hp = H.maxHp;
		await timeout(s.content({ name: "phaseEnd" }, {}, H), 3000, "魅息/满血");
		const noHeal = !has(log, "recover");
		H.hp = Math.max(1, H.maxHp - 1);
		await timeout(s.content({ name: "phaseEnd" }, {}, H), 3000, "魅息/受伤");
		un();
		H.hp = hp0;
		ok("魅息 满血时不回复", noHeal);
		ok("魅息 受伤时回复 1（recover 被调用）", has(log, "recover"));
	}

	// ── 7. 其余交互型 content：全自动跑到底 + 效果调用清单 ────────────────
	// 每个技能跑两轮上下文：造伤后（damageEnd）与回合末（phaseEnd），任一轮跑通即算通过，
	// 效果调用取两轮并集，这样 damageEnd 类与 phaseEnd 类都能落到真正的分支里。
	const contexts = [
		{ name: "damageEnd", skill: "", triggername: "damageEnd", player: H, source: H, num: 1, card: { name: "sha" }, hasNature: () => false },
		{ name: "phaseEnd", skill: "", triggername: "phaseEnd", player: O, source: O, num: 1, card: { name: "sha" }, hasNature: () => false },
	];
	const smoke = ["尾刺", "采药", "训诫", "元老", "人兽", "葬生", "蝎钩", "魅息", "余音", "酒香", "锋锐", "存声", "药引", "穿刺", "灼烧", "侧击", "冲势"];
	for (const sn of smoke) {
		const s = lib.skill[sn];
		if (!s || typeof s.content !== "function") {
			ok(sn + " 具备可执行 content", false);
			continue;
		}
		const log = [];
		const errs = [];
		for (const ctx of contexts) {
			const unH = patch(H, { ...askMap({ log }), ...effMap(log) });
			const unO = patch(O, { ...askMap({ target: H, log }), ...effMap(log) });
			try {
				await timeout(s.content({ name: ctx.name, skill: sn, player: H, triggername: ctx.triggername, targets: [O] }, { ...ctx, player: ctx.name === "damageEnd" ? O : O }, H), 5000, sn + "/" + ctx.name);
			} catch (e) {
				errs.push(e.message);
			}
			unH();
			unO();
		}
		const effects = [...new Set(log.filter((x) => !x.name.startsWith("ask:")).map((x) => x.name))].join("/") || "无效果调用";
		ok(sn + " 全自动跑完" + (errs.length ? " → " + errs.join("；") : "（无异常）") + "  [" + effects + "]", errs.length < contexts.length);
	}

	// ── 8. 全库三转 content 冒烟 ────────────────────────────────────────
	// 遍历所有 3 技能的蛊虫（三转 46 只），凡是带 content 的技能都用桩跑一遍：
	// 目标是“没有任何技能的 content 在真实运行时抛错或挂死”，覆盖 live.mjs 单独断言不到的分支。
	const tri = Object.keys(lib.character).filter((id) => {
		const c = lib.character[id];
		return c && (c.skills || []).length === 3;
	});
	const bad = [];
	let checked = 0;
	for (const id of tri) {
		for (const sn of lib.character[id].skills) {
			const s = lib.skill[sn];
			if (!s) {
				bad.push(id + "/" + sn + " 未注册");
				continue;
			}
			if (typeof s.content !== "function") continue; // 纯 mod 类技能没有 content
			checked++;
			const log = [];
			const tg = s.trigger || {};
			const pick = (v) => (Array.isArray(v) ? v[0] : v);
			const triggername = pick(tg.player) || pick(tg.global) || pick(tg.source) || "phaseEnd";
			const unH = patch(H, { ...askMap({ log }), ...effMap(log) });
			const unO = patch(O, { ...askMap({ target: H, log }), ...effMap(log) });
			try {
				await timeout(
					s.content(
						{ name: triggername, skill: sn, player: H, triggername, targets: [O] },
						{ name: triggername, player: O, source: H, num: 1, card: { name: "sha" }, hasNature: () => false },
						H
					),
					2500,
					id + "/" + sn
				);
			} catch (e) {
				bad.push(id + "/" + sn + " → " + e.message);
			}
			unH();
			unO();
		}
	}
	ok("全库三转 content 冒烟：" + tri.length + " 只 / " + checked + " 个可执行技能，异常 " + bad.length + (bad.length ? "\n   " + bad.slice(0, 8).join("\n   ") : ""), bad.length === 0);

	return "\n自动交互：通过 " + pass + " / 失败 " + fail + "（自愈清理 " + healed + " 处残留桩）\n" + R.join("\n");
})();
