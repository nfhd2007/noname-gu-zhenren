// 暂存区：转数归位待搬的蛊。
// 这些条目已从 mass.mjs（一转）移除，技能定义原样保留在这里，
// 做二转/三转时把对应条目整体搬进那个转数的数据文件即可，不要再重写。
//
// 归位依据：抖音百科「蛊」词条的转数分类（https://m.baike.com/wiki/蛊/21850487）。
// 注意：它们在原著里确实是方源一转时期就用上了，但书面级别是二转/三转，
// 按境界归类，不按出场时机归类。

export const parked = [
	// ===== 二转（6 只） =====
	{
		id: "石窍蛊",
		target: 2,
		family: "丹",
		desc: "用一次就消失，把蛊师窍壁转成石壁，榨干空窍底蕴以换取瞬间巅峰",
		skills: [
			{
				name: "石窍",
				kind: "template",
				template: "desperateHp",
				params: { up: 2 },
				info: "限定技，出牌阶段，你可以令自己的体力上限+2并回复2点体力；之后你每个回合结束时须弃置一张牌，若无牌可弃则失去1点体力。",
			},
		],
	},
	{
		id: "清热蛊",
		target: 2,
		family: "毒",
		desc: "治疗类蛊虫，专去火毒之症",
		skills: [
			{
				name: "清热",
				kind: "template",
				template: "armorTrade",
				params: { value: 1, penalty: 1 },
				info: "锁定技，你受到的属性伤害-1，受到的非属性伤害+1。",
			},
		],
	},
	{
		id: "纸鹤蛊",
		target: 2,
		family: "虫",
		desc: "后勤类蛊虫，专门用来传信，也是进入三王传承中信王传承的钥匙",
		skills: [
			{
				name: "纸鹤",
				kind: "template",
				template: "sendDraw",
				params: {},
				info: "出牌阶段限一次，你可以将一张手牌交给一名其他角色（无距离限制），然后摸一张牌。",
			},
		],
	},
	{
		id: "游僵蛊",
		target: 2,
		family: "丹",
		desc: "僵尸类蛊虫中最经典的一种，化身僵尸后只要定时吸血，就能苟且长存",
		skills: [
			{
				name: "游僵",
				kind: "template",
				template: "zombieV2",
				params: { to: 2, handicap: 1 },
				info: "限定技，当你进入濒死状态时，你可以弃置所有手牌，将体力回复至2点；之后你的手牌上限-1。",
			},
		],
	},
	{
		id: "影殇蛊",
		target: 2,
		family: "影",
		desc: "持蛊者受多少伤，攻击者也要承受其中十分之一",
		skills: [
			{
				name: "影殇",
				kind: "template",
				template: "reflectDiscard",
				params: {},
				info: "锁定技，你受到伤害后，伤害来源弃置一张牌。",
			},
		],
	},
	{
		id: "大肚蛙",
		target: 2,
		family: "酒食",
		desc: "肚子里另有宽敞空间，能存下大量杂物，缺点是每次吐东西都要叫一声",
		skills: [
			{
				name: "蛙腹",
				kind: "template",
				template: "storeHandcard",
				params: { limit: 2 },
				info: "回合结束时，你可以将至多两张手牌置于武将牌上；每有一张，你的手牌上限+1。",
			},
		],
	},

	// ===== 三转（1 只） =====
	{
		id: "留影存声蛊",
		target: 3,
		family: "虫",
		desc: "靠吸食光芒和声音为生，只能记录一次，记下的画面却历久弥新",
		skills: [
			{
				name: "留影",
				kind: "template",
				template: "viewNoSha",
				params: {},
				info: "出牌阶段限一次，你可以观看一名其他角色的手牌，若如此做，本回合你不能使用【杀】。",
			},
		],
	},
];
