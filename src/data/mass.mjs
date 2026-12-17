// 量产层：一转蛊（模板 + 参数）。
// 每条：{ id, rank, family, tier:"mass", desc, art:{kind:"family", file, palette}, skills:[{name, kind:"template", template, params, info}] }
// 立绘走家族共用底图：art.file 是 art/ 下的透明底主体图，palette 用来在合成时调色。

const JIA = { kind: "family", file: "甲.png", palette: "#b08d57" };
const LI = { kind: "family", file: "力.png", palette: "#c05a3a" };
const SHI = { kind: "family", file: "酒食.png", palette: "#d9b45c" };
const CAO = { kind: "family", file: "草.png", palette: "#6fae5a" };
const DU = { kind: "family", file: "毒.png", palette: "#8f5bbf" };
const GU = { kind: "family", file: "骨.png", palette: "#cfd6dd" };
const CHONG = { kind: "family", file: "虫.png", palette: "#7fa8c9" };
const SHUI = { kind: "family", file: "水.png", palette: "#4fa3c7" };
const YING = { kind: "family", file: "影.png", palette: "#5a5f8a" };
const SHOU = { kind: "family", file: "兽.png", palette: "#a8762f" };
const DAN = { kind: "family", file: "丹.png", palette: "#e0a83c" };

export const entries = [
	// ===== 防御 =====
	{
		id: "铜皮蛊",
		rank: 1,
		family: "甲",
		tier: "mass",
		desc: "皮肤泛起一层铜色，能承受更多打击。古月一族最常见的防御蛊之一",
		art: JIA,
		skills: [
			{
				name: "铜皮",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: "normal" },
				info: "锁定技，你受到的非属性伤害-1。",
			},
		],
	},
	{
		id: "铁皮蛊",
		rank: 1,
		family: "甲",
		tier: "mass",
		desc: "与铜皮蛊同源，皮肉硬如生铁，连属性伤害也能削去一分",
		art: JIA,
		skills: [
			{
				name: "铁皮",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: "any" },
				info: "锁定技，你受到的伤害-1（最低为0）。",
			},
		],
	},
	{
		id: "青丝蛊",
		rank: 1,
		family: "甲",
		tier: "mass",
		desc: "催动时全身缠满青色丝线，一次性消耗三成青铜真元，专为挡打击而生",
		art: JIA,
		skills: [
			{
				name: "青丝",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: "normal" },
				info: "锁定技，你受到的非属性伤害-1。",
			},
		],
	},
	{
		id: "兽皮蛊",
		rank: 1,
		family: "兽",
		tier: "mass",
		desc: "最普通的护身蛊，市价比石皮蛊还低，胜在晋升路线极多",
		art: SHOU,
		skills: [
			{
				name: "兽皮",
				kind: "template",
				template: "guardOthers",
				params: { value: 1 },
				info: "锁定技，其他角色计算与你的距离+1。",
			},
		],
	},
	{
		id: "蜥屋蛊",
		rank: 1,
		family: "甲",
		tier: "mass",
		desc: "屋蛊的一种，催动后周身浮现蜥蜴皮般的厚重屋壁",
		art: JIA,
		skills: [
			{
				name: "蜥屋",
				kind: "template",
				template: "guardOthers",
				params: { value: 2 },
				info: "锁定技，其他角色计算与你的距离+2。",
			},
		],
	},

	// ===== 力量 =====
	{
		id: "蛮力天牛蛊",
		rank: 1,
		family: "力",
		tier: "mass",
		desc: "消耗类蛊虫，赋予蛊师一牛之力，能维持五个呼吸",
		art: LI,
		skills: [
			{
				name: "蛮力",
				kind: "template",
				template: "damageBonus",
				params: { value: 1 },
				info: "锁定技，你使用【杀】造成的伤害+1。",
			},
		],
	},
	{
		id: "熊力蛊",
		rank: 1,
		family: "力",
		tier: "mass",
		desc: "熊家的标志蛊虫，如同古月一族的月光蛊。以蜂蜜为食",
		art: SHOU,
		skills: [
			{
				name: "熊力",
				kind: "template",
				template: "damageBonus",
				params: { value: 1 },
				info: "锁定技，你使用【杀】造成的伤害+1。",
			},
		],
	},
	{
		id: "棕熊本力蛊",
		rank: 1,
		family: "力",
		tier: "mass",
		desc: "号称一熊之力，比蛮力天牛蛊更猛，也更吃真元",
		art: SHOU,
		skills: [
			{
				name: "熊本力",
				kind: "template",
				template: "damageBonus",
				params: { value: 2 },
				info: "锁定技，你使用【杀】造成的伤害+2。",
			},
		],
	},
	{
		id: "花豕蛊",
		rank: 1,
		family: "力",
		tier: "mass",
		desc: "号称一猪之力，消耗与蛮力天牛蛊相当，却能维持十个呼吸",
		art: LI,
		skills: [
			{
				name: "猪力",
				kind: "template",
				template: "extraSha",
				params: { limit: 1 },
				info: "出牌阶段限一次，你可以将一张手牌当作【杀】使用。",
			},
		],
	},
	{
		id: "鳄力蛊",
		rank: 1,
		family: "力",
		tier: "mass",
		desc: "永久性增加一鳄之力，用得越久，力气越沉",
		art: LI,
		skills: [
			{
				name: "鳄力",
				kind: "template",
				template: "damageBonus",
				params: { value: 1 },
				info: "锁定技，你使用【杀】造成的伤害+1。",
			},
		],
	},

	// ===== 酒食 =====
	{
		id: "酒囊花蛊",
		rank: 1,
		family: "酒食",
		tier: "mass",
		desc: "草类天然蛊虫，灌注真元即可生长，花心会分泌花蜜酒",
		art: SHI,
		skills: [
			{
				name: "花蜜",
				kind: "template",
				template: "drawPhaseUse",
				params: { count: 1 },
				info: "出牌阶段限一次，你可以摸一张牌。",
			},
		],
	},
	{
		id: "饭袋草蛊",
		rank: 1,
		family: "酒食",
		tier: "mass",
		desc: "草袋中会长出香喷喷的米饭，养活一支商队不成问题",
		art: SHI,
		skills: [
			{
				name: "饭袋",
				kind: "template",
				template: "giveCard",
				params: { count: 1 },
				info: "出牌阶段限一次，你可以令一名其他角色摸一张牌。",
			},
		],
	},
	{
		id: "大肚蛙",
		rank: 1,
		family: "酒食",
		tier: "mass",
		desc: "肚子里另有宽敞空间，能存下大量杂物，缺点是每次吐东西都要叫一声",
		art: SHI,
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
	{
		id: "黄骆天牛蛊",
		rank: 1,
		family: "酒食",
		tier: "mass",
		desc: "赐予蛊师耐力，体力消耗速度大大降低，可维持一刻钟",
		art: SHI,
		skills: [
			{
				name: "耐久",
				kind: "template",
				template: "drawIfShort",
				params: { count: 1 },
				info: "锁定技，回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
			},
		],
	},

	// ===== 草木 =====
	{
		id: "生息草",
		rank: 1,
		family: "草",
		tier: "mass",
		desc: "治疗类蛊虫，也是炼成二转第一毒「爱生离」的必需蛊虫",
		art: CAO,
		skills: [
			{
				name: "生息",
				kind: "template",
				template: "recoverAfterDamaged",
				params: { times: 1, value: 1 },
				info: "锁定技，你受到伤害后，回复1点体力（每回合限一次）。",
			},
		],
	},
	{
		id: "生机叶",
		rank: 1,
		family: "草",
		tier: "mass",
		desc: "用一次就消逝；疗伤后一个时辰内，再多的生机叶也没有效果",
		art: CAO,
		skills: [
			{
				name: "生机",
				kind: "template",
				template: "cleanse",
				params: {},
				info: "出牌阶段限一次，你可以弃置一张牌，然后回复1点体力。",
			},
		],
	},
	{
		id: "草人蛊",
		rank: 1,
		family: "草",
		tier: "mass",
		desc: "又称草傀蛊，本身带草木系的轻微自愈能力",
		art: CAO,
		skills: [
			{
				name: "草人",
				kind: "template",
				template: "recoverOnRedJudge",
				params: {},
				info: "锁定技，你受到伤害后，进行一次判定，若结果为红色，你回复1点体力。",
			},
		],
	},
	{
		id: "地听肉耳草",
		rank: 1,
		family: "草",
		tier: "mass",
		desc: "需切掉一只耳朵，把肉耳草黏在伤口上长成新耳，侦察距离堪比三转蛊虫",
		art: CAO,
		skills: [
			{
				name: "地听",
				kind: "template",
				template: "scout",
				params: {},
				info: "准备阶段，你可以观看一名其他角色的手牌。",
			},
		],
	},

	// ===== 毒 =====
	{
		id: "寡妇蛛",
		rank: 1,
		family: "毒",
		tier: "mass",
		desc: "炼成二转第一毒「爱生离」的三种主蛊之一，毒性阴狠",
		art: DU,
		skills: [
			{
				name: "蛛毒",
				kind: "template",
				template: "poisonStrike",
				params: { value: 1 },
				info: "锁定技，你造成伤害后，令受伤角色失去1点体力。",
			},
		],
	},
	{
		id: "红针蝎",
		rank: 1,
		family: "毒",
		tier: "mass",
		desc: "尾针赤红，同样是「爱生离」的主蛊之一",
		art: DU,
		skills: [
			{
				name: "蝎毒",
				kind: "template",
				template: "poisonStrike",
				params: { value: 1 },
				info: "锁定技，你造成伤害后，令受伤角色失去1点体力。",
			},
		],
	},
	{
		id: "清热蛊",
		rank: 1,
		family: "毒",
		tier: "mass",
		desc: "治疗类蛊虫，专去火毒之症",
		art: DU,
		skills: [
			{
				name: "清热",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: "attr" },
				info: "锁定技，你受到属性伤害时，此伤害-1。",
			},
		],
	},

	// ===== 骨 =====
	{
		id: "骨枪蛊",
		rank: 1,
		family: "骨",
		tier: "mass",
		desc: "催动后凝结一支森白骨枪，射程远胜寻常蛊虫",
		art: GU,
		skills: [
			{
				name: "骨枪",
				kind: "template",
				template: "attackRangeMod",
				params: { value: 2 },
				info: "锁定技，你使用【杀】的攻击范围+2。",
			},
		],
	},
	{
		id: "骨竹蛊",
		rank: 1,
		family: "骨",
		tier: "mass",
		desc: "形如一截骨头制成的竹竿，与二转鬼火蛊搭配可修复战骨车轮",
		art: GU,
		skills: [
			{
				name: "骨竹",
				kind: "template",
				template: "attackRangeMod",
				params: { value: 1 },
				info: "锁定技，你使用【杀】的攻击范围+1。",
			},
		],
	},
	{
		id: "铁骨蛊",
		rank: 1,
		family: "骨",
		tier: "mass",
		desc: "催动后全身骨骼转成铁骨，硬抗刀兵",
		art: GU,
		skills: [
			{
				name: "铁骨",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: "any" },
				info: "锁定技，你受到的伤害-1（最低为0）。",
			},
		],
	},

	// ===== 虫 =====
	{
		id: "龙丸蛐蛐蛊",
		rank: 1,
		family: "虫",
		tier: "mass",
		desc: "消耗类蛊虫，催动后身法轻捷，极难被抓住",
		art: CHONG,
		skills: [
			{
				name: "蛐蛐",
				kind: "template",
				template: "distanceMod",
				params: { toOthers: -1 },
				info: "锁定技，你计算与其他角色的距离-1。",
			},
		],
	},
	{
		id: "纸鹤蛊",
		rank: 1,
		family: "虫",
		tier: "mass",
		desc: "后勤类蛊虫，专门用来传信，也是进入三王传承中信王传承的钥匙",
		art: CHONG,
		skills: [
			{
				name: "纸鹤",
				kind: "template",
				template: "giveCard",
				params: { count: 1 },
				info: "出牌阶段限一次，你可以令一名其他角色摸一张牌。",
			},
		],
	},
	{
		id: "留影存声蛊",
		rank: 1,
		family: "虫",
		tier: "mass",
		desc: "靠吸食光芒和声音为生，只能记录一次，记下的画面却历久弥新",
		art: CHONG,
		skills: [
			{
				name: "留影",
				kind: "template",
				template: "viewHandcard",
				params: {},
				info: "出牌阶段限一次，你可以观看一名其他角色的手牌。",
			},
		],
	},
	{
		id: "闪光蛊",
		rank: 1,
		family: "虫",
		tier: "mass",
		desc: "消耗类蛊虫，催动时爆出一片刺目白光",
		art: CHONG,
		skills: [
			{
				name: "闪光",
				kind: "template",
				template: "peekTop",
				params: { count: 1 },
				info: "准备阶段，你可以观看牌堆顶的一张牌并选择是否将其置于牌堆底。",
			},
		],
	},

	// ===== 水 =====
	{
		id: "溪流蛊",
		rank: 1,
		family: "水",
		tier: "mass",
		desc: "白家的标志蛊虫，如同古月一族的月光蛊。催动时身周流水不息",
		art: SHUI,
		skills: [
			{
				name: "溪流",
				kind: "template",
				template: "drawPhaseUse",
				params: { count: 2, cost: 1 },
				info: "出牌阶段限一次，你可以弃置一张手牌，然后摸两张牌。",
			},
		],
	},
	{
		id: "净水蛊",
		rank: 1,
		family: "水",
		tier: "mass",
		desc: "能洗练蛊师的窍壁，把空窍元海里的异种气息化去",
		art: SHUI,
		skills: [
			{
				name: "净水",
				kind: "template",
				template: "cleanse",
				params: {},
				info: "出牌阶段限一次，你可以弃置一张牌，然后回复1点体力。",
			},
		],
	},

	// ===== 影 =====
	{
		id: "隐石蛊",
		rank: 1,
		family: "影",
		tier: "mass",
		desc: "能力是隐身，但只能隐去身体、隐不去衣服，实战价值有限",
		art: YING,
		skills: [
			{
				name: "隐石",
				kind: "template",
				template: "distanceMod",
				params: { fromOthers: 1 },
				info: "锁定技，其他角色计算与你的距离+1。",
			},
		],
	},
	{
		id: "影殇蛊",
		rank: 1,
		family: "影",
		tier: "mass",
		desc: "持蛊者受多少伤，攻击者也要承受其中十分之一",
		art: YING,
		skills: [
			{
				name: "影殇",
				kind: "template",
				template: "reflectDamage",
				params: { value: 1 },
				info: "锁定技，你受到伤害后，伤害来源失去1点体力。",
			},
		],
	},

	// ===== 丹（舍利 / 寿元 / 窍） =====
	{
		id: "青铜舍利蛊",
		rank: 1,
		family: "丹",
		tier: "mass",
		desc: "消耗类蛊虫，能直接提升一转蛊师一个小境界。用掉就没有了",
		art: DAN,
		skills: [
			{
				name: "舍利",
				kind: "template",
				template: "gainMaxHp",
				params: { value: 1 },
				info: "限定技，出牌阶段，你可以令自己的体力上限+1，然后回复1点体力。",
			},
		],
	},
	{
		id: "十年寿蛊",
		rank: 1,
		family: "丹",
		tier: "mass",
		desc: "消耗类蛊虫，用了可增加十到九十年寿命，是蛊师续命的根本",
		art: DAN,
		skills: [
			{
				name: "寿元",
				kind: "template",
				template: "gainMaxHp",
				params: { value: 1 },
				info: "限定技，出牌阶段，你可以令自己的体力上限+1，然后回复1点体力。",
			},
		],
	},
	{
		id: "石窍蛊",
		rank: 1,
		family: "丹",
		tier: "mass",
		desc: "用一次就消失，把蛊师窍壁转成石壁，榨干空窍底蕴以换取瞬间巅峰",
		art: DAN,
		skills: [
			{
				name: "石窍",
				kind: "template",
				template: "gainMaxHp",
				params: { value: 2 },
				info: "限定技，出牌阶段，你可以令自己的体力上限+2，然后回复1点体力。",
			},
		],
	},
	{
		id: "游僵蛊",
		rank: 1,
		family: "丹",
		tier: "mass",
		desc: "僵尸类蛊虫中最经典的一种，化身僵尸后只要定时吸血，就能苟且长存",
		art: DAN,
		skills: [
			{
				name: "游僵",
				kind: "template",
				template: "zombieSave",
				params: {},
				info: "限定技，当你进入濒死状态时，你可以弃置所有手牌，将体力回复至1点，然后摸一张牌。",
			},
		],
	},
];
