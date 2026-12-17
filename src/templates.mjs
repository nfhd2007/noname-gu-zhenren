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

/** 受到的伤害 -value；nature 为空表示不限伤害类型 */
const reduceDamage = ({ value = 1, nature = "any", min = 0 } = {}) =>
	raw(`{
				trigger: { player: "damageBegin3" },
				filter(event) {
					${
						nature === "any"
							? "return true"
							: nature === "normal"
								? "return !event.hasNature()"
								: `return event.hasNature(${JSON.stringify(nature)})`
					};
				},
				content(event) {
					event.num = Math.max(${min}, event.num - ${value});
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

/** 手牌上限 +value */
const maxHandcardMod = ({ value = 1 } = {}) =>
	raw(`{
				mod: {
					maxHandcard(player, num) {
						return num + ${value};
					},
				},
			}`);

/** 其他角色到你 +fromOthers，你到其他角色 -toOthers */
const distanceMod = ({ fromOthers = 0, toOthers = 0 } = {}) =>
	raw(`{
				mod: {
					globalFrom(from, to, distance) {
						return distance + ${toOthers};
					},
					globalTo(from, to, distance) {
						return distance + ${fromOthers};
					},
				},
			}`);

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
					}
				},
				ai: { order: 1, result: { player: 0.5 } },
			}`);

/** 你使用【杀】造成的伤害 +value */
const damageBonus = ({ value = 1 } = {}) =>
	raw(`{
				trigger: { source: "damageBegin3" },
				filter(event, player) {
					return event.card && get.name(event.card) === "sha";
				},
				content(event) {
					event.num += ${value};
				},
				forced: true,
			}`);

/** 出牌阶段限 limit 次，将一张手牌当【杀】使用 */
const extraSha = ({ limit = 1 } = {}) =>
	raw(`{
				enable: "phaseUse",
				usable: ${limit},
				filter(event, player) {
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					await player.chooseToUse({
						prompt: "将一张手牌当【杀】使用",
						filterCard(card, player) {
							return true;
						},
						selectCard: 1,
						viewAs: { name: "sha" },
						filterTarget(card, player, target) {
							return player !== target;
						},
					}).forResult();
				},
				ai: { order: 3, result: { player: 1 } },
			}`);

/** 受到伤害后回复 value 点，每回合限 times 次 */
const recoverAfterDamaged = ({ times = 1, value = 1 } = {}) =>
	raw(`{
				trigger: { player: "damageEnd" },
				filter(event, player) {
					return player.getStorage("gu_recover", 0) < ${times} && player.isDamaged();
				},
				forced: true,
				content(event, trigger, player) {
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

export const templates = {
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
};

/** 供 build 调用：把一条 skill 定义展开成技能对象（或 raw 源码） */
export function expand(skill) {
	if (skill.kind === "custom") return skill.code;
	const fn = templates[skill.template];
	if (!fn) throw new Error(`未知模板：${skill.template}`);
	return fn({ ...(skill.params || {}), __name: skill.name });
}
