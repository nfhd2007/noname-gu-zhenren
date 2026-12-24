// 四转层：4 血 4 技能。
// 首批 8 只（驭狼蛊留到最后攻坚，见 docs/四转批次计划.md R1）：
// 全力以赴、苦力、血颅、血河蟒、敛息、黄金舍利、东窗、鹰扬。
//
// 「自力更生蛊」不在本层：原著是七转（力道蛊兼治疗），2.51 曾错放进四转，
// 2.52 已挪回七转批次，等七转开工时再做。
//
// 四转口径：
// 1. 转数 = 体力 = 技能数，4 血 4 技能，是"一方霸主"档，允许攻防节奏都在一只身上。
// 2. 数值档位上抬：【杀】加伤可到 +3（全力以赴·赴死），减伤可到 -2（血河蟒·血鳞），
//    体力上限可直接 +3（黄金舍利·金舍），但都要付代价或是限定技。
// 3. 四转第一次出现"跨角色资源"——血颅靠队友的尸体和装备吃饭。单挑时这条线哑火，
//    按用户要求不做兜底。
// 4. 减伤模板的破绽统一留在"可被拆解"上：血鳞怕手牌被打空，死磕要弃牌，
//    颅骨每回合只挡一次。

const LI = { kind: "family", file: "力.png", palette: "#c05a3a" };
const GU = { kind: "family", file: "骨.png", palette: "#8a2f2f" };
const SHOU = { kind: "family", file: "兽.png", palette: "#6f5a3a" };
const YING = { kind: "family", file: "影.png", palette: "#5a5f8a" };
const DAN = { kind: "family", file: "丹.png", palette: "#e0a83c" };
const CHONG = { kind: "family", file: "虫.png", palette: "#7fa8c9" };

export const entries = [
	// ===== 爆发斩杀 =====
	{
		id: "全力以赴蛊",
		rank: 4,
		family: "力",
		tier: "rank4",
		desc: "四转蛊虫，以命换力的搏杀蛊，方源北原恶战里的破局手段",
		art: LI,
		skills: [
			{
				name: "赴死",
				kind: "custom",
				info: "出牌阶段限一次，你可以失去1点体力，然后直到回合结束，你使用【杀】造成的伤害+3。",
				code: {
					enable: "phaseUse",
					usable: 1,
					filter(event, player) {
						return player.hp > 1;
					},
					async content(event, trigger, player) {
						await player.loseHp(1);
						player.addTempSkill("赴死·力", { player: "phaseAfter" });
						game.log(player, "发动了", "#g赴死");
					},
					ai: { order: 6, result: { player: 2 } },
				},
			},
			{
				name: "一击",
				kind: "template",
				template: "damageBonus",
				params: { value: 1 },
				info: "锁定技，你使用【杀】造成的伤害+1。",
			},
			{
				name: "嗜血",
				kind: "template",
				template: "lifesteal",
				params: { value: 1 },
				info: "锁定技，你造成伤害后，若你已受伤，你回复1点体力（每回合限一次）。",
			},
			{
				name: "余勇",
				kind: "template",
				template: "idleReward",
				params: { kind: "draw", count: 1 },
				info: "锁定技，回合结束时，若你本回合未造成过伤害，你摸一张牌。",
			},
		],
		extraSkills: [
			{
				name: "赴死·力",
				kind: "template",
				template: "damageBonus",
				params: { value: 3 },
				info: "锁定技，你使用【杀】造成的伤害+3。",
			},
		],
	},

	{
		id: "苦力蛊",
		rank: 4,
		family: "力",
		tier: "rank4",
		desc: "四转蛊虫，扛得住也耗得起的苦役蛊，方源在北原搬山运粮时的依仗",
		art: LI,
		skills: [
			{
				name: "苦力",
				kind: "template",
				template: "drawIfShort",
				params: { count: 2 },
				info: "锁定技，回合结束时，若你的手牌数小于你的手牌上限，你摸两张牌。",
			},
			{
				name: "绵长",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: 2 },
				info: "锁定技，你的手牌上限+2。",
			},
			{
				name: "耐战",
				kind: "template",
				template: "recoverAfterDamaged",
				params: { value: 1 },
				info: "锁定技，当你受到伤害后，若你已受伤，你回复1点体力（每回合限一次）。",
			},
			{
				name: "死磕",
				kind: "template",
				template: "armorCostCard",
				params: { value: 1, nature: "normal" },
				info: "锁定技，当你受到非属性伤害时，此伤害-1；若你有牌，你须弃置一张牌。",
			},
		],
	},

	// ===== 血亲邪道 =====
	{
		id: "血颅蛊",
		rank: 4,
		family: "血",
		tier: "rank4",
		desc: "四转蛊虫，以血亲之身养己身的邪蛊，方源影宗时期用来清洗族人的杀器",
		art: GU,
		skills: [
			{
				name: "洗练",
				kind: "template",
				template: "growSha",
				params: { base: 1, step: 1, max: 4, oncePerTurn: true },
				info: "锁定技，你使用【杀】造成的伤害+1；你每用【杀】造成一次伤害，此加成+1，至多+5。每回合你至多以此法获得一次加成。",
			},
			{
				name: "血颅",
				kind: "custom",
				info: "出牌阶段限一次，你可以弃置一名队友至多三张牌（手牌区、装备区、判定区各至多一张），然后你摸等量+2张牌。",
				code: {
					enable: "phaseUse",
					usable: 1,
					filter(event, player) {
						return player.getFriends().some(function (friend) {
							return friend.countCards("hej") > 0;
						});
					},
					async content(event, trigger, player) {
						const result = await player
							.chooseTarget("血颅：选择一名队友，弃置其至多三张牌", function (card, player, target) {
								return player.getFriends().includes(target) && target.countCards("hej") > 0;
							})
							.forResult();
						if (!result.bool || !result.targets || !result.targets.length) return;
						const target = result.targets[0];
						const picked = [];
						const zones = [
							["h", "手牌"],
							["e", "装备"],
							["j", "判定"],
						];
						for (const zone of zones) {
							if (!target.countCards(zone[0])) continue;
							const pick = await player
								.choosePlayerCard({
									target: target,
									position: zone[0],
									selectButton: [1, 1],
									prompt: "血颅：弃置" + target.getName() + "的一张" + zone[1] + "（可取消）",
									forced: false,
								})
								.forResult();
							if (pick.bool && pick.links && pick.links.length) picked.push(...pick.links);
						}
						if (!picked.length) return;
						await target.discard(picked);
						await player.draw(picked.length + 2);
						game.log(player, "发动了", "#g血颅");
					},
					ai: { order: 3, result: { player: 1 } },
				},
			},
			{
				name: "血亲",
				kind: "custom",
				info: "锁定技，当你的队友死亡后，你的体力上限增加其体力上限的点数。",
				code: {
					trigger: { global: "die" },
					forced: true,
					filter(event, player) {
						if (event.player === player) return false;
						return player.getFriends(null, true).includes(event.player);
					},
					content(event, trigger, player) {
						player.gainMaxHp(trigger.player.maxHp);
						game.log(player, "发动了", "#g血亲");
					},
				},
			},
			{
				name: "颅骨",
				kind: "template",
				template: "armorOnce",
				params: { value: 1 },
				info: "锁定技，每回合你首次受到伤害时，此伤害-1。",
			},
		],
	},

	// ===== 吸血坦克 =====
	{
		id: "血河蟒",
		rank: 4,
		family: "兽",
		tier: "rank4",
		desc: "四转蛊虫，化血成河的巨蟒，伤得越重咬得越凶",
		art: SHOU,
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
		],
	},

	// ===== 隐匿 =====
	{
		id: "敛息蛊",
		rank: 4,
		family: "影",
		tier: "rank4",
		desc: "四转蛊虫，藏气敛息、匿于暗处，一动手便暴露的刺客蛊",
		art: YING,
		skills: [
			{
				name: "敛息",
				kind: "template",
				template: "hideDistance",
				params: { value: 2 },
				info: "锁定技，其他角色计算与你的距离+2；你使用【杀】后，直到回合结束此效果失效。",
			},
			{
				name: "扮常",
				kind: "custom",
				info: "出牌阶段限一次，你可以弃置一张基本牌或锦囊牌，然后直到你的下个回合开始，你不能成为与此牌类别相同的牌的目标。",
				code: {
					enable: "phaseUse",
					usable: 1,
					filter(event, player) {
						return player.countCards("he") > 0;
					},
					async content(event, trigger, player) {
						const result = await player
							.chooseCard({
								position: "he",
								selectCard: 1,
								filterCard: function (card) {
									const type = get.type(card);
									return type === "basic" || type === "trick" || type === "delay";
								},
								prompt: "扮常：弃置一张基本牌或锦囊牌，直到你的下个回合开始不能成为同类牌的目标",
							})
							.forResult();
						if (!result.bool || !result.cards || !result.cards.length) return;
						const type = get.type(result.cards[0]);
						await player.discard(result.cards);
						player.storage.gu_banchang = type;
						player.addTempSkill("扮常·隐", { player: "phaseBegin" });
						game.log(player, "发动了", "#g扮常");
					},
					ai: { order: 2, result: { player: 1 } },
				},
			},
			{
				name: "藏锋",
				kind: "template",
				template: "burstSha",
				params: { value: 2 },
				info: "锁定技，出牌阶段开始时，你进入蓄力；你本回合使用的第一张【杀】造成伤害时，此伤害+2。",
			},
			{
				name: "观息",
				kind: "template",
				template: "randView",
				params: { label: "观息" },
				info: "准备阶段，你可以观看一名其他角色的一张随机手牌。",
			},
		],
		extraSkills: [
			{
				name: "扮常·隐",
				kind: "custom",
				info: "锁定技，你不能成为与「扮常」弃置牌类别相同的牌的目标。",
				code: {
					mod: {
						targetEnabled(card, player) {
							const type = player.storage && player.storage.gu_banchang;
							if (!type) return;
							if (get.type(card) === type) return false;
						},
					},
				},
			},
		],
	},

	// ===== 舍利撑血 =====
	{
		id: "黄金舍利蛊",
		rank: 4,
		family: "丹",
		tier: "rank4",
		desc: "四转蛊虫，金身舍利，靠堆血硬吃伤害的护体蛊",
		art: DAN,
		skills: [
			{
				name: "金舍",
				kind: "template",
				template: "relicHp",
				params: { up: 3 },
				info: "限定技，出牌阶段，你可以加3点体力上限并回复3点体力。",
			},
			{
				name: "底蕴",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: 3 },
				info: "锁定技，你的手牌上限+3。",
			},
			{
				name: "金光",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: ["fire", "ice", "thunder"] },
				info: "锁定技，当你受到属性伤害时，此伤害-1。",
			},
			{
				name: "舍利子",
				kind: "template",
				template: "gainMaxHp",
				params: { value: 1 },
				info: "限定技，出牌阶段，你可以加1点体力上限并回复1点体力。",
			},
		],
	},

	// ===== 情报 =====
	{
		id: "东窗蛊",
		rank: 4,
		family: "虫",
		tier: "rank4",
		desc: "四转蛊虫，专司窃听传讯的谍报蛊，东窗事发便是一条人命",
		art: CHONG,
		skills: [
			{
				name: "东窗",
				kind: "template",
				template: "storeHandcard",
				params: { limit: 3 },
				info: "回合结束时，你可以将至多三张手牌置于武将牌上，每以此法置一张牌，你的手牌上限+1。",
			},
			{
				name: "传讯",
				kind: "template",
				template: "sendDraw",
				params: { label: "传讯" },
				info: "出牌阶段限一次，你可以交给一名其他角色一张手牌，然后你摸一张牌。",
			},
			{
				name: "窃听",
				kind: "template",
				template: "viewHandcard",
				params: {},
				info: "出牌阶段限一次，你可以观看一名其他角色的手牌。",
			},
			{
				name: "密报",
				kind: "template",
				template: "peekTop",
				params: { count: 2 },
				info: "准备阶段，你可以观看牌堆顶两张牌并调整顺序。",
			},
		],
	},

	// ===== 空战机动 =====
	{
		id: "鹰扬蛊",
		rank: 4,
		family: "兽",
		tier: "rank4",
		desc: "四转蛊虫，化翼腾空、来去如风的飞行蛊",
		art: SHOU,
		skills: [
			{
				name: "鹰扬",
				kind: "template",
				template: "distanceMod",
				params: { toOthers: -2 },
				info: "锁定技，你计算与其他角色的距离-2。",
			},
			{
				name: "六翼",
				kind: "template",
				template: "extraSha",
				params: { limit: 1 },
				info: "出牌阶段限一次，你可以将一张手牌当【杀】使用（不计入出杀次数）。",
			},
			{
				name: "疾飞",
				kind: "template",
				template: "drawPhaseUse",
				params: { count: 1 },
				info: "出牌阶段限一次，你可以摸一张牌。",
			},
			{
				name: "掠空",
				kind: "template",
				template: "summonSha",
				params: { range: 3 },
				info: "出牌阶段限一次，你可以弃置一张手牌，视为对一名距离3以内的角色使用【杀】（不计入本回合出杀次数）。",
			},
		],
	},
];
