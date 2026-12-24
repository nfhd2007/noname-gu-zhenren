// 原子技能模板库。
// 量产层的一只蛊只写：{ name, kind: "template", template: "模板名", params: {...} }
//
// 为什么模板返回的是源码字符串而不是函数对象：
// 模板函数如果直接返回带闭包的函数（content(player){ player.draw(count) }），
// 参数 count 是闭包变量，序列化成文本后就会丢失、运行时报 ReferenceError。
// 所以这里把参数直接拼进源码文本，用 { __raw__: true, text } 交给 serialize 原样输出。
//
// 写模板时守住：函数体内只用参数、player、target、event、trigger、get、game，
// 不要引用 templates.mjs 里的其它变量。

const raw = (text) => ({ __raw__: true, text });

/** 受到的伤害 -value；nature 为空表示不限伤害类型，传数组表示任一类命中即可 */
const reduceDamage = ({ value = 1, nature = "any", min = 0 } = {}) =>
	raw(`{
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里；event 是 damage 事件本身（name 为 "damage"）
					if (name && name !== "damageBegin3") return false;
					${
						nature === "any"
							? "return true"
							: nature === "normal"
								? "return typeof event.hasNature === 'function' && !event.hasNature()"
								: Array.isArray(nature)
									? `return typeof event.hasNature === 'function' && [${nature.map((n) => JSON.stringify(n)).join(", ")}].some((n) => event.hasNature(n))`
									: `return typeof event.hasNature === 'function' && event.hasNature(${JSON.stringify(nature)})`
					};
				},
				content(event, trigger, player) {
					// 伤害数值挂在 trigger（damage 事件）上
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(${min}, trigger.num - ${value});
				},
				forced: true,
				ai: { neg: true },
			}`);

/** 【杀】攻击范围 +value（99 视作无距离限制） */
const attackRangeMod = ({ value = 1 } = {}) =>
	raw(`{
				mod: {
					attackRange(player, range) {
						return range + ${value};
					},
				},
			}`);

/** 手牌上限 +value；传 onlyMark 时，仅在该标记数 >0 时生效（横尽） */
const maxHandcardMod = ({ value = 1, onlyMark = "" } = {}) =>
	raw(`{
				mod: {
					maxHandcard(player, num) {
						${onlyMark ? `if (player.countMark(${JSON.stringify(onlyMark)}) <= 0) return num;` : ""}
						return num + ${value};
					},
				},
			}`);

/** 手牌上限 +value，但只在本回合挂过 key 标记时生效；本回合阶段结束后自动清掉标记（横冲：横尽）
 *  mod 与 trigger 可以共存（互相冲突的只有 enable 与 trigger），所以这里不拆技能。 */
const maxHandcardWhileMark = ({ value = -1, key = "" } = {}) =>
	raw(`{
				mod: {
					maxHandcard(player, num) {
						return player.countMark(${JSON.stringify(key)}) > 0 ? num + ${value} : num;
					},
				},
				trigger: { player: "phaseAfter" },
				forced: true,
				silent: true,
				nopop: true,
				filter(event, player) {
					if (!event.player || event.player !== player) return false;
					return player.countMark(${JSON.stringify(key)}) > 0;
				},
				content(event, trigger, player) {
					player.setMark(${JSON.stringify(key)}, 0, false);
				},
			}`);

/** 其他角色到你 +fromOthers，你到其他角色 -toOthers */
const distanceMod = ({ fromOthers = 0, toOthers = 0, unlessMark = "" } = {}) => {
	// unlessMark：身上带该标记时整条距离修正失效（鹰翼：受伤之后飞不起来）
	const gFrom = unlessMark ? 'if (from.countMark("' + unlessMark + '") > 0) return distance;' : "";
	const gTo = unlessMark ? 'if (to.countMark("' + unlessMark + '") > 0) return distance;' : "";
	return raw(`{
				mod: {
					globalFrom(from, to, distance) {
						${gFrom}
						return distance + ${toOthers};
					},
					globalTo(from, to, distance) {
						${gTo}
						return distance + ${fromOthers};
					},
				},
			}`);
};

/** 回合结束若手牌少于上限则摸 count 张 */
const drawIfShort = ({ count = 1 } = {}) =>
	raw(`{
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") < player.getHandcardLimit();
				},
				content(event, trigger, player) {
					player.draw(${count});
				},
			}`);

/** 受到伤害后判定，红色则回复 1 点 */
const recoverOnRedJudge = () =>
	raw(`{
				trigger: { player: "damageEnd" },
				async content(event, trigger, player) {
					const result = await player.judge().forResult();
					if (result.card && get.color(result.card) === "red") player.recover();
				},
			}`);

/** 准备阶段观看牌堆顶 count 张并调整顺序 */
const peekTop = ({ count = 2 } = {}) =>
	raw(`{
				trigger: { player: "phaseZhunbeiBegin" },
				content(event, trigger, player) {
					player.chooseToGuanxing(${count});
				},
			}`);

/** 出牌阶段限一次，观看一名其他角色的手牌 */
const viewHandcard = () =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("观看一名其他角色的手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						await player.viewHandcards(result.targets[0]);
						return;
					}
					// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
					const stat = player.stat && player.stat[player.stat.length - 1];
					const key2 = event.skill;
					if (stat && stat.skill && typeof stat.skill[key2] === "number") {
						if (stat.skill[key2] > 1) stat.skill[key2] -= 1;
						else delete stat.skill[key2];
					}
				},
				ai: { order: 1, result: { player: 0.5 } },
			}`);

/** 你使用【杀】造成的伤害 +value；传 emptyValue 时，无手牌则改为 +emptyValue（火爪：爪钝） */
const damageBonus = ({ value = 1, emptyValue = null } = {}) =>
	raw(`{
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					${
						emptyValue === null
							? `trigger.num += ${value};`
							: `if (player.countCards("h") === 0) {
						trigger.num += ${emptyValue};
						return;
					}
					trigger.num += ${value};`
					}
				},
				forced: true,
			}`);

/** 出牌阶段限 limit 次，将一张手牌当【杀】使用（额外一刀，不占出杀次数） */
const extraSha = ({ limit = 1 } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: ${limit},
				filter(event, player) {
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					const pick = await player
						.chooseCard({
							position: "h",
							selectCard: 1,
							forced: true,
							prompt: "将一张手牌当【杀】使用（不计入出杀次数）",
						})
						.forResult();
					if (!pick.bool || !pick.cards || !pick.cards.length) return;
					const result = await player
						.chooseTarget({
							forced: true,
							prompt: "选择【杀】的目标",
							filterTarget(card, player, target) {
								return player !== target && player.inRange(target);
							},
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) return;
					await player.useCard({ name: "sha" }, pick.cards, result.targets[0]).set("addCount", false);
				},
				ai: { order: 3, result: { player: 1 } },
			}`);

/** 受到伤害后回复 value 点，每回合限 times 次 */
const recoverAfterDamaged = ({ times = 1, value = 1 } = {}) =>
	raw(`{
				trigger: { player: ["damageEnd", "phaseBegin"] },
				filter(event, player, name) {
					if (name === "phaseBegin") return true;
					// 减伤把 num 打到 0 时 damageEnd 照样触发，必须显式排除，否则等于白回一点
					return event.num > 0 && player.getStorage("gu_recover", 0) < ${times} && player.isDamaged();
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setStorage("gu_recover", 0);
						return;
					}
					player.setStorage("gu_recover", player.getStorage("gu_recover", 0) + 1);
					player.recover(${value});
				},
			}`);

/** 出牌阶段限一次，弃一张牌，然后回复 1 点体力 */
const cleanse = () =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("he") > 0 && player.isDamaged();
				},
				async content(event, trigger, player) {
					const result = await player.chooseToDiscard("he", "弃置一张牌，然后回复1点体力", 1).forResult();
					if (result.bool) player.recover();
				},
				ai: { order: 4, result: { player: 1 } },
			}`);

/** 出牌阶段限一次，摸 count 张牌；cost>0 时先弃 cost 张 */
const drawPhaseUse = ({ count = 2, cost = 0 } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					${cost > 0 ? `return player.countCards("h") >= ${cost};` : "return true;"}
				},
				async content(event, trigger, player) {
					${cost > 0 ? `await player.chooseToDiscard("h", ${cost}, true).forResult();` : ""}
					player.draw(${count});
				},
				ai: { order: 2, result: { player: 1 } },
			}`);

/** 回合结束时可将最多 limit 张手牌置于武将牌上，每张令手牌上限 +1 */
const storeHandcard = ({ limit = 2 } = {}) =>
	raw(`{
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") > 0 && player.countMark("gu_store") < ${limit};
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseCard("h", "可将手牌置于武将牌上，每张令手牌上限+1", [1, ${limit}], false)
						.forResult();
					if (result.bool && result.cards && result.cards.length) {
						await player.discard(result.cards);
						player.addMark("gu_store", result.cards.length, true);
					}
				},
				mod: {
					maxHandcard(player, num) {
						return num + player.countMark("gu_store");
					},
				},
			}`);

/** 受到伤害后，伤害来源失去 value 点体力 */
const reflectDamage = ({ value = 1 } = {}) =>
	raw(`{
				trigger: { player: "damageEnd" },
				filter(event, player) {
					return event.source && event.source !== player && event.source.isAlive();
				},
				forced: true,
				content(event, trigger, player) {
					trigger.source.loseHp(${value});
				},
			}`);

/** 限定技：体力上限 +value，并回复 1 点 */
const gainMaxHp = ({ value = 1, __name = "蛊" } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				filter(event, player) {
					return true;
				},
				content(event, trigger, player) {
					player.awakenSkill(${JSON.stringify(__name)});
					player.gainMaxHp(${value});
					player.recover(1);
				},
				ai: { order: 5, result: { player: 2 } },
			}`);

/** 限定技：濒死时弃置所有手牌，回复至 1 点体力并摸一张牌 */
const zombieSave = ({ __name = "蛊" } = {}) =>
	raw(`{
				trigger: { player: "dying" },
				forced: true,
				limited: true,
				skillAnimation: true,
				animationColor: "metal",
				filter(event, player) {
					return true;
				},
				async content(event, trigger, player) {
					player.awakenSkill(${JSON.stringify(__name)});
					if (player.countCards("h") > 0) await player.discard(player.getCards("h"));
					player.recover(1 - player.hp);
					player.draw(1);
				},
			}`);

/** 你造成伤害后，令受伤角色失去 value 点体力 */
const poisonStrike = ({ value = 1 } = {}) =>
	raw(`{
				trigger: { source: "damageEnd" },
				filter(event, player) {
					return event.player && event.player.isAlive() && event.num > 0;
				},
				forced: true,
				content(event, trigger, player) {
					trigger.player.loseHp(${value});
				},
			}`);

/** 准备阶段观看一名其他角色的手牌 */
const scout = () =>
	raw(`{
				trigger: { player: "phaseZhunbeiBegin" },
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("观看一名其他角色的手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						await player.viewHandcards(result.targets[0]);
					}
				},
			}`);

/** 其他角色计算与你的距离 +value */
const guardOthers = ({ value = 1 } = {}) =>
	raw(`{
				mod: {
					globalTo(from, to, distance) {
						return distance + ${value};
					},
				},
			}`);

/** 出牌阶段限一次，令一名其他角色摸 count 张牌 */
const giveCard = ({ count = 1 } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("令一名其他角色摸${count}张牌", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						result.targets[0].draw(${count});
					}
				},
				ai: { order: 1, result: { player: 0.5 } },
			}`);

// ===== 批 2 新增：带破绽的护身、消耗型爆发、专属后勤、带代价的禁忌 =====

const natureFilter = (nature) =>
	nature === "any"
		? "return true"
		: nature === "normal"
			? "return typeof event.hasNature === 'function' && !event.hasNature()"
			: `return typeof event.hasNature === 'function' && event.hasNature(${JSON.stringify(nature)})`;

/** 减伤 + 禁用某类牌（铜皮：皮硬，但用不了【闪】）
 *  once > 0 时改为每回合只能减伤 once 次（二转的护身蛊必须能被砸穿，不能当墙）。 */
const armorForbid = ({ value = 1, nature = "normal", forbid = "shan", once = 0, key = "gu_forbid" } = {}) => {
	const natureCheck =
		nature === "any"
			? ""
			: nature === "normal"
				? "if (typeof event.hasNature !== 'function' || event.hasNature()) return false;"
				: `if (typeof event.hasNature !== 'function' || !event.hasNature(${JSON.stringify(nature)})) return false;`;
	return raw(`{
				trigger: { player: ["damageBegin3", "phaseBegin"] },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里（damage 事件的 event.name 恒为 "damage"）
					if (name === "phaseBegin") return player.countMark(${JSON.stringify(key)}) > 0;
					if (name && name !== "damageBegin3") return false;
					${natureCheck}
					${once ? `if (player.countMark(${JSON.stringify(key)}) >= ${once}) return false;` : ""}
					return true;
				},
				forced: true,
				content(event, trigger, player) {
					// content 的 event 是技能事件，trigger 是 damage / phaseBegin 事件
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark(${JSON.stringify(key)}, 0, false);
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					${once ? `player.addMark(${JSON.stringify(key)}, 1, false);` : ""}
					trigger.num = Math.max(0, trigger.num - ${value});
				},
				mod: {
					cardEnabled2(card) {
						if (get.name(card) === ${JSON.stringify(forbid)}) return false;
					},
				},
				ai: { neg: true },
			}`);
};

/** 减伤，但每回合只能减一次（铁皮：一层壳，多段伤害能砸穿） */
const armorOnce = ({ value = 1, key = "gu_armor", markOnHit = "" } = {}) => {
	// markOnHit：挨过一次伤害后挂标记，配合 distanceMod 的 unlessMark 做「受伤后失效」的破绽
	const hurt = JSON.stringify(markOnHit);
	const phaseGate = markOnHit
		? `return player.countMark(${JSON.stringify(key)}) > 0 || player.countMark(${hurt}) > 0;`
		: `return player.countMark(${JSON.stringify(key)}) > 0;`;
	const hitGate = markOnHit ? `return player.countMark(${hurt}) < 1;` : "return false;";
	const hitClear = markOnHit ? `player.setMark(${hurt}, 0, false);` : "";
	const hitSet = markOnHit ? `player.addMark(${hurt}, 1, false);` : "";
	return raw(`{
				trigger: { player: ["damageBegin3", "damageEnd", "phaseBegin"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") {
						${phaseGate}
					}
					if (name === "damageEnd") {
						${hitGate}
					}
					if (name && name !== "damageBegin3") return false;
					return player.countMark(${JSON.stringify(key)}) < 1;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark(${JSON.stringify(key)}, 0, false);
						${hitClear}
						return;
					}
					if (event.triggername === "damageEnd") {
						${hitSet}
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					player.addMark(${JSON.stringify(key)}, 1, false);
					trigger.num = Math.max(0, trigger.num - ${value});
				},
				ai: { neg: true },
			}`);
};

/** 减伤 + 手牌上限惩罚（青丝：缠丝护身，行动受限） */
const armorHandicap = ({ value = 1, nature = "normal", handicap = 1 } = {}) =>
	raw(`{
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					${natureFilter(nature)};
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(0, trigger.num - ${value});
				},
				mod: {
					maxHandcard(player, num) {
						return num - ${handicap};
					},
				},
				ai: { neg: true },
			}`);

/** 受伤时弃一张牌换减伤（兽皮：能护，但要付牌） */
const armorPay = ({ value = 1 } = {}) =>
	raw(`{
				trigger: { player: "damageBegin3" },
				filter(event, player) {
					return player.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					const result = await player.chooseToDiscard("he", "兽皮：弃置一张牌，令此伤害-1", 1).forResult();
					if (result.bool) trigger.num = Math.max(0, trigger.num - ${value});
				},
				ai: { neg: true },
			}`);

/** 减伤，手牌明显多于体力时更硬（铁骨：蓄势则坚，出手即散）
 *  gap：手牌要比体力多几张才吃到 bonus。默认 1（即"手牌 > 体力"），
 *  铁骨蛊传 2 —— 一转 1 血武将手牌几乎恒多于体力，gap=1 等于永远 -2，太硬。 */
const armorThick = ({ value = 1, bonus = 1, gap = 1 } = {}) =>
	raw(`{
				trigger: { player: "damageBegin3" },
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					let cut = ${value};
					if (player.countCards("h") >= player.hp + ${gap}) cut += ${bonus};
					trigger.num = Math.max(0, trigger.num - cut);
				},
				ai: { neg: true },
			}`);

/** 受到某类伤害 -value，之后必须弃一张牌（白玉：护罩挡伤，但每挡一次要拿真元去补）
 *  写法照官方「破体撼」（character/bingshi.js:1038）：弃牌和改数值都放在 content 里，
 *  直接调 chooseToDiscard 让它自己弃，不要 cost + chooseonly + modedDiscard 那一套——
 *  那条路在弃装备区的牌时会出问题（弃了牌但 damageBegin3 的数值没改）。
 *  selectCard 写成函数是为了绕开 chooseToDiscard 的 autochoose：forced 且 selectCard 是
 *  固定数字时框架会直接替玩家把牌弃掉，玩家就没得挑了。没牌时直接减伤，不要求弃牌。 */
const armorCostCard = ({ value = 1, nature = "normal" } = {}) => {
	const natureCheck =
		nature === "any"
			? "return true"
			: nature === "normal"
				? "return typeof event.hasNature === 'function' && !event.hasNature()"
				: `return typeof event.hasNature === 'function' && event.hasNature(${JSON.stringify(nature)})`;
	return raw(`{
				trigger: { player: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.player || !event.player.isAlive()) return false;
					if (!event.num || event.num <= 0) return false;
					${natureCheck};
				},
				async content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					if (player.hasDiscardableCards(player, "he")) {
						const result = await player
							.chooseToDiscard({
								forced: true,
								position: "he",
								selectCard: () => [1, 1],
								// 这里是锁定技的**强制弃牌框**，不是"是否发动"的询问。
								// 用 get.prompt2 会生成"是否发动【花甲】？"当标题，看着像可选，改陈述句。
								prompt: "【" + get.translation(event.skill) + "】须弃置一张牌",
								prompt2: "锁定技：弃一张牌，令此伤害-${value}",
							})
							.forResult();
						if (!result.cards || !result.cards.length) return;
					}
					trigger.num = Math.max(0, trigger.num - ${value});
				},
				ai: { neg: true },
			}`);
};

/** 其他角色受到伤害时，你可弃一张牌令此伤害 -value，每回合限一次（月衣：替他挡一刀）
 *  同 armorCostCard：弃牌与改数值都在 content 里，chooseToDiscard 自己弃。
 *  这里不 forced，玩家可以取消；取消则不改数值。每回合限一次用框架自带 usable 计数。
 *  两个必须点：①自己当伤害来源时不过问——自己打出去的刀没有替对面挡的道理（实机确认过
 *  打敌人时也会弹框）；②非锁定技必须给 check，否则托管代理没法决策这个询问，整局会挂在
 *  "是否发动"上永远不推进（实机确认：画面计时在走、事件不动）。check 只替友方挡。 */
const guardOtherDamage = ({ value = 1 } = {}) =>
	raw(`{
				trigger: { global: "damageBegin3" },
				usable: 1,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.player || event.player === player || !event.player.isAlive()) return false;
					if (event.source === player) return false;
					if (!event.num || event.num <= 0) return false;
					return player.hasDiscardableCards(player, "he");
				},
				check(event, player) {
					if (!event || !event.player) return false;
					if (event.source === player) return false;
					return player.isFriendOf(event.player);
				},
				async content(event, trigger, player) {
					if (!trigger || !trigger.player || trigger.player === player) return;
					if (trigger.source === player) return;
					if (!trigger.num || trigger.num <= 0) return;
					const result = await player
						.chooseToDiscard({
							position: "he",
							selectCard: () => [1, 1],
							prompt: get.prompt2(event.skill),
							prompt2: "弃置一张牌，令" + get.translation(trigger.player) + "受到的此伤害-${value}",
						})
						.forResult();
					if (!result.cards || !result.cards.length) return;
					trigger.num = Math.max(0, trigger.num - ${value});
				},
				ai: { neg: true },
			}`);

/** 属性伤害 -value，普通伤害 +penalty（清热：专克属性，怕刀剑） */
const armorTrade = ({ value = 1, penalty = 1 } = {}) =>
	raw(`{
				trigger: { player: "damageBegin3" },
				forced: true,
				content(event, trigger, player) {
					// content 的 event 是技能事件（阶段名看 event.triggername），伤害数值在 trigger 上
					if (!trigger || event.triggername !== "damageBegin3") return;
					if (typeof trigger.hasNature !== "function" || trigger.hasNature()) trigger.num = Math.max(0, trigger.num - ${value});
					else trigger.num += ${penalty};
				},
			}`);

/** 出牌阶段开始蓄力，本回合第一张【杀】伤害 +value（蛮力天牛：只能维持几个呼吸）
 *  「第一张【杀】」按"使用"算，不按"命中"算：被闪掉的杀也要把蓄力用掉，
 *  否则连弩连打时蓄力会一直留到最后一张命中的杀上（实测：两张杀被闪、第三张火杀才吃到 +2）。 */
const burstSha = ({ value = 2 } = {}) =>
	raw(`{
				trigger: { player: ["phaseUseBegin", "useCard"], source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseUseBegin") return true;
					if (name === "useCard") {
						return player.countMark("gu_burst") > 0 && !!event.card && get.name(event.card) === "sha";
					}
					return !!player.getStorage("gu_burst_card") && !!event.card && event.card === player.getStorage("gu_burst_card");
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseUseBegin") {
						player.setMark("gu_burst", 1, false);
						player.setStorage("gu_burst_card", null);
						return;
					}
					if (event.triggername === "useCard") {
						player.setMark("gu_burst", 0, false);
						player.setStorage("gu_burst_card", trigger.card);
						return;
					}
					player.setStorage("gu_burst_card", null);
					trigger.num += ${value};
				},
			}`);

/** 出牌阶段限一次，移去 cost 个指定标记，本回合下一张【杀】伤害 +value（气囊：憋住的气一口气放掉）
 *  伤害结算交给 burstHit 子技能：enable 和 trigger 挤在同一个技能对象里时，无名杀按主动技走 content，
 *  形参 trigger 是空的，触发器形同虚设（实测 filter 通过、content 里的加伤一行永远不执行）。 */
const markBurst = ({ key = "gu_qi", cost = 2, charge = "gu_burst", sub = "" } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				${sub ? `group: [${JSON.stringify(sub)}],` : ""}
				filter(event, player) {
					return player.countMark(${JSON.stringify(key)}) >= ${cost};
				},
				async content(event, trigger, player) {
					player.removeMark(${JSON.stringify(key)}, ${cost}, false);
					player.addMark(${JSON.stringify(charge)}, 1, false);
					${sub ? `if (!player.hasSkill(${JSON.stringify(sub)})) player.addSkill(${JSON.stringify(sub)});` : ""}
				},
				ai: { order: 3, result: { player: 1 } },
			}`);

/** 配 markBurst 的伤害结算子技能：纯触发（挂 group 里，随主技能一起获得），蓄力兑伤害
 *  同样按"使用"消耗蓄力（useCard），被闪也算用掉；回合开始清掉上一回合没用掉的残留。 */
const burstHit = ({ charge = "gu_burst", value = 2 } = {}) =>
	raw(`{
				trigger: { player: ["useCard", "phaseBegin"], source: "damageBegin3" },
				forced: true,
				silent: true,
				nopop: true,
				filter(event, player, name) {
					if (name === "phaseBegin") return player.countMark(${JSON.stringify(charge)}) > 0;
					if (name === "useCard") {
						return player.countMark(${JSON.stringify(charge)}) > 0 && !!event.card && get.name(event.card) === "sha";
					}
					return (
						!!player.getStorage(${JSON.stringify(charge + "_card")}) &&
						!!event.card &&
						event.card === player.getStorage(${JSON.stringify(charge + "_card")})
					);
				},
				async content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark(${JSON.stringify(charge)}, 0, false);
						player.setStorage(${JSON.stringify(charge + "_card")}, null);
						return;
					}
					if (event.triggername === "useCard") {
						player.setMark(${JSON.stringify(charge)}, 0, false);
						player.setStorage(${JSON.stringify(charge + "_card")}, trigger.card);
						return;
					}
					player.setStorage(${JSON.stringify(charge + "_card")}, null);
					trigger.num += ${value};
				},
			}`);

/** 回合开始时失去 value 点体力（血月：渗血） */
const hpDrain = ({ value = 1 } = {}) =>
	raw(`{
				trigger: { player: "phaseBegin" },
				forced: true,
				filter(event, player) {
					return player.hp > 1;
				},
				async content(event, trigger, player) {
					await player.loseHp(${value});
				},
			}`);

/** 每次使用【杀】后自己失去 value 点体力（炸雷：余震） */
const hpCostOnSha = ({ value = 1 } = {}) =>
	raw(`{
				trigger: { player: "useCard" },
				forced: true,
				filter(event, player) {
					return !!event.card && get.name(event.card) === "sha";
				},
				async content(event, trigger, player) {
					await player.loseHp(${value});
				},
			}`);

/** 【杀】造成伤害后，对受伤者距离 range 内除受伤者外的其他角色各造成 value 点属性伤害（炸雷：爆裂）
 *  半径以「被炸伤的那个人」为圆心，不是以技能持有者为圆心：
 *  否则旁边的队友会被无条件误伤，而单挑时永远没有可溅射对象。 */
const aoeOnHit = ({ value = 1, range = 1, nature = "thunder" } = {}) =>
	raw(`{
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					if (!event.card || get.name(event.card) !== "sha" || event.num <= 0) return false;
					return game.hasPlayer(
						(current) => current !== player && current !== event.player && current.isAlive() && event.player.distanceTo(current) <= ${range}
					);
				},
				async content(event, trigger, player) {
					const targets = game.filterPlayer(
						(current) => current !== player && current !== trigger.player && current.isAlive() && trigger.player.distanceTo(current) <= ${range}
					);
					for (const target of targets) {
						await target.damage(${value}, ${JSON.stringify(nature)}, player);
					}
				},
			}`);

/** 出牌阶段限一次，对距离 range 内其他角色各造成 value 点伤害（横冲 / 蝠群）
 *  传 mark 时，发动后给自己挂一枚该标记，供「用过后才生效」的代价技能读取 */
const aoeActive = ({ value = 1, range = 1, mark = "" } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.isAlive() && player.distanceTo(current) <= ${range});
				},
				async content(event, trigger, player) {
					const targets = game.filterPlayer((current) => current !== player && current.isAlive() && player.distanceTo(current) <= ${range});
					for (const target of targets) {
						await target.damage(${value}, undefined, player);
					}
					${mark ? `player.addMark(${JSON.stringify(mark)}, 1, false);` : ""}
				},
				ai: { order: 3, result: { player: 1 } },
			}`);

/** 【杀】造成伤害后令目标翻面（直撞：冲势） */
const turnOverOnHit = () =>
	raw(`{
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					return (
						!!event.card &&
						get.name(event.card) === "sha" &&
						event.num > 0 &&
						event.player.isAlive() &&
						!event.player.isTurnedOver()
					);
				},
				async content(event, trigger, player) {
					await trigger.player.turnOver();
				},
			}`);

/** 锁定：游戏开始时体力上限 -hp，此后你使用【杀】造成的伤害 +value（刀翅血蝠：孤雄——独食一口，自己也薄一层） */
const damageForHp = ({ value = 1, hp = 1 } = {}) =>
	raw(`{
				trigger: { player: "gameStart", source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name === "gameStart") return true;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "gameStart") {
						player.loseMaxHp(${hp});
						return;
					}
					trigger.num += ${value};
				},
			}`);

/** 【杀】伤害 +value，但每回合只能使用 limit 张【杀】（熊力：一熊之力，一次全力） */
const shaOnce = ({ value = 1, limit = 1 } = {}) =>
	raw(`{
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += ${value};
				},
				mod: {
					cardUsable(card, player, num) {
						if (get.name(card) === "sha") return Math.min(num, ${limit});
					},
				},
			}`);

/** 出牌阶段限一次弃一张牌，令本回合【杀】伤害 +value（棕熊本力：更猛也更吃真元） */
const paySha = ({ value = 2 } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name === "damageBegin3") {
						return !!event.card && get.name(event.card) === "sha" && player.countMark("gu_pay") > 0;
					}
					if (name) return false;
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					// 同一个技能有两条路径：出牌阶段主动发动（triggername 为空）与伤害触发
					if (trigger && event.triggername === "damageBegin3") {
						player.setMark("gu_pay", 0, false);
						trigger.num += ${value};
						return;
					}
					const result = await player.chooseToDiscard("h", "棕熊本力：弃一张手牌，令本回合你的【杀】伤害+${value}", 1, true).forResult();
					if (result.bool) player.addMark("gu_pay", 1, false);
				},
				trigger: { source: "damageBegin3" },
				forced: true,
				ai: { order: 3, result: { player: 1 } },
			}`);

/** 【杀】伤害 +base；每以【杀】造成一次伤害，加成 +step（鳄力：用得越久，力气越沉）
 *  oncePerTurn：每回合最多涨一次（血颅·洗练：反复洗练，但不许一回合内暴涨） */
const growSha = ({ base = 1, step = 1, max = 3, oncePerTurn = false } = {}) => {
	const turnTrigger = oncePerTurn ? `, player: "phaseBegin"` : "";
	const turnFilter = oncePerTurn
		? `if (name === "phaseBegin") return player.countMark("gu_grow_turn") > 0;`
		: "";
	const growGate = oncePerTurn ? ` && player.countMark("gu_grow_turn") < 1` : "";
	const turnSet = oncePerTurn ? `player.addMark("gu_grow_turn", 1, false);` : "";
	const turnClear = oncePerTurn
		? `if (event.triggername === "phaseBegin") {
						player.setMark("gu_grow_turn", 0, false);
						return;
					}`
		: "";
	return raw(`{
				trigger: { source: ["damageBegin3", "damageEnd"]${turnTrigger} },
				forced: true,
				filter(event, player, name) {
					${turnFilter}
					if (!event.card || get.name(event.card) !== "sha") return false;
					if (name === "damageEnd") return event.num > 0 && player.countMark("gu_grow") < ${max}${growGate};
					if (name && name !== "damageBegin3") return false;
					return true;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					${turnClear}
					if (event.triggername === "damageEnd") {
						player.addMark("gu_grow", ${step}, false);
						${turnSet}
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					trigger.num += ${base} + player.countMark("gu_grow");
				},
			}`);
};

/** 手牌当【杀】，造成伤害后摸一张（花豕：比天牛久，能续） */
const shaConvert = ({ limit = 1 } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: ${limit},
				filter(event, player, name) {
					if (name === "damageEnd") {
						return !!event.card && get.name(event.card) === "sha" && event.num > 0;
					}
					if (name) return false;
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					if (trigger && event.triggername === "damageEnd") {
						player.draw();
						return;
					}
					await player.chooseToUse({
						prompt: "将一张手牌当【杀】使用",
						filterCard() {
							return true;
						},
						selectCard: 1,
						viewAs: { name: "sha" },
						filterTarget(card, player, target) {
							return player !== target;
						},
					}).forResult();
				},
				trigger: { source: "damageEnd" },
				forced: true,
				ai: { order: 3, result: { player: 1 } },
			}`);

/** 出牌阶段限 limit 次，将【闪】当【杀】使用（黑鬃：不能闪，那就把闪当鬃刺出去） */
const shanAsSha = ({ limit = 2 } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: ${limit},
				filter(event, player) {
					return player.countCards("h", { name: "shan" }) > 0;
				},
				filterCard(card) {
					return get.name(card) === "shan";
				},
				selectCard: 1,
				position: "h",
				viewAs: { name: "sha" },
				prompt: "将一张【闪】当【杀】使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: { order: 4, result: { target: -1 } },
			}`);

/** 【杀】无距离限制；对装备区有牌的角色伤害 +value（骨枪：射程远、够穿透） */
const rangePierce = ({ range = 9, value = 1 } = {}) =>
	raw(`{
				mod: {
					attackRange(player, num) {
						return num + ${range};
					},
				},
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event) {
					return !!event.card && get.name(event.card) === "sha" && event.player.countCards("e") > 0;
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += ${value};
				},
			}`);

/** 【杀】造成伤害后，若目标手牌多于你，弃其一张（骨竹：挑拨） */
const pickOnHit = () =>
	raw(`{
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					return !!event.card && get.name(event.card) === "sha" && event.num > 0 && event.player.countCards("h") > player.countCards("h");
				},
				async content(event, trigger, player) {
					// 必须带 filterOk：否则命中 content.js 的 directFilter 捷径，directh 为真时直接 randomGets(1)
					// 随机抽走一张，玩家看不到选择框（强制 but 可选，靠 filterOk 恒真保证不可取消）
					await player.discardPlayerCard({ target: trigger.player, position: "h", forced: true, filterOk: () => true });
				},
			}`);

/** 造成伤害后给目标叠「毒」；其回合结束时若「毒」达 need，失去 value 点体力并清空（寡妇蛛） */
const poisonStack = ({ need = 2, value = 1 } = {}) =>
	raw(`{
				trigger: { source: "damageEnd", global: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name === "damageEnd") return event.num > 0;
					if (name && name !== "phaseEnd") return false;
					return !!event.player && event.player.hasMark("gu_poison") && event.player.countMark("gu_poison") >= ${need};
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "damageEnd") {
						trigger.player.addMark("gu_poison", 1, false);
						// 毒是双方都要盯着的公开资源，不画图标玩家根本数不清层数
						trigger.player.markSkill("毒");
						return;
					}
					if (event.triggername !== "phaseEnd") return;
					const target = trigger.player;
					if (!target) return;
					target.setMark("gu_poison", 0, false);
					target.unmarkSkill("毒");
					// 免疫走官方技能标签：任何 ai.guPoisonImmune === true 的技能都能扛下这次结算
					// （实测 trigger: { player: "loseHp" } 收不到 player.loseHp() 造的事件，filter 一次都不会被调用）
					if (target.hasSkillTag("guPoisonImmune")) {
						game.log(target, "以毒抗抵下了「毒」");
						return;
					}
					target.loseHp(${value});
				},
			}`);

/** 锁定技：因「毒」失去体力时，防止之（毒蝎：毒抗）
 *  只提供官方技能标签 `guPoisonImmune`，结算侧由 poisonStack 消费（单向依赖：毒不认识毒抗，只认识这个标签）。 */
const poisonImmune = () =>
	raw(`{
				locked: true,
				ai: { guPoisonImmune: true },
			}`);

/** 造成伤害后，令受伤角色弃一张牌（红针蝎：蝎毒麻痹） */
const stingDiscard = () =>
	raw(`{
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event) {
					return event.num > 0 && event.player.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					await player.discardPlayerCard({ target: trigger.player, position: "he", forced: true, filterOk: () => true });
				},
			}`);

/** 受伤后可弃一张牌判定，红色则回复 1 点（草人：自愈很轻） */
const judgeRecoverPay = () =>
	raw(`{
				trigger: { player: "damageEnd" },
				filter(event, player) {
					return event.num > 0 && player.countCards("h") > 0 && player.isDamaged();
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "草人：弃一张手牌，展开判定，红色则回复1点体力", 1).forResult();
					if (!pay.bool) return;
					const result = await player.judge((card) => (get.color(card) === "red" ? 1 : -1)).forResult();
					if (result.judge > 0) player.recover();
				},
			}`);

/** 出牌阶段限一次，看一名角色手牌并弃其一张黑色牌（净水：净化异种气息） */
const purgeCard = () =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("净水：观看一名角色的手牌，并弃置其一张黑色牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					await player.viewHandcards(target);
					if (target.countCards("h", { color: "black" }) > 0) {
						await player.discardPlayerCard(target, { color: "black" }, "h", true);
					}
				},
				ai: { order: 1, result: { player: 0.5 } },
			}`);

/** 出牌阶段限一次，弃一张手牌令一名已受伤角色回复 1 点（饭袋：存粮救人） */
const healOther = () =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current.isDamaged());
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "饭袋：弃一张手牌，令一名已受伤角色回复1点体力", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("令一名已受伤角色回复1点体力", (card, player, target) => {
							return target.isDamaged();
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) result.targets[0].recover();
				},
				ai: { order: 1, result: { player: 1 } },
			}`);

/** 出牌阶段限一次，交给一名其他角色一张手牌，然后摸一张（纸鹤：传信要有回信） */
const sendDraw = ({ label = "纸鹤" } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const card = await player.chooseCard("h", ${JSON.stringify(label + "：将一张手牌交给一名其他角色，然后你摸一张牌")}, 1).forResult();
					if (!card.bool) return;
					const result = await player
						.chooseTarget("选择一名其他角色", (c, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await result.targets[0].gain(card.cards, player);
					player.draw();
				},
				ai: { order: 1, result: { player: 1 } },
			}`);

/** 出牌阶段限一次，看一名其他角色手牌；代价是本回合不能使用【杀】（留影：记录要专注） */
/** 出牌阶段限一次：观看一名其他角色的手牌，本回合不能使用【杀】（留影存声：留影）
 *  三个坑：
 *  1. "本回合"用 game.phaseNumber（全局阶段序号）判定，不用 player.phaseNumber ——
 *     后者只在自己进入阶段时递增，跨到别人回合时值不变，禁杀会一直带到下个自己回合。
 *  2. 不能挂 phaseEnd 触发器去清标记：会跟同一时机的其它技能（余音）抢排序，每回合弹
 *     "选择下一个触发的技能"。
 *  3. 只能拦"使用"，不能拦"打出"：卡牌的 cardEnabled2 同时被 cardEnabled 和
 *     cardRespondable 读取（library/index.js:11055 / 11109），不判 _status.currentPhase
 *     的话，别人回合的南蛮入侵/决斗要你打出【杀】也会变灰。
 *  另：代价必须实付，本回合已经出过【杀】就不能再发动。 */
const viewNoSha = ({ key = "gu_view" } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					if (player.countUsed("sha") > 0) return false;
					if (_status.currentPhase === player && player.storage[${JSON.stringify(key)}] === game.phaseNumber) return false;
					return game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("留影存声：观看一名其他角色的手牌，本回合你不能使用【杀】", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await player.viewHandcards(result.targets[0]);
					// 记下发动时的全局阶段序号，跨进下一个阶段自动失效
					player.storage[${JSON.stringify(key)}] = game.phaseNumber;
				},
				mod: {
					cardEnabled2(card, player) {
						if (get.name(card) !== "sha") return;
						// 别人回合里的"打出【杀】"（南蛮入侵、决斗）不受留影影响
						if (_status.currentPhase !== player) return;
						if (player.storage[${JSON.stringify(key)}] !== game.phaseNumber) return;
						return false;
					},
				},
				ai: { order: 1, result: { player: 0.5 } },
			}`);

/** 出牌阶段限一次，弃一张手牌令一名角色弃一张牌（闪光：白光刺目，双双手忙脚乱） */
const blindDiscard = () =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player && current.countCards("he") > 0);
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "闪光：弃一张手牌，令一名角色弃置一张牌", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("令一名角色弃置一张牌", (card, player, target) => {
							return target !== player && target.countCards("he") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await result.targets[0].chooseToDiscard("he", true);
				},
				ai: { order: 2, result: { player: 0.5 } },
			}`);

/** 其他角色到你距离 +value；你使用【杀】后本回合失效（隐石：一动手就暴露） */
const hideDistance = ({ value = 1, key = "gu_hide" } = {}) =>
	raw(`{
				mod: {
					globalTo(from, to, distance) {
						if (to.countMark(${JSON.stringify(key)}) > 0) return distance;
						return distance + ${value};
					},
				},
				trigger: { player: ["useCard", "phaseEnd"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseEnd") return player.countMark(${JSON.stringify(key)}) > 0;
					if (name && name !== "useCard") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseEnd") {
						player.setMark(${JSON.stringify(key)}, 0, false);
						return;
					}
					if (event.triggername !== "useCard") return;
					player.setMark(${JSON.stringify(key)}, 1, false);
				},
			}`);

/** 受伤后伤害来源弃一张牌（影殇：承受十分之一） */
const reflectDiscard = () =>
	raw(`{
				trigger: { player: "damageEnd" },
				forced: true,
				filter(event, player) {
					return event.num > 0 && !!event.source && event.source !== player && event.source.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					await player.discardPlayerCard({ target: trigger.source, position: "he", forced: true, filterOk: () => true });
				},
			}`);

/** 限定技：上限 +up 并回复 up；之后每回合结束弃一张牌，无牌则失去 1 点体力（石窍：榨干底蕴）
 *  "用掉之后每回合弃一张牌"是一段持续触发，和 mod 一样会因为 awakenSkill 禁掉技能而消失，
 *  所以拆成独立的隐藏技能 <技能名>_awaken，发动时 addSkill 挂上去（官方 sp.js:6168 OL庄荣同款）。 */
const desperateHp = ({ up = 2, __name } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				filter(event, player) {
					return !player.awakenedSkills.includes(${JSON.stringify(__name)});
				},
				content(event, trigger, player) {
					player.awakenSkill(${JSON.stringify(__name)});
					player.addMark("gu_desperate", 1, false);
					player.gainMaxHp(${up});
					player.recover(${up});
					player.addSkill(${JSON.stringify(__name)} + "_awaken");
				},
				ai: { order: 5, result: { player: 2 } },
			}`);

/** 限定技：上限 +up 并回复 up；之后手牌上限 -handicap（十年寿：以寿命换身板 / 千年寿：续寿）
 *  为什么不再用 enableSkill 复活自己：awakenSkill 会把技能整个写进 disabledSkills
 *  （player.js:11197 → disableSkill(skill+"_awake", skill)），而 game.filterSkills（game/index.js:9600）
 *  第一件事就是把 disabledSkills 里的技能从 getSkills 里删掉；getModableSkills 也走 getSkills，
 *  于是"挂在同一个技能对象上的 maxHandcard 修正"必然跟着失效。
 *  官方解法是把后续效果交给一只常驻的隐藏技能（sp.js:6168 OL庄荣 addSkill("olzhuangrong_awaken")、
 *  clan.js:5755 族铭戒 init 里 addSkill 记录技能）：本技能只负责"发动一次"，
 *  修正搬到 <技能名>_mod 上——那个技能 charlotte 隐藏、永不会被禁，靠 awakenedSkills 判断本体用掉没有。 */
const lifeHp = ({ up = 2, handicap = 2, __name } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				init(player) {
					player.addSkill(${JSON.stringify(__name)} + "_mod");
				},
				filter(event, player) {
					return !player.awakenedSkills.includes(${JSON.stringify(__name)});
				},
				content(event, trigger, player) {
					player.awakenSkill(${JSON.stringify(__name)});
					player.gainMaxHp(${up});
					player.recover(${up});
					player.addMark("gu_life", 1, false);
					// 寿元层数直接决定手牌上限 -2 是否生效，必须可见
					// 标记伪技能叫"寿元层"：原名"寿元"会和本技能名撞，把技能整个覆盖（见 build.mjs markSkills）
					player.markSkill("寿元层");
				},
				ai: { order: 5, result: { player: 2 } },
			}`);

/** 限定技：上限 +up 并回复 up；之后不能使用【桃】（青铜舍利：断了后路）
 *  注意：awakenSkill 会把技能本身 disable（player.js:11228 用技能名做 disabledSkills 的键），
 *  而本技能的 mod 也在同一个技能对象上——不补 enableSkill 的话，「之后不能使用【桃】」整条会失效。
 *  修法：awaken 之后立刻 enableSkill 把它放回来保住 mod，一次性改由 awakenedSkills 判断。 */
/**
 * 限定技：一次性拔高体力上限（舍利蛊）。
 * 用掉即废，**不要**再调 enableSkill(name + "_awake")：那会把 awakenSkill 刚写进
 * disabledSkills 的值清掉，技能当场复活、按钮不置灰（2.45 实机现象）。
 * 原先挂在 mod 上的"不能再出【桃】"也一并去掉——技能被禁用后 mod 本来就不参与计算，
 * 而原著里的舍利蛊也只有"一次性"这一个代价，没有禁桃这回事。
 */
const relicHp = ({ up = 1, __name } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "metal",
				filter(event, player) {
					return !player.awakenedSkills.includes(${JSON.stringify(__name)});
				},
				content(event, trigger, player) {
					player.awakenSkill(${JSON.stringify(__name)});
					player.gainMaxHp(${up});
					player.recover(${up});
					player.addMark("gu_relic", 1, false);
				},
				ai: { order: 5, result: { player: 2 } },
			}`);

/** 限定技：濒死时弃光手牌，回复至 to 点；之后手牌上限 -handicap（游僵：僵尸僵硬）
 *  同 lifeHp：手牌上限修正搬到 <技能名>_mod 影子技能上，本体才能真变灰。 */
const zombieV2 = ({ to = 2, handicap = 1, __name } = {}) =>
	raw(`{
				trigger: { player: "dying" },
				forced: true,
				limited: true,
				skillAnimation: true,
				animationColor: "metal",
				init(player) {
					player.addSkill(${JSON.stringify(__name)} + "_mod");
				},
				filter(event, player) {
					return !player.awakenedSkills.includes(${JSON.stringify(__name)});
				},
				async content(event, trigger, player) {
					player.awakenSkill(${JSON.stringify(__name)});
					if (player.countCards("h") > 0) await player.discard(player.getCards("h"));
					player.recover(${to} - player.hp);
					player.addMark("gu_zombie", 1, false);
				},
			}`);

/** 限定技用掉之后的手牌上限修正（lifeHp / zombieV2 的影子技能）
 *  被 awakenSkill 禁掉的技能会连同它的 mod 一起从 getSkills 里消失（game/index.js:9600），
 *  所以修正单独放在这只 charlotte 隐藏技能上：本体 init 时 addSkill 挂上，它自己永不被禁。
 *  owner = 本体技能名，用它判断"已经用掉了没有"。 */
const awakenHandicapMod = ({ handicap = 2, owner } = {}) =>
	raw(`{
				charlotte: true,
				mod: {
					maxHandcard(player, num) {
						return num - (player.awakenedSkills.includes(${JSON.stringify(owner)}) ? ${handicap} : 0);
					},
				},
			}`);

/** 石窍用掉之后：每回合结束时弃一张牌，无牌则失去 1 点体力（desperateHp 的影子技能） */
const desperateAwaken = ({ __name } = {}) =>
	raw(`{
				charlotte: true,
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player) {
					return player.hasMark("gu_desperate");
				},
				content(event, trigger, player) {
					if (player.countCards("he") > 0) player.chooseToDiscard("he", true);
					else player.loseHp(1);
				},
			}`);

/** 出牌阶段限一次，弃一张手牌，令一名角色获得一个「毒」（爱生离） */
const poisonGive = () =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "弃置一张手牌，令一名角色获得一个「毒」", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("令一名角色获得一个「毒」标记", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						result.targets[0].addMark("gu_poison", 1, false);
					}
				},
				ai: { order: 4, result: { player: 1 } },
			}`);

/** 准备阶段，观看一名其他角色的一张随机手牌（蛇信） */
const randView = ({ label = "吐信" } = {}) =>
	raw(`{
				trigger: { player: "phaseZhunbeiBegin" },
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("观看一名其他角色的一张随机手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					const cards = target.getCards("h");
					if (!cards.length) return;
					const card = cards[Math.floor(Math.random() * cards.length)];
					await player.viewCards(${JSON.stringify(label + "：")} + get.translation(target) + " 的一张随机手牌", [card]);
				},
			}`);

/** 你受到伤害后，可弃置伤害来源一张牌（木魅：缠人，碰它就得掉东西） */
const hurtDiscardSource = () =>
	raw(`{
				trigger: { player: "damageEnd" },
				filter(event, player) {
					return event.num > 0 && !!event.source && event.source !== player && event.source.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					const source = trigger.source;
					if (!source || source.countCards("he") === 0) return;
					const result = await player.chooseBool("是否弃置伤害来源一张牌？").forResult();
					if (!result.bool) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await player.discardPlayerCard({ target: source, position: "he", forced: true, filterOk: () => true });
				},
			}`);

/** 成为普通锦囊牌的目标时，观看该牌使用者一张随机手牌；每回合限一次
 *  （目击：被谁点了名，就先把他看穿。延时锦囊的 type 本身就是 "delay"，
 *   只认 "trick" 天然把乐不思蜀、闪电排除在外，不必再查 subtype） */
const trickTargetPeek = ({ key = "gu_trickview" } = {}) =>
	raw(`{
				trigger: { player: ["phaseBegin"], target: ["useCardToTargeted"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") return player.countMark(${JSON.stringify(key)}) > 0;
					if (name && name !== "useCardToTargeted") return false;
					if (!event.card || !event.player || event.player === player) return false;
					if (get.type(event.card) !== "trick") return false;
					if (player.countMark(${JSON.stringify(key)}) > 0) return false;
					return event.player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark(${JSON.stringify(key)}, 0, false);
						return;
					}
					const src = trigger.player;
					if (!src || src.countCards("h") === 0) return;
					player.addMark(${JSON.stringify(key)}, 1, false);
					if (typeof game.log === "function") game.log(player, "观看了", src, "的一张手牌");
					const cards = src.getCards("h");
					const card = cards[Math.floor(Math.random() * cards.length)];
					// 不走 player.viewCards：它内部靠 ui.create.confirm 等玩家点确定，
					// 在 useCardToTargeted 这种牌处理中途拿不到控制条，按钮不出现、事件还会挂住。
					// 这里自己开对话框，按固定时长停住，谁也顶不掉。
					if (player !== game.me) return;
					if (typeof game.addCardKnower === "function") game.addCardKnower([card], player);
					const dialog = ui.create.dialog(get.translation(src) + " 的一张随机手牌", [card]);
					await new Promise((resolve) => {
						setTimeout(resolve, typeof _status !== "undefined" && _status.auto ? 700 : 2400);
					});
					try {
						dialog.close();
					} catch (error) {}
				},
			}`);

/** 你造成 nature 属性伤害后，观看受伤角色的一张随机手牌（电眼：霹雳过处，底细自现） */
const naturePeek = ({ nature = "thunder" } = {}) =>
	raw(`{
				trigger: { source: "damageEnd" },
				filter(event, player, name) {
					if (name && name !== "damageEnd") return false;
					if (!event.num || event.num <= 0) return false;
					if (typeof event.hasNature !== "function" || !event.hasNature(${JSON.stringify(nature)})) return false;
					return !!event.player && event.player !== player && event.player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					const target = trigger.player;
					if (!target || target.countCards("h") === 0) return;
					if (typeof game.log === "function") game.log(player, "观看了", target, "的一张手牌");
					const cards = target.getCards("h");
					const card = cards[Math.floor(Math.random() * cards.length)];
					if (player !== game.me) return;
					if (typeof game.addCardKnower === "function") game.addCardKnower([card], player);
					const dialog = ui.create.dialog(get.translation(target) + " 的一张随机手牌", [card]);
					await new Promise((resolve) => {
						setTimeout(resolve, typeof _status !== "undefined" && _status.auto ? 700 : 2400);
					});
					try {
						dialog.close();
					} catch (error) {}
				},
			}`);

/** 回合结束获得一个标记，上限 limit（九叶生机草「叶」／气囊蛊「气」） */
const leafToken = ({ limit = 3, key = "gu_leaf" } = {}) =>
	raw(`{
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player) {
					return player.countMark(${JSON.stringify(key)}) < ${limit};
				},
				content(event, trigger, player) {
					player.addMark(${JSON.stringify(key)}, 1, false);
				},
			}`);

/** 开局先给 start 个标记，之后回合结束各获得一个，上限 limit（气囊蛊：一上场就憋着一口气） */
const leafTokenStart = ({ limit = 3, key = "gu_leaf", start = 1 } = {}) =>
	raw(`{
				trigger: { global: "gameStart", player: "phaseEnd" },
				forced: true,
				filter(event, player) {
					return player.countMark(${JSON.stringify(key)}) < ${limit};
				},
				content(event, trigger, player) {
					if (event.triggername === "gameStart") {
						player.addMark(${JSON.stringify(key)}, ${start}, false);
						return;
					}
					player.addMark(${JSON.stringify(key)}, 1, false);
				},
			}`);

/** 出牌阶段限一次，移去一个「叶」，令一名角色回复 1 点体力（九叶生机草） */
const leafHeal = () =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return (
						player.countMark("gu_leaf") > 0 && game.hasPlayer((current) => current.hp < current.maxHp)
					);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("移去一个「叶」，令一名角色回复1点体力", (card, player, target) => {
							return target.hp < target.maxHp;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					player.removeMark("gu_leaf", 1, false);
					result.targets[0].recover(1);
				},
				ai: { order: 4, result: { player: 2 } },
			}`);

/** 出牌阶段限一次，弃一张手牌，获得一名其他角色一张随机手牌（强取） */
const stealCard = () =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return (
						player.countCards("h") > 0 &&
						game.hasPlayer((current) => current !== player && current.countCards("h") > 0)
					);
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "弃置一张手牌，夺取一名角色的一张手牌", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("夺取一名其他角色的一张随机手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					const cards = target.getCards("h");
					if (!cards.length) return;
					const card = cards[Math.floor(Math.random() * cards.length)];
					await player.gain(card, target, "give");
				},
				ai: { order: 3, result: { player: 2 } },
			}`);

/** 造成伤害后回复 value 点体力，每回合限一次（游僵·吸血；血河蟒传 2） */
const lifesteal = ({ value = 1 } = {}) =>
	raw(`{
				trigger: { source: "damageEnd", player: "phaseBegin" },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") return player.countMark("gu_stealhp") > 0;
					if (name && name !== "damageEnd") return false;
					return event.num > 0 && player.countMark("gu_stealhp") < 1 && player.hp < player.maxHp;
				},
				content(event, trigger, player) {
					// 阶段名在 event.triggername；trigger 是 damage / phaseBegin 事件
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_stealhp", 0, false);
						return;
					}
					if (event.triggername !== "damageEnd") return;
					player.addMark("gu_stealhp", 1, false);
					player.recover(${value});
				},
			}`);

/** 拿一块，丢一块：加杀伤或加手牌上限，代价是某类牌彻底不能用（白豕 / 粉豕 / 狼吞） */
const plusBan = ({ sha = 0, maxHandcard = 0, ban = "" } = {}) => {
	const mods = [];
	if (maxHandcard)
		mods.push(`maxHandcard(player, num) {
						return num + ${maxHandcard};
					}`);
	if (ban)
		mods.push(`cardEnabled2(card) {
						if (get.name(card) === ${JSON.stringify(ban)}) return false;
					}`);
	const trigger = sha
		? `
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += ${sha};
				},`
		: "";
	return raw(`{
				mod: {
					${mods.join(",\n\t\t\t\t\t")}
				},${trigger}
				ai: { neg: true },
			}`);
};

/** 出牌阶段限一次，弃一张手牌，视为对距离 range 以内的角色使用【杀】 */
/** 出牌阶段限一次：弃一张牌视为对 range 内角色使用【杀】
 *  needUseLimit：是否受本回合出杀次数限制。player.useCard() 是直调，不走 chooseToUse 的
 *  可用性检查——不勾这个开关就能在已经出过【杀】之后再补一刀，等于白赚一张杀。 */
const summonSha = ({ range = 1, needUseLimit = false } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					${needUseLimit ? 'if (player.getCardUsable("sha") <= 0) return false;' : ""}
					return (
						player.countCards("h") > 0 &&
						game.hasPlayer((current) => current !== player && player.distanceTo(current) <= ${range})
					);
				},
				async content(event, trigger, player) {
					const discard = await player.chooseToDiscard("h", "弃置一张手牌", 1).forResult();
					if (!discard.bool) return;
					const result = await player
						.chooseTarget("视为对一名距离${range}以内的角色使用【杀】", (card, player, target) => {
							return target !== player && player.distanceTo(target) <= ${range};
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						await player.useCard({ name: "sha" }, result.targets[0], false);
					}
				},
				ai: { order: 3, result: { player: 1 } },
			}`);

/** 回合结束时若没有手牌则摸 count 张 */
const emptyDraw = ({ count = 2 } = {}) =>
	raw(`{
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player) {
					return player.countCards("h") === 0;
				},
				content(event, trigger, player) {
					player.draw(${count});
				},
			}`);

// ===== 批 6 新增（三转）：属性杀、控场、翻面、偏转 =====

/** 出牌阶段限 limit 次，将一张手牌当带属性的【杀】使用（雪球：冰属性的杀） */
const natureSha = ({ nature = "ice", limit = 1 } = {}) =>
	raw(`{
				enable: "chooseToUse",
				usable: ${limit},
				position: "h",
				filterCard() {
					return true;
				},
				selectCard: 1,
				viewAs: { name: "sha", nature: ${JSON.stringify(nature)} },
				prompt: "将一张手牌当" + get.translation(${JSON.stringify(nature)}) + "属性【杀】使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: {
					order: 3,
					result: { player: 1 },
					effect: { player: [1, 2] },
					threaten: 0.8,
				},
			}`);

/** 锁定技：你造成某属性伤害后，受伤角色跳过其下个出牌阶段（冰封 / 棺封）
 *  坑：翻面整回合跳过时出牌阶段事件根本不创建，skipList 里的 phaseUse 会残留到下一轮
 *  （实机：连着两轮都没得出牌）。所以额外挂 phaseBeforeStart 撤掉自己挂的那次 skip，phaseAfter 清标记。 */
const freezeOnHit = ({ nature = "ice" } = {}) =>
	raw(`{
				trigger: { source: "damageEnd", global: ["phaseBeforeStart", "phaseAfter"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBeforeStart") {
						const target = event.player;
						return !!target && target !== player && target.countMark("gu_freeze") > 0 && target.isTurnedOver();
					}
					if (name === "phaseAfter") {
						const target = event.player;
						return !!target && target !== player && target.countMark("gu_freeze") > 0;
					}
					if (name && name !== "damageEnd") return false;
					if (!event.num || event.num <= 0) return false;
					if (typeof event.hasNature !== "function" || !event.hasNature(${JSON.stringify(nature)})) return false;
					return !!event.player && event.player !== player && event.player.isAlive();
				},
				content(event, trigger, player) {
					if (event.triggername === "phaseBeforeStart") {
						const target = trigger.player;
						if (target.skipList && typeof target.skipList.includes === "function" && target.skipList.includes("phaseUse")) {
							target.skipList.remove("phaseUse");
						}
						target.setMark("gu_freeze", 0);
						return;
					}
					if (event.triggername === "phaseAfter") {
						trigger.player.setMark("gu_freeze", 0);
						return;
					}
					if (!trigger || event.triggername !== "damageEnd") return;
					trigger.player.setMark("gu_freeze", 1);
					trigger.player.skip("phaseUse");
				},
			}`);

/** 回合结束时若本回合未造成伤害，摸牌或回血（生机 / 余音：没动手就是在养） */
const idleReward = ({ kind = "draw", count = 1 } = {}) =>
	raw(`{
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseEnd") return false;
					return player.getHistory("sourceDamage", (evt) => evt.num > 0).length === 0;
				},
				content(event, trigger, player) {
					${
						kind === "recover"
							? "if (player.hp < player.maxHp) player.recover();"
							: `player.draw(${count});`
					}
				},
			}`);

/** 出牌阶段限一次，令一名角色本回合不能使用【杀】（缠绕：缠缚） */
const tangleSha = ({ extra = "缠缚", label = "缠绕", mark = "" } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget(${JSON.stringify(label + "：令一名角色本回合不能使用【杀】")}, (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					target.addTempSkill(${JSON.stringify(extra)}, { player: "phaseAfter" });
					${mark ? `player.addMark(${JSON.stringify(mark)}, 1, false);` : ""}
				},
				ai: { order: 2, result: { player: 0.5 } },
			}`);

/** 被施加的禁杀技能（不挂在武将上，由 tangleSha 临时赋予） */
const banShaAura = () =>
	raw(`{
				mod: {
					cardEnabled2(card) {
						if (get.name(card) === "sha") return false;
					},
					cardUsable(card, player, num) {
						if (get.name(card) === "sha") return 0;
					},
				},
			}`);

/** 出牌阶段限一次，令一名角色本回合不能使用锦囊牌（食言 / 乱心） */
const tangleTrick = ({ extra = "禁锦", label = "食言", mark = "" } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget(${JSON.stringify(label + "：令一名角色本回合不能使用锦囊牌")}, (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					target.addTempSkill(${JSON.stringify(extra)}, { player: "phaseAfter" });
					${mark ? `player.addMark(${JSON.stringify(mark)}, 1, false);` : ""}
				},
				ai: { order: 2, result: { player: 0.5 } },
			}`);

/** 被施加的禁锦囊技能（不挂在武将上，由 tangleTrick 临时赋予） */
const banTrickAura = () =>
	raw(`{
				mod: {
					cardEnabled2(card) {
						if (get.type2(card) === "trick") return false;
					},
				},
			}`);

/** 出牌阶段限一次，交给一名其他角色一张手牌，然后其摸 draw 张（元老：递一份人情） */
const handOff = ({ draw = 1, label = "元老" } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const card = await player.chooseCard("h", ${JSON.stringify(label + "：交给一名其他角色一张手牌，然后其摸一张牌")}, 1).forResult();
					if (!card.bool || !card.cards || !card.cards.length) return;
					const result = await player
						.chooseTarget("选择一名其他角色", (c, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await result.targets[0].gain(card.cards, player);
					result.targets[0].draw(${draw});
				},
				ai: { order: 1, result: { player: 0.8 } },
			}`);

/** 出牌阶段限一次，令一名角色翻面，然后其摸 count 张（光牢：锁住，但光总会透一点）
 *  count 传 0 就是纯翻面（蓝鸟冰棺：冰棺）。
 *  注意 count 用裸 ${count} 插值会把 0 变成空串，必须走 JSON.stringify。 */
const turnOverDraw = ({ count = 2, label = "光牢" } = {}) => {
	const prompt = count > 0 ? `${label}：令一名角色翻面，然后其摸${count}张牌` : `${label}：令一名角色翻面`;
	return raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget(${JSON.stringify(prompt)}, (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					await target.turnOver();
					target.draw(${JSON.stringify(count)});
				},
				ai: { order: 4, result: { player: 1 } },
			}`);
};

/** 当你成为【杀】的目标时，弃一张牌，将此【杀】转移给你攻击范围内的另一名角色（折射）
 *  写法对照官方「流离」（character/standard.js:1964）：触发键是 target + "useCardToTarget"，
 *  在 cost 阶段一次性选牌+选目标，content 里通过 trigger.getParent() 拿 useCard 事件改 targets。 */
const deflectSha = () =>
	raw(`{
				trigger: { target: "useCardToTarget" },
				filter(event, player, name) {
					if (name && name !== "useCardToTarget") return false;
					if (!event.card || get.name(event.card) !== "sha") return false;
					if (player.countCards("he") === 0) return false;
					return game.hasPlayer((current) => {
						return (
							current !== player &&
							current !== event.player &&
							player.inRange(current) &&
							!!lib.filter.targetEnabled(event.card, event.player, current)
						);
					});
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseCardTarget({
							filterCard: lib.filter.cardDiscardable,
							position: "he",
							prompt: "折射：弃置一张牌，将此【杀】转移给你攻击范围内的一名其他角色",
							source: trigger.player,
							card: trigger.card,
							filterTarget(card, player2, target) {
								const trigger2 = typeof _status !== "undefined" ? _status.event : null;
								if (!trigger2) return player2.inRange(target);
								if (target === player2) return false;
								if (trigger2.source && target === trigger2.source) return false;
								if (!player2.inRange(target)) return false;
								return !!lib.filter.targetEnabled(trigger2.card, trigger2.source, target);
							},
							ai1(card) {
								return get.value(card) + 6;
							},
							ai2(target) {
								return -get.attitude(get.player(), target) - 1;
							},
						})
						.forResult();
				},
				async content(event, trigger, player) {
					const target = event.targets && event.targets[0];
					const evt = trigger && typeof trigger.getParent === "function" ? trigger.getParent() : null;
					if (!target || !evt) return;
					if (evt.triggeredTargets2 && typeof evt.triggeredTargets2.remove === "function") {
						evt.triggeredTargets2.remove(player);
					}
					if (evt.targets) {
						evt.targets.remove(player);
						evt.targets.push(target);
					}
					if (event.cards && event.cards.length) await player.discard({ cards: event.cards });
				},
				ai: { neg: true },
			}`);

/** 锁定技：你使用【杀】无距离限制，且【杀】伤害 +value（聚光） */
const lightFocus = ({ value = 1 } = {}) =>
	raw(`{
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += ${value};
				},
				mod: {
					targetInRange(card, player) {
						if (card && get.name(card) === "sha") return true;
					},
				},
				ai: { neg: true },
			}`);

/** 你的【杀】造成伤害后摸 count 张（存声：记下这一击的回响） */
const shaHitDraw = ({ count = 1 } = {}) =>
	raw(`{
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageEnd") return false;
					if (!event.num || event.num <= 0) return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					player.draw(${count});
				},
			}`);

/** 你受到伤害后，对伤害来源造成 value 点无来源属性伤害（冰肌：寒气顺着伤口往里钻）
 *  range 限制"近身才反噬"，破绽是远程打你不吃这一下。 */
const auraDamage = ({ value = 1, nature = "ice", range = 1 } = {}) =>
	raw(`{
				trigger: { player: "damageEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageEnd") return false;
					if (!event.num || event.num <= 0) return false;
					if (!event.source || event.source === player || !event.source.isAlive()) return false;
					return player.distanceTo(event.source) <= ${range};
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageEnd") return;
					trigger.source.damage(${value}, "nosource", ${JSON.stringify(nature)});
				},
			}`);

/** 出牌阶段限一次，回复 value 点体力并摸 draw 张（胆识：壮魂。needDamaged 时要求已受伤） */
const selfHealDraw = ({ value = 1, draw = 1, needDamaged = true } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					${needDamaged ? "return player.hp < player.maxHp;" : "return true;"}
				},
				async content(event, trigger, player) {
					player.recover(${value});
					player.draw(${draw});
				},
				ai: { order: 3, result: { player: 1.5 } },
			}`);

/** 出牌阶段限一次，本回合你不能成为【杀】的目标（胆识：胆魄。临时技配 banShaTargetAura） */
const noShaTarget = ({ extra = "", label = "胆魄" } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return !player.hasSkill(${JSON.stringify(extra)});
				},
				async content(event, trigger, player) {
					player.addTempSkill(${JSON.stringify(extra)}, { player: "phaseAfter" });
					game.log(player, "发动了", "#g" + ${JSON.stringify(label)});
				},
				ai: { order: 3, result: { player: 1 } },
			}`);

/** 被施加的禁【杀】目标技（不挂在武将上，由 noShaTarget 临时赋予） */
const banShaTargetAura = () =>
	raw(`{
				mod: {
					targetEnabled(card) {
						if (get.name(card) === "sha") return false;
					},
				},
			}`);

/** 限定技：本回合手牌上限 +value（胆识：一瞬。临时技配 boostAura） */
const limitedHandcardBoost = ({ extra = "", value = 3, __name = "蛊" } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				filter(event, player, name) {
					if (name) return false;
					return true;
				},
				async content(event, trigger, player) {
					player.awakenSkill(${JSON.stringify(__name)});
					player.addTempSkill(${JSON.stringify(extra)}, { player: "phaseAfter" });
				},
				ai: { order: 4, result: { player: 1 } },
			}`);

/** 被施加的手牌上限加成技（不挂在武将上，由 limitedHandcardBoost 临时赋予） */
const boostAura = ({ value = 3 } = {}) =>
	raw(`{
				mod: {
					maxHandcard(player, num) {
						return num + ${value};
					},
				},
			}`);

/** 成为其他角色锦囊牌的目标时判定，若为指定颜色则此牌对你无效（言而无信：无信）
 *  写法对照官方证件「olshenhou」（character/collab.js:7084）：触发键 target + useCardToTargeted，
 *  无效化是把自己加进父事件的 excluded，而不是 cancel —— cancel 会把整张牌废掉，误伤其他目标。 */
const trickNegateJudge = ({ color = "black" } = {}) =>
	raw(`{
				trigger: { target: "useCardToTargeted" },
				filter(event, player, name) {
					if (name && name !== "useCardToTargeted") return false;
					if (!event.card) return false;
					if (event.player === player) return false;
					return get.type2(event.card) === "trick";
				},
				async content(event, trigger, player) {
					const result = await player.judge().forResult();
					if (!result.bool) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const c = result.color || (result.card ? get.color(result.card) : null);
					if (c !== ${JSON.stringify(color)}) return;
					const evt = trigger && typeof trigger.getParent === "function" ? trigger.getParent() : null;
					if (evt && evt.excluded && typeof evt.excluded.add === "function") {
						evt.excluded.add(player);
						game.log(player, "以", "#g无信", "将", evt.card || trigger.card, "挡开");
					}
				},
				ai: { neg: true },
			}`);

/** 回合结束时若身上有 key 标记，弃 count 张手牌并清标记（信尽 / 回声：用过就得清账） */
const markPhaseCost = ({ key = "gu_mark", count = 1 } = {}) =>
	raw(`{
				trigger: { player: "phaseAfter" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseAfter") return false;
					return player.countMark(${JSON.stringify(key)}) > 0;
				},
				async content(event, trigger, player) {
					player.setMark(${JSON.stringify(key)}, 0, false);
					if (player.countCards("h") === 0) return;
					await player.chooseToDiscard("h", ${count}, true).forResult();
				},
			}`);

/** 锁定技：回合开始时获得 1 个指定标记，上限 limit（草傀：草傀。与 leafToken 的区别是 phaseBegin） */
const puppetToken = ({ limit = 1, key = "gu_kui" } = {}) =>
	raw(`{
				trigger: { player: "phaseBegin" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseBegin") return false;
					return player.countMark(${JSON.stringify(key)}) < ${limit};
				},
				content(event, trigger, player) {
					player.addMark(${JSON.stringify(key)}, 1, false);
					// 傀是核心资源，必须画图标：addMark 内部只调 markSkill(gu_kui)，
					// 而 lib.skill 里没有 gu_kui 这个键，图标永远画不出来（实机表现就是"看不到傀"）。
					player.markSkill("傀");
				},
			}`);

/** 受到伤害时，可移去一个 key 标记，令此伤害 -value（草傀：替死） */
const puppetBlock = ({ key = "gu_kui", value = 2 } = {}) =>
	raw(`{
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.num || event.num <= 0) return false;
					return player.countMark(${JSON.stringify(key)}) > 0;
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseBool("替死：移去一个「傀」，令此伤害 -" + ${value} + "？")
						.set("choice", trigger.num >= ${value} || player.hp <= trigger.num)
						.forResult();
					if (!result.bool) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					player.removeMark(${JSON.stringify(key)}, 1, false);
					// 层数归零要把图标撤掉，否则会一直挂着一个"傀2"的死图标
					player.countMark(${JSON.stringify(key)}) > 0 ? player.markSkill("傀") : player.unmarkSkill("傀");
					trigger.num = Math.max(0, trigger.num - ${value});
				},
				ai: { neg: true },
			}`);

/** 锁定技：没有 key 标记时，受到的伤害 +value（草傀：枯草） */
const puppetFrail = ({ key = "gu_kui", value = 1 } = {}) =>
	raw(`{
				trigger: { player: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.num || event.num <= 0) return false;
					return player.countMark(${JSON.stringify(key)}) === 0;
				},
				content(event, trigger, player) {
					trigger.num += ${value};
				},
				ai: { neg: true },
			}`);

/** 限定技：体力上限 -value，本回合你的【杀】伤害额外加成（人兽葬生：葬生。子技配 zangShaBonus）
 *  同时挂一个 gu_zangsheng 标记，供「反噬」读一次后清空。 */
const sacrificeMaxHp = ({ extra = "", value = 1, __name = "蛊" } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "fire",
				filter(event, player, name) {
					if (name) return false;
					return player.maxHp > 1;
				},
				async content(event, trigger, player) {
					player.awakenSkill(${JSON.stringify(__name)});
					await player.loseMaxHp(${value});
					player.addTempSkill(${JSON.stringify(extra)}, { player: "phaseAfter" });
					player.addMark("gu_zangsheng", 1, false);
				},
				ai: { order: 5, result: { player: 2 } },
			}`);

/** 本回合你的【杀】伤害 +value（人兽葬生：葬生的子技，随回合结束移除） */
const zangShaBonus = ({ value = 3 } = {}) =>
	raw(`{
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					trigger.num += ${value};
				},
				ai: { neg: true },
			}`);

/** 锁定技：身上有 key 标记（发动过限定技）后，回合结束失去 value 点体力，然后标记清空（只结算一次）。
 *  人兽葬生：反噬 */

const backlash = ({ key = "gu_zangsheng", value = 1 } = {}) =>
	raw(`{
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseEnd") return false;
					return player.countMark(${JSON.stringify(key)}) > 0;
				},
				content(event, trigger, player) {
					player.removeMark(${JSON.stringify(key)}, player.countMark(${JSON.stringify(key)}));
					player.loseHp(${value});
				},
				ai: { neg: true },
			}`);

export const templates = {
	armorForbid,
	auraDamage,
	armorOnce,
	armorHandicap,
	armorPay,
	armorThick,
	armorCostCard,
	guardOtherDamage,
	armorTrade,
	burstSha,
	markBurst,
	burstHit,
	shaOnce,
	paySha,
	growSha,
	shaConvert,
	shanAsSha,
	rangePierce,
	pickOnHit,
	poisonStack,
	stingDiscard,
	judgeRecoverPay,
	purgeCard,
	healOther,
	sendDraw,
	viewNoSha,
	blindDiscard,
	hideDistance,
	reflectDiscard,
	desperateHp,
	desperateAwaken,
	lifeHp,
	awakenHandicapMod,
	relicHp,
	zombieV2,
	reduceDamage,
	attackRangeMod,
	maxHandcardMod,
	distanceMod,
	drawIfShort,
	recoverOnRedJudge,
	peekTop,
	viewHandcard,
	damageBonus,
	extraSha,
	recoverAfterDamaged,
	cleanse,
	drawPhaseUse,
	storeHandcard,
	reflectDamage,
	gainMaxHp,
	zombieSave,
	poisonStrike,
	scout,
	guardOthers,
	giveCard,
	plusBan,
	summonSha,
	emptyDraw,
	poisonGive,
	randView,
	hurtDiscardSource,
	trickTargetPeek,
	naturePeek,
	leafToken,
	leafTokenStart,
	leafHeal,
	stealCard,
	lifesteal,
	natureSha,
	freezeOnHit,
	idleReward,
	tangleSha,
	banShaAura,
	tangleTrick,
	banTrickAura,
	handOff,
	turnOverDraw,
	deflectSha,
	lightFocus,
	shaHitDraw,
	hpDrain,
	hpCostOnSha,
	aoeOnHit,
	aoeActive,
	turnOverOnHit,
	damageForHp,
	maxHandcardWhileMark,
	poisonImmune,
	selfHealDraw,
	noShaTarget,
	banShaTargetAura,
	limitedHandcardBoost,
	boostAura,
	trickNegateJudge,
	markPhaseCost,
	puppetToken,
	puppetBlock,
	puppetFrail,
	sacrificeMaxHp,
	zangShaBonus,
	backlash,
};

/** 供 build 调用：把一条 skill 定义展开成技能对象（或 raw 源码） */
export function expand(skill) {
	if (skill.kind === "custom") return skill.code;
	const fn = templates[skill.template];
	if (!fn) throw new Error(`未知模板：${skill.template}`);
	return fn({ ...(skill.params || {}), __name: skill.name });
}
