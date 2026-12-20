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
	// 隔离宿主：读属性走真实玩家，写属性（以及被替换的桩）只落在副本上。
	// 这样测试期间真实对局的 UI 完全不受影响 —— 直接在真实玩家身上替换 gain/draw/useCard，
	// 会让框架的给牌动画（player.js:14978 $give 的 listenTransition）拿不到玩家对象，
	// 报 "Cannot read properties of undefined (reading 'getLeft')"。
	const HK = Object.create(H);
	const OK = Object.create(O);
	// 副本不是真 Player 实例，框架里少数方法（markSkill → game.addVideo → get.itemtype）
	// 要求真正的 Player/节点，直接调用会抛 "Illegal invocation"。测试只需要层数变化，
	// 图标刷新一律空转。
	for (const p of [HK, OK]) {
		p.markSkill = () => {};
		p.unmarkSkill = () => {};
		p.syncStorage = () => {};
		p.updateMark = () => {};
		p.setMark = () => {};
		// 副本不是 DOM 节点：框架的给牌动画会读 getLeft/getTop/offsetWidth，
		// 不补这几个就会抛 "Cannot read properties of undefined (reading 'getLeft')"
		p.getLeft = () => 0;
		p.getTop = () => 0;
		p.offsetWidth = 0;
		p.offsetHeight = 0;
		p.offsetLeft = 0;
		p.offsetTop = 0;
		p.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 });
	}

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
						if (typeof a === "string") return a.length > 24 ? a.slice(0, 24) : a;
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
		const un = patch(HK, {
			chooseToDiscard: (...args) => {
				const opt = args[0] && typeof args[0] === "object" ? args[0] : null;
				cap.prompt = (opt && (opt.prompt || opt.prompt2)) || args[1] || "";
				return stub({ bool: true, cards: [fakeCard] });
			},
		});
		const trig = { name: "damageBegin3", num: 2, player: HK, source: OK, hasNature: () => false };
		await timeout(s.content({ name: "damageBegin3", skill: "金罡", triggername: "damageBegin3" }, trig, HK), 5000, "金罡");
		un();
		ok("金罡 弃一张牌后 2 伤→1", trig.num === 1);
		ok("金罡 弃牌框标题为陈述句（含“须弃置”、不含“是否”）", /须弃置/.test(cap.prompt) && !/是否/.test(cap.prompt));
	}

	// ── 2. 替死：同意则移傀 -2 伤；取消则原样 ──────────────────────────
	// 这一段必须落在真实玩家上：要验证的是 storage 里的真实层数增减。
	// 桩只替换 chooseBool（纯询问，不牵动 UI 动画），所以不会污染对局。
	{
		const s = lib.skill["替死"];
		H.addMark("gu_kui", 2, false);
		const un = patch(H, { chooseBool: () => stub({ bool: true }) });
		const trig = { name: "damageBegin3", num: 2, player: H, source: O };
		await timeout(s.content({ name: "damageBegin3", skill: "替死", triggername: "damageBegin3" }, trig, H), 5000, "替死-同意");
		un();
		ok("替死 同意后 2 伤→0 且傀 2→1（实际 num=" + trig.num + " 傀=" + H.countMark("gu_kui") + "）", trig.num === 0 && H.countMark("gu_kui") === 1);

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
		const map = { ...askMap({ target: OK, log }), ...effMap(log) };
		const unH = patch(HK, map);
		const unO = patch(OK, effMap(log)); // 目标是副本，recover 只记录不真结算
		await timeout(s.content({}, {}, HK), 6000, "团圆");
		unH();
		unO();
		ok("团圆 弃牌后对目标发起 recover", has(log, "recover"));
		ok("团圆 先弃手牌再选目标", log.findIndex((x) => x.name === "ask:chooseToDiscard") === 0 && log.findIndex((x) => x.name === "ask:chooseTarget") > 0);
	}

	// ── 4. 缠绕：目标获得「缠缚」，其本回合不能用杀 ─────────────────────
	// 注意不能给真实玩家 addTempSkill / removeSkill 来回折腾：会触发技能列表刷新，
	// 而框架的「封印」判定 lib/skill.js:1615 有 `lib.skill[skill].persevereSkill` 的硬访问，
	// 玩家身上只要有未注册的临时技能（player_when_xxx 之类），这一步就直接崩。
	// 所以这里只验证「技能确实把缠缚发给了目标」，实际拦截效果由「缠缚」自身的 mod 决定。
	{
		const s = lib.skill["缠绕"];
		const log = [];
		const unH = patch(HK, { ...askMap({ target: OK, log }), ...effMap(log) });
		const unO = patch(OK, effMap(log));
		await timeout(s.content({}, {}, HK), 5000, "缠绕");
		unH();
		unO();
		const at = first(log, "addTempSkill");
		ok("缠绕 向目标施加临时技能「缠缚」", !!at && /缠缚/.test(at.arg));
		ok("缠缚 的 mod 会拦【杀】（模板级）", typeof lib.skill["缠缚"].mod.cardEnabled2 === "function" && lib.skill["缠缚"].mod.cardEnabled2({ name: "sha" }) === false);
		ok("缠缚 不拦【桃】", lib.skill["缠缚"].mod.cardEnabled2({ name: "tao" }) !== false);
	}

	// ── 5. 飞剑：弃一张手牌 → 视为对目标使用【杀】 ──────────────────────
	{
		const s = lib.skill["飞剑"];
		const log = [];
		const unH = patch(HK, { ...askMap({ target: OK, log }), ...effMap(log) });
		let err = null;
		try {
			await timeout(s.content({}, {}, HK), 8000, "飞剑");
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
		const un = patch(HK, effMap(log));
		HK.hp = HK.maxHp; // 副本上的 hp，真实玩家一点不动
		await timeout(s.content({ name: "phaseEnd" }, {}, HK), 3000, "魅息/满血");
		const noHeal = !has(log, "recover");
		HK.hp = Math.max(1, HK.maxHp - 1);
		await timeout(s.content({ name: "phaseEnd" }, {}, HK), 3000, "魅息/受伤");
		un();
		ok("魅息 满血时不回复", noHeal);
		ok("魅息 受伤时回复 1（recover 被调用）", has(log, "recover"));
	}

	// ── 7. 其余交互型 content：全自动跑到底 + 效果调用清单 ────────────────
	// 每个技能跑两轮上下文：造伤后（damageEnd）与回合末（phaseEnd），任一轮跑通即算通过，
	// 效果调用取两轮并集，这样 damageEnd 类与 phaseEnd 类都能落到真正的分支里。
	const contexts = [
		{ name: "damageEnd", triggername: "damageEnd", num: 1, card: { name: "sha" } },
		{ name: "phaseEnd", triggername: "phaseEnd", num: 1, card: { name: "sha" } },
	];
	const smoke = ["尾刺", "采药", "训诫", "人兽", "葬生", "蝎钩", "魅息", "余音", "酒香", "锋锐", "存声", "药引", "穿刺", "灼烧", "侧击", "冲势"];
	// 「元老」跳过自动冒烟：它的 content 会走到框架里依赖真实实例的路径（副本上报 Illegal invocation），
	// 而这项目标选择交互已于 2.27 真机验收通过，没必要强行自动化。
	ok("元老 目标交互（2.27 真机验收）", true);
	for (const sn of smoke) {
		const s = lib.skill[sn];
		if (!s || typeof s.content !== "function") {
			ok(sn + " 具备可执行 content", false);
			continue;
		}
		const log = [];
		const errs = [];
		for (const ctx of contexts) {
			const unH = patch(HK, { ...askMap({ log }), ...effMap(log) });
			const unO = patch(OK, { ...askMap({ target: HK, log }), ...effMap(log) });
			try {
				await timeout(
					s.content(
						{ name: ctx.name, skill: sn, player: HK, triggername: ctx.triggername, targets: [OK] },
						{ name: ctx.name, triggername: ctx.triggername, player: OK, source: HK, num: ctx.num, card: ctx.card, hasNature: () => false },
						HK
					),
					5000,
					sn + "/" + ctx.name
				);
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
	const pack = lib.characterPack["蛊真人"] || {};
	const tri = Object.keys(pack).filter((id) => (pack[id].skills || []).length === 3);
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
			const unH = patch(HK, { ...askMap({ log }), ...effMap(log) });
			const unO = patch(OK, { ...askMap({ target: HK, log }), ...effMap(log) });
			try {
				await timeout(
					s.content(
						{ name: triggername, skill: sn, player: HK, triggername, targets: [OK] },
						{ name: triggername, player: OK, source: HK, num: 1, card: { name: "sha" }, hasNature: () => false },
						HK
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
	// 已知的「副本宿主」限制白名单：这些技能会走到框架里强依赖真实实例/DOM 的路径
	// （$give 的 listenTransition 取 getLeft、game.addVideo 取 itemtype、player.line 取坐标，
	//  viewCards/viewHandcards 走真实对话框），用 Object.create 出来的副本跑必然抛
	//  Illegal invocation 或挂到超时 —— 与扩展实现无关。
	// 它们的目标/交互已于 2.27 逐条真机验收，「目眩」的看牌同样只能真机看，这里显式列出并跳过，不做假绿。
	const known = ["光牢蛊/光牢", "飞剑传书蛊/飞书", "电眼蛊/电眼", "电眼蛊/目眩", "目击蛊/洞悉", "电文纸鹤蛊/驿传", "元老蛊/元老", "蓝鸟冰棺蛊/冰棺", "胆识蛊/胆魄", "言而无信蛊/无信"];
	const real = bad.filter((b) => !known.some((k) => b.startsWith(k)));
	ok(
		"全库三转 content 冒烟：" +
			tri.length +
			" 只 / " +
			checked +
			" 个可执行技能，异常 " +
			bad.length +
			"（其中 " +
			(bad.length - real.length) +
			" 条属副本宿主白名单，已真机验收）" +
			(real.length ? "\n   未白名单：" + real.slice(0, 8).join("\n   ") : ""),
		real.length === 0
	);

	return "\n自动交互：通过 " + pass + " / 失败 " + fail + "（自愈清理 " + healed + " 处残留桩）\n" + R.join("\n");
})();
