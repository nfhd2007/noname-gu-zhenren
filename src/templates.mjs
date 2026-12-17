// 原子技能模板库。
// 量产层的一只蛊只写：{ name, kind: "template", template: "模板名", params: {...} }
// build 时调用模板函数展开成完整技能对象，所以模板里的函数同样必须自包含。
//
// 新增模板的时候守住两条：
// 1. 参数只收数字/字符串/布尔，别收函数（函数没法跨文件传递）
// 2. 效果尽量简单、被动、稳赚——量产层大多是 1~3 血角色，撑不起需要铺垫的机制

/** 受到的伤害 -value（limit 为空表示不限伤害类型） */
function reduceDamage({ value = 1, nature = "any", min = 0 } = {}) {
	return {
		trigger: { player: "damageBegin3" },
		filter(event) {
			if (nature === "any") return true;
			if (nature === "normal") return !event.hasNature();
			return event.hasNature(nature);
		},
		content(event) {
			event.num = Math.max(min, event.num - value);
		},
		ai: { neg: true },
	};
}

/** 【杀】的攻击范围 +value（99 视作无距离限制） */
function attackRangeMod({ value = 1 } = {}) {
	return {
		mod: {
			attackRange(player, range) {
				return range + value;
			},
		},
	};
}

/** 手牌上限 +value */
function maxHandcardMod({ value = 1 } = {}) {
	return {
		mod: {
			maxHandcard(player, num) {
				return num + value;
			},
		},
	};
}

/** 距离修正：fromOthers=其他角色到你 +N，toOthers=你到其他角色 -N */
function distanceMod({ fromOthers = 0, toOthers = 0 } = {}) {
	return {
		mod: {
			globalFrom(from, to, distance) {
				return distance + toOthers;
			},
			globalTo(from, to, distance) {
				return distance + fromOthers;
			},
		},
	};
}

/** 回合结束若手牌少于上限则摸 count 张 */
function drawIfShort({ count = 1 } = {}) {
	return {
		trigger: { player: "phaseEnd" },
		filter(player) {
			return player.countCards("h") < player.getHandcardLimit();
		},
		content(player) {
			player.draw(count);
		},
	};
}

/** 受到伤害后判定，红色则回复 1 点 */
function recoverOnRedJudge({ } = {}) {
	return {
		trigger: { player: "damageEnd" },
		async content(event, trigger, player) {
			const result = player.judge();
			const judge = await result.forResult();
			if (judge.judge > 0) player.recover();
		},
	};
}

/** 准备阶段观看牌堆顶 count 张并调整顺序 */
function peekTop({ count = 2 } = {}) {
	return {
		trigger: { player: "phaseZhunbeiBegin" },
		content(player) {
			player.chooseToGuanxing(count);
		},
	};
}

/** 出牌阶段限一次，观看一名其他角色的手牌 */
function viewHandcard({ } = {}) {
	return {
		enable: "phaseUse",
		filter(event, player) {
			return player.countCards("h") > 0 || game.hasPlayer((p) => p !== player && p.countCards("h") > 0);
		},
		usable: 1,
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
	};
}

export const templates = {
	reduceDamage,
	attackRangeMod,
	maxHandcardMod,
	distanceMod,
	drawIfShort,
	recoverOnRedJudge,
	peekTop,
	viewHandcard,
};

/** 供 build 调用：把一条 skill 定义展开成技能对象 */
export function expand(skill) {
	if (skill.kind === "custom") return skill.code;
	const fn = templates[skill.template];
	if (!fn) throw new Error(`未知模板：${skill.template}`);
	return fn(skill.params || {});
}
