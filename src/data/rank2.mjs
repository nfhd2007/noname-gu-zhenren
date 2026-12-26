// 二转层：2 血 2 技能。
// 构成 = 原著二转 23 只 − core.mjs 里手写的 3 只（月痕、月旋、地藏花）= 20 只。
// 其中 6 只是从一转迁回来的（石窍/清热/纸鹤/游僵/影殇/大肚蛙），原先各 1 技能，
// 按二转"2 血 2 技能"的硬规则各补了 1 个技能。
//
// 二转口径（沿用批 2 的四条）：
// 1. 护身必须有破绽（二转减伤可以做到"所有伤害-1"，但一定配禁杀/禁闪/禁桃/付牌）。
// 2. 攻杀走高数值爆发，二转的力量蛊直接做到杀 +2。
// 3. 后勤/治疗不加战力，只加资源循环。
// 4. 禁忌把代价写在明面。

const JIA = { kind: "family", file: "甲.png", palette: "#b08d57" };
const LI = { kind: "family", file: "力.png", palette: "#c05a3a" };
const SHI = { kind: "family", file: "酒食.png", palette: "#d9b45c" };
const CAO = { kind: "family", file: "草.png", palette: "#6fae5a" };
const DU = { kind: "family", file: "毒.png", palette: "#8f5bbf" };
const GU = { kind: "family", file: "骨.png", palette: "#cfd6dd" };
const CHONG = { kind: "family", file: "虫.png", palette: "#7fa8c9" };
const SHUI = { kind: "family", file: "水.png", palette: "#4fa3c7" };
const YING = { kind: "family", file: "影.png", palette: "#5a5f8a" };
const DAN = { kind: "family", file: "丹.png", palette: "#e0a83c" };

export const entries = [
	// ===== 攻杀系 =====
	{
		id: "黑鬃蛊",
		rank: 2,
		family: "力",
		tier: "rank2",
		desc: "黑豕蛊的进阶，催动后一身黑鬃倒竖，力大无穷",
		art: LI,
		skills: [
			{
				name: "黑鬃",
				kind: "template",
				template: "plusBan",
				params: { sha: 2, ban: "shan" },
				info: "锁定技，你的【杀】伤害+2；你不能使用或打出【闪】。",
			},
			{
				name: "鬃撞",
				kind: "template",
				template: "shanAsSha",
				params: { limit: 2 },
				info: "出牌阶段限两次，你可以将一张【闪】当【杀】使用。",
			},
		],
	},
	{
		id: "月芒蛊",
		rank: 2,
		family: "虫",
		tier: "rank2",
		desc: "月光蛊的二转进阶，芒刺如针，远远便能洞穿护甲",
		art: CHONG,
		skills: [
			{
				name: "芒刺",
				kind: "template",
				template: "rangePierce",
				params: { range: 9, value: 1 },
				info: "锁定技，你的【杀】无距离限制；你使用【杀】对有装备牌的角色伤害+1。",
			},
			{
				name: "月华",
				kind: "custom",
				info: "出牌阶段限一次，你可以弃置一张手牌，然后摸两张牌；若你本回合已使用过【杀】，改为摸一张牌。",
				code: {
					enable: "phaseUse",
					usable: 1,
					filter: function filter(event, player) {
						return player.countCards("h") > 0;
					},
					content: async function content(event, trigger, player) {
						await player.chooseToDiscard("h", "月华：弃置一张手牌，然后摸牌", 1, true).forResult();
						const used = player.getHistory("useCard").filter(function (evt) {
							return evt.card && get.name(evt.card) === "sha";
						});
						await player.draw(used.length ? 1 : 2);
					},
					ai: {
						order: 6,
						result: {
							player: 1,
						},
					},
				},
			},
		],
	},
	{
		id: "螺旋骨枪蛊",
		rank: 2,
		family: "骨",
		tier: "rank2",
		desc: "骨枪蛊的进阶，枪尖旋转成螺旋，专破甲胄",
		art: GU,
		skills: [
			{
				name: "旋枪",
				kind: "template",
				template: "rangePierce",
				params: { range: 4, value: 1 },
				info: "锁定技，你的攻击范围+4；你使用【杀】对有装备牌的角色伤害+1。",
			},
			{
				name: "穿骨",
				kind: "template",
				template: "pickOnHit",
				params: {},
				info: "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张手牌。",
			},
		],
	},

	// 2.59 补漏：水箭蛊的二转进阶（原文仅提及名称，机制按「螺旋贯穿 + 无距离连射」自拟）
	{
		id: "螺旋水箭蛊",
		rank: 2,
		family: "水",
		tier: "rank2",
		desc: "水箭蛊的进阶，水线拧成螺旋，射出时自行旋转、去势不绝",
		art: SHUI,
		skills: [
			{
				name: "旋水",
				kind: "template",
				template: "rangePierce",
				params: { range: 9, value: 1 },
				info: "锁定技，你使用【杀】无距离限制；你使用【杀】对有装备牌的角色伤害+1。",
			},
			{
				name: "贯流",
				kind: "template",
				template: "shaHitDraw",
				params: { count: 1 },
				info: "锁定技，你的【杀】造成伤害后，你摸一张牌。",
			},
		],
	},

	// ===== 护身系 =====
	{
		id: "白玉蛊",
		rank: 2,
		family: "甲",
		tier: "rank2",
		desc: "由白豕蛊与玉皮蛊合炼而成，攻守兼备，是二转防御蛊里的名品",
		art: JIA,
		skills: [
			{
				name: "玉身",
				kind: "template",
				template: "armorCostCard",
				params: { value: 1, nature: "normal" },
				info: "锁定技，当你受到非属性伤害时，此伤害-1；然后你须弃置一张牌（无牌则不弃）。",
			},
			{
				name: "玉力",
				kind: "template",
				template: "plusBan",
				params: { sha: 1, maxHandcard: -1 },
				info: "锁定技，你的【杀】伤害+1；你的手牌上限-1。",
			},
		],
	},
	{
		id: "月霓裳",
		rank: 2,
		family: "影",
		tier: "rank2",
		desc: "化月光为衣，轻盈却坚韧，是月光蛊一脉少见的纯防御路线",
		art: YING,
		skills: [
			{
				name: "霓裳",
				kind: "template",
				template: "armorOnce",
				params: { value: 1, key: "gu_nichang" },
				info: "锁定技，每回合你受到的第一点伤害-1。",
			},
			{
				name: "月衣",
				kind: "template",
				template: "guardOtherDamage",
				params: { value: 1 },
				info: "每回合限一次，其他角色受到伤害时，你可弃置一张牌，令此伤害-1。",
			},
		],
	},
	{
		id: "水罩蛊",
		rank: 2,
		family: "水",
		tier: "rank2",
		desc: "催动后周身裹一层水幕，任何伤害都被水卸去一分，代价是必须维持圆球状，行动滞重",
		art: SHUI,
		skills: [
			{
				name: "水幕",
				kind: "template",
				template: "armorHandicap",
				params: { value: 1, nature: "any", handicap: 1 },
				info: "锁定技，当你受到伤害时，此伤害-1；你的手牌上限-1。",
			},
			{
				name: "回流",
				kind: "template",
				template: "judgeRecoverPay",
				params: {},
				info: "当你受到伤害后，你可以弃置一张手牌，然后进行判定，若结果为红色，你回复1点体力。",
			},
		],
	},
	{
		id: "隐鳞蛊",
		rank: 2,
		family: "影",
		tier: "rank2",
		desc: "把鳞片藏进皮肉里，身形一隐，远距离的杀招便落不到身上",
		art: YING,
		skills: [
			{
				name: "藏鳞",
				kind: "template",
				template: "hideDistance",
				params: { value: 1 },
				info: "锁定技，其他角色计算与你的距离+1；你使用【杀】后，本回合此技能失效。",
			},
			{
				name: "鳞甲",
				kind: "template",
				template: "armorPay",
				params: { value: 1 },
				info: "每当你受到伤害时，你可以弃置一张牌，令此伤害-1。",
			},
		],
	},

	// ===== 毒系 =====
	{
		id: "爱生离",
		rank: 2,
		family: "毒",
		tier: "rank2",
		desc: "二转第一毒。中此毒者，愈是爱惜身边之人，毒性发作愈烈，故称爱生离",
		art: DU,
		skills: [
			{
				name: "情毒",
				kind: "template",
				template: "poisonStack",
				params: { need: 3, value: 2 },
				info: "锁定技，你造成伤害后，令受伤角色获得1枚「毒」；其回合结束时若「毒」达到3枚，其失去2点体力并移去所有「毒」。",
			},
			{
				name: "施毒",
				kind: "template",
				template: "poisonGive",
				params: {},
				info: "出牌阶段限一次，你可以弃置一张黑色牌，令一名角色获得1枚「毒」。",
			},
		],
	},
	{
		id: "清热蛊",
		rank: 2,
		family: "毒",
		tier: "rank2",
		desc: "治疗类蛊虫，专去火毒之症，与爱生离一脉相克",
		art: DU,
		skills: [
			{
				name: "清热",
				kind: "template",
				template: "armorTrade",
				params: { value: 1, penalty: 1 },
				info: "锁定技，当你受到属性伤害时，此伤害-1；当你受到非属性伤害时，此伤害+1。",
			},
			{
				name: "解毒",
				kind: "template",
				template: "healOther",
				params: {},
				info: "出牌阶段限一次，你可以弃置一张手牌，令一名已受伤的角色回复1点体力。",
			},
		],
	},

	// ===== 侦察 / 抢夺 =====
	{
		id: "蛇信蛊",
		rank: 2,
		family: "虫",
		tier: "rank2",
		desc: "吐信探气，方圆数里的活物气息都逃不过它的舌头",
		art: CHONG,
		skills: [
			{
				name: "吐信",
				kind: "template",
				template: "randView",
				params: {},
				info: "准备阶段，你可以观看一名其他角色的一张随机手牌。",
			},
			{
				name: "蛇行",
				kind: "template",
				template: "distanceMod",
				params: { toOthers: -1 },
				info: "锁定技，你计算与其他角色的距离-1。",
			},
		],
	},
	{
		id: "强取蛊",
		rank: 2,
		family: "影",
		tier: "rank2",
		desc: "抢夺类蛊虫，专夺他人手中之物，夺来的东西还会残留原主的真元",
		art: YING,
		skills: [
			{
				name: "豪夺",
				kind: "template",
				template: "stealCard",
				params: {},
				info: "出牌阶段限一次，你可以弃置一张手牌，获得一名其他角色的一张手牌。",
			},
			{
				name: "贪欲",
				kind: "template",
				template: "drawIfShort",
				params: { count: 1 },
				info: "锁定技，回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
			},
		],
	},
	{
		id: "纸鹤蛊",
		rank: 2,
		family: "虫",
		tier: "rank2",
		desc: "后勤类蛊虫，专门用来传信，也是进入信王传承的钥匙",
		art: CHONG,
		skills: [
			{
				name: "纸鹤",
				kind: "template",
				template: "sendDraw",
				params: {},
				info: "出牌阶段限一次，你可以将一张手牌交给一名其他角色（无距离限制），然后摸一张牌。",
			},
			{
				name: "传书",
				kind: "template",
				template: "drawIfShort",
				params: { count: 1 },
				info: "锁定技，回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
			},
		],
	},

	// ===== 治疗 / 后勤 =====
	{
		id: "九叶生机草",
		rank: 2,
		family: "草",
		tier: "rank2",
		desc: "生机叶的成株，九片叶子各自能蓄一份生机，救人于危难",
		art: CAO,
		skills: [
			{
				name: "生叶",
				kind: "template",
				template: "leafToken",
				params: { limit: 3 },
				info: "锁定技，回合结束时，若你的「叶」少于3枚，你获得1枚「叶」。",
			},
			{
				name: "叶疗",
				kind: "template",
				template: "leafHeal",
				params: {},
				info: "出牌阶段限一次，你可以移去1枚「叶」，令一名角色回复1点体力。",
			},
		],
	},
	{
		id: "四味酒虫",
		rank: 2,
		family: "酒食",
		tier: "rank2",
		desc: "酒虫的进阶，能同时酿四种酒，七香酒虫的前身",
		art: SHI,
		skills: [
			{
				name: "醇酿",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: 3 },
				info: "锁定技，你的手牌上限+3。",
			},
			{
				name: "温酒",
				kind: "template",
				template: "drawPhaseUse",
				params: { count: 2, cost: 1 },
				info: "出牌阶段限一次，你可以弃置一张手牌，然后摸两张牌。",
			},
		],
	},
	{
		id: "大肚蛙",
		rank: 2,
		family: "酒食",
		tier: "rank2",
		desc: "肚子里另有宽敞空间，能存下大量杂物，缺点是每次吐东西都要叫一声",
		art: SHI,
		skills: [
			{
				name: "蛙腹",
				kind: "template",
				template: "storeHandcard",
				params: { limit: 3 },
				info: "回合结束时，你可以将至多三张手牌置于武将牌上；每有一张，你的手牌上限+1。",
			},
			{
				name: "蛙鸣",
				kind: "template",
				template: "blindDiscard",
				params: {},
				info: "出牌阶段限一次，你可以弃置一张手牌，令一名其他角色弃置一张牌。",
			},
		],
	},


	// ===== 禁忌 / 续命 =====
	{
		id: "赤铁舍利蛊",
		rank: 2,
		family: "丹",
		tier: "rank2",
		desc: "青铜舍利蛊的进阶，能直接推高一转蛊师两个小境界，用掉就没有了",
		art: DAN,
		skills: [
			{
				name: "赤铁",
				kind: "template",
				template: "relicHp",
				params: { up: 2 },
				info: "限定技，出牌阶段，你可以加2点体力上限并回复2点体力。",
			},
			{
				name: "铁壳",
				kind: "template",
				template: "armorForbid",
				params: { value: 1, nature: "normal", forbid: "shan", once: 1, key: "gu_tieke" },
				info: "锁定技，每回合你受到的第一点非属性伤害-1；你不能使用或打出【闪】。",
			},
		],
	},
	{
		id: "百年寿蛊",
		rank: 2,
		family: "丹",
		tier: "rank2",
		desc: "十年寿蛊的进阶，一枚可增寿百年，蛊师寿元将尽的最后一根稻草",
		art: DAN,
		skills: [
			{
				name: "增寿",
				kind: "template",
				template: "lifeHp",
				params: { up: 3, handicap: 2 },
				info: "限定技，出牌阶段，你可以加3点体力上限并回复3点体力；然后你的手牌上限-2。",
			},
			{
				name: "养生",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: 1 },
				info: "锁定技，你的手牌上限+1。",
			},
		],
		extraSkills: [
			{
				name: "增寿_mod",
				kind: "template",
				template: "awakenHandicapMod",
				params: { handicap: 2, owner: "增寿" },
			},
		],
	},
	{
		id: "游僵蛊",
		rank: 2,
		family: "丹",
		tier: "rank2",
		desc: "僵尸类蛊虫中最经典的一种，化身僵尸后只要定时吸血，就能苟且长存",
		art: DAN,
		skills: [
			{
				name: "游僵",
				kind: "template",
				template: "zombieV2",
				params: { to: 2, handicap: 1 },
				info: "限定技，当你进入濒死状态时，你可以弃置所有手牌，将体力回复至2点；然后你的手牌上限-1。",
			},
			{
				name: "吸血",
				kind: "template",
				template: "lifesteal",
				params: {},
				info: "锁定技，每回合限一次，你造成伤害后，回复1点体力。",
			},
		],
		extraSkills: [
			{
				name: "游僵_mod",
				kind: "template",
				template: "awakenHandicapMod",
				params: { handicap: 1, owner: "游僵" },
			},
		],
	},
	{
		id: "影殇蛊",
		rank: 2,
		family: "影",
		tier: "rank2",
		desc: "二转伤害链接蛊，影子里牵着一个人：你受的伤有十分之一落在他身上，你死了也照传（转数为百科推断，原文无定性句）",
		art: YING,
		skills: [
			{
				name: "影殇",
				kind: "custom",
				info: "锁定技，游戏开始时，你选择一名与你距离为1的其他角色，其成为「影」。当你受到伤害后，「影」失去1点体力（每轮限一次）。",
				code: {
					forced: true,
					trigger: { global: ["gameStart", "phaseEnd"], player: "damageEnd" },
					filter(event, player, name) {
						// 十米范围压成距离 1：原文「只能欺负一下近战蛊师」
						if (name === "gameStart") {
							return game.hasPlayer((target) => target !== player && player.distanceTo(target) === 1);
						}
						// 计数挂在 global phaseEnd 上，任一角色回合结束即清 → 实际是「每轮限一次」
						if (name === "phaseEnd") return player.countMark("gu_yingshang") > 0;
						const ying = player.storage.gu_ying;
						return !!ying && ying.isAlive() && player.countMark("gu_yingshang") <= 0;
					},
					async content(event, trigger, player) {
						if (event.triggername === "gameStart") {
							// 重开一局时 gameStart 会再触发一次，先摘掉上局挂在别人身上的「影」
							const old = player.storage.gu_ying;
							if (old) {
								old.removeMark("影", old.countMark("影"), false);
								delete player.storage.gu_ying;
							}
							const result = await player
								.chooseTarget("影殇：选择一名与你距离为1的角色，其成为「影」", (card, player, target) => {
									return target !== player && player.distanceTo(target) === 1;
								})
								.set("ai", (target) => -get.attitude(player, target))
								.forResult();
							if (!result.bool) return;
							const target = result.targets[0];
							player.storage.gu_ying = target;
							target.addMark("影", 1, true);
							game.log(player, "的影子缠住了", target);
							return;
						}
						if (event.triggername === "phaseEnd") {
							player.setMark("gu_yingshang", 0, false);
							return;
						}
						const ying = player.storage.gu_ying;
						if (!ying || !ying.isAlive()) return;
						player.addMark("gu_yingshang", 1, false);
						// 原文是十分之一，整数伤害无法表达，压成「一轮 1 点」（自拟）
						await ying.loseHp(1);
					},
				},
			},
			{
				name: "殇及",
				kind: "custom",
				info: "锁定技，你死亡时，「影」失去2点体力。",
				code: {
					forced: true,
					trigger: { player: "die" },
					filter(event, player) {
						const ying = player.storage.gu_ying;
						return !!ying && ying.isAlive();
					},
					async content(event, trigger, player) {
						// 原文：「熊姜如今身死，他的伤势自然通过影子的联系，传递到白凝冰的身上」
						const ying = player.storage.gu_ying;
						if (ying && ying.isAlive()) await ying.loseHp(2);
					},
				},
			},
		],
	},
];
