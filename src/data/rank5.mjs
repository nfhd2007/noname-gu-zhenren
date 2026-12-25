// 五转层：转数 = 体力 = 技能数，五转即 5 血 5 技能。
// 目前只有血河蟒一只——原著里它是五转（卷一·117 首见，全书提及 63 次），
// 早前被「邻句转数投票」误判成四转，2.58 挪回五转。
const MANG = { kind: "family", file: "蟒.png", palette: "#8a2020" };

export const entries = [
	// ===== 吸血坦克 =====
	{
		id: "血河蟒",
		rank: 5,
		family: "兽",
		tier: "rank5",
		desc: "五转蛊虫，血湖底下看守的巨蟒，血水不绝则近乎不死",
		art: MANG,
		skills: [
			{
				name: "血河",
				kind: "template",
				template: "lifesteal",
				params: { value: 2 },
				info: "锁定技，你造成伤害后，若你已受伤，你回复2点体力（每回合限一次）。",
			},
			{
				name: "蟒缠",
				kind: "template",
				template: "tangleSha",
				params: { label: "蟒缠" },
				info: "出牌阶段限一次，你可以令一名其他角色本回合不能使用【杀】。",
			},
			{
				name: "血债",
				kind: "custom",
				info: "锁定技，你每回复1点体力，摸一张牌（每回合限两张）。",
				code: {
					trigger: { player: ["recoverEnd", "phaseBegin"] },
					forced: true,
					filter(event, player, name) {
						if (name === "phaseBegin") return player.countMark("gu_blooddebt") > 0;
						if (name && name !== "recoverEnd") return false;
						return event.num > 0 && player.countMark("gu_blooddebt") < 2;
					},
					content(event, trigger, player) {
						if (!trigger) return;
						if (event.triggername === "phaseBegin") {
							player.setMark("gu_blooddebt", 0, false);
							return;
						}
						const rest = 2 - player.countMark("gu_blooddebt");
						const num = Math.min(trigger.num, rest);
						if (num <= 0) return;
						player.addMark("gu_blooddebt", num, false);
						player.draw(num);
					},
				},
			},
			{
				name: "血鳞",
				kind: "template",
				template: "armorThick",
				params: { value: 1, bonus: 1, gap: 1 },
				info: "锁定技，当你受到伤害时，此伤害-1；若你的手牌数大于你的体力值，此伤害改为-2。",
			},
			{
				name: "血噬",
				kind: "custom",
				info: "锁定技，你对已受伤的角色使用【杀】造成的伤害+1。",
				code: {
					trigger: { source: "damageBegin3" },
					forced: true,
					filter(event, player) {
						return !!event.card && get.name(event.card) === "sha" && !!event.player && event.player.isDamaged();
					},
					content(event, trigger, player) {
						if (!trigger || event.triggername !== "damageBegin3") return;
						trigger.num += 1;
					},
				},
			},
		],
	},
];
