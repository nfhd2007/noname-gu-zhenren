// 量产层：一转蛊（模板 + 参数）。
// 每条：{ id, rank, family, tier:"mass", desc, art:{kind:"family", file, palette}, skills:[{name, kind:"template", template, params, info}] }
// 立绘走家族共用底图：art.file 是 art/ 下的透明底主体图，palette 用来在合成时调色。
//
// 批 2 重制原则：
// 1. 一转是 1 血，任何「受到伤害-1」都等于免疫，所以护身类一律带破绽（不能闪 / 每回合一次 / 付牌 / 怕属性）。
// 2. 原著写明「只能维持几个呼吸 / 用一次就消逝」的蛊，改成限次或一次性爆发，不再做永久被动。
// 3. 后勤类不加战力，各自给一个专属机制，弱是设定。
//
// 批 3 修转数：按百科的转数分类，把石窍/清热/纸鹤/游僵/影殇/大肚蛙（二转）、留影存声（三转）
// 移出一转，原样存进 src/data/parked.mjs；补入原著真正的一转蛊 9 只（黑豕/白豕/玉皮/粉豕/书虫/驭犬/皓珠/狼吞/跳僵）。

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
	// ===== 护身：能扛，但都有破绽 =====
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
				template: "armorForbid",
				params: { value: 1, nature: "normal", forbid: "shan" },
				info: "锁定技，当你受到非属性伤害时，此伤害-1；你不能使用或打出【闪】。",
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
				template: "armorOnce",
				params: { value: 1 },
				info: "锁定技，你每回合受到的第一点伤害-1。",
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
				template: "armorHandicap",
				params: { value: 1, nature: "normal", handicap: 1 },
				info: "锁定技，当你受到非属性伤害时，此伤害-1；你的手牌上限-1。",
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
				template: "armorPay",
				params: { value: 1 },
				info: "每当你受到伤害时，你可以弃置一张牌，令此伤害-1。",
			},
		],
	},
	{
		id: "玉皮蛊",
		rank: 1,
		family: "甲",
		tier: "mass",
		desc: "比铜皮蛊更省真元、防御也更厚一分，方正与方源各持有一枚",
		art: JIA,
		skills: [
			{
				name: "玉肤",
				kind: "template",
				template: "armorPay",
				params: { value: 1 },
				info: "每当你受到伤害时，你可以弃置一张牌，令此伤害-1。",
			},
		],
	},
	{
		id: "蜥屋蛊",
		rank: 2,
		family: "甲",
		tier: "mass",
		desc: "二转屋蛊，催动后周身浮现蜥蜴皮般的厚重屋壁，大蜥屋蛊即由其晋升而成",
		art: JIA,
		skills: [
			{
				name: "蜥屋",
				kind: "template",
				template: "distanceMod",
				params: { fromOthers: 2, toOthers: 2 },
				info: "锁定技，其他角色计算与你的距离+2，你计算与其他角色的距离+2。",
			},
			{
				name: "屋脊",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: 2 },
				info: "锁定技，你的手牌上限+2。",
			},
		],
	},
	{
		id: "铁骨蛊",
		rank: 3,
		family: "骨",
		tier: "mass",
		desc: "三转骨蛊，与飞骨盾、玉骨蛊同级，催动后全身骨骼转成铁骨，硬抗刀兵",
		art: GU,
		skills: [
			{
				name: "铁骨",
				kind: "template",
				template: "armorThick",
				params: { value: 1, bonus: 1, gap: 2 },
				info: "锁定技，你受到的伤害-1；若你的手牌数比体力值多出至少2张，此伤害改为-2。",
			},
			{
				name: "淬骨",
				kind: "template",
				template: "armorOnce",
				params: { value: 1 },
				info: "锁定技，每回合你首次受到伤害时，此伤害-1。",
			},
			{
				name: "铁壁",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: 1 },
				info: "锁定技，你的手牌上限+1。",
			},
		],
	},

	// ===== 攻杀：消耗型，开一次就没了 =====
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
				template: "burstSha",
				params: { value: 2 },
				info: "锁定技，出牌阶段开始时，你获得「蛮力」；本阶段你使用的第一张【杀】伤害+2，然后失去「蛮力」。",
			},
		],
	},
	{
		id: "熊力蛊",
		rank: 1,
		family: "兽",
		tier: "mass",
		desc: "熊家的标志蛊虫，如同古月一族的月光蛊。以蜂蜜为食",
		art: SHOU,
		skills: [
			{
				name: "熊力",
				kind: "template",
				template: "shaOnce",
				params: { value: 1, limit: 1 },
				info: "锁定技，你使用【杀】造成的伤害+1；每回合你只能使用一张【杀】。",
			},
		],
	},
	{
		id: "棕熊本力蛊",
		rank: 2,
		family: "力",
		tier: "mass",
		desc: "二转本力蛊，号称一熊之力，比蛮力天牛蛊更猛，也更吃真元",
		art: SHOU,
		skills: [
			{
				name: "熊本力",
				kind: "template",
				template: "paySha",
				params: { value: 2 },
				info: "出牌阶段限一次，你可以弃置一张手牌，令本回合你的【杀】伤害+2。",
			},
			{
				name: "熊皮",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1 },
				info: "锁定技，你受到的伤害-1。",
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
				template: "shaConvert",
				params: { limit: 1 },
				info: "出牌阶段限一次，你可以将一张手牌当【杀】使用；你使用的【杀】造成伤害后，你摸一张牌。",
			},
		],
	},
	{
		id: "黑豕蛊",
		rank: 1,
		family: "力",
		tier: "mass",
		desc: "消耗类蛊虫，增加给蛊师的力量，方源饮黑豕酒时常见此蛊",
		art: LI,
		skills: [
			{
				name: "豕力",
				kind: "template",
				template: "paySha",
				params: { value: 1 },
				info: "出牌阶段限一次，你可以弃置一张手牌，令本回合你的【杀】伤害+1。",
			},
		],
	},
	{
		id: "白豕蛊",
		rank: 1,
		family: "力",
		tier: "mass",
		desc: "同为消耗类力量蛊，与黑豕蛊是一对，常被拿来合炼白玉蛊",
		art: LI,
		skills: [
			{
				name: "白豕",
				kind: "template",
				template: "plusBan",
				params: { sha: 1, ban: "shan" },
				info: "锁定技，你的【杀】伤害+1；你不能使用或打出【闪】。",
			},
		],
	},
	{
		id: "鳄力蛊",
		rank: 2,
		family: "力",
		tier: "mass",
		desc: "二转本力蛊，与背甲蛊同为二转，永久性增加一鳄之力，靠鳄肉一口一口养足才算圆满",
		art: LI,
		skills: [
			{
				name: "鳄力",
				kind: "custom",
				info: "锁定技，你使用【杀】造成的伤害+1。你的准备阶段，若你的「鳄力」标记少于2枚，你可以弃置一张手牌，然后获得1枚「鳄力」；你有2枚「鳄力」时，此伤害改为+2。",
				code: {
					trigger: { player: "phaseZhunbeiBegin", source: "damageBegin3" },
					forced: true,
					filter(event, player, name) {
						if (name === "phaseZhunbeiBegin") return player.countMark("gu_eli") < 2 && player.countCards("h") > 0;
						// 第三参数可能缺省，缺省时按伤害事件处理（与 damageBonus 模板一致）
						if (name && name !== "damageBegin3") return false;
						return !!event.card && get.name(event.card) === "sha";
					},
					async content(event, trigger, player) {
						if (event.triggername === "phaseZhunbeiBegin") {
							// 鳄肉喂养：一次一口，攒满两枚才算「一鳄之力」圆满
							const result = await player
								.chooseToDiscard("h", "〖鳄力〗：弃置一张手牌喂养鳄蛊，然后获得1枚「鳄力」", 1)
								.forResult();
							if (result.bool && result.cards && result.cards.length) player.addMark("gu_eli", 1, false);
							return;
						}
						if (!trigger || event.triggername !== "damageBegin3") return;
						trigger.num += player.countMark("gu_eli") >= 2 ? 2 : 1;
					},
				},
			},
			{
				name: "咬合",
				kind: "template",
				template: "pickOnHit",
				params: {},
				info: "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张手牌。",
			},
		],
	},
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
				info: "锁定技，你的攻击范围+2。",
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
				template: "pickOnHit",
				params: {},
				info: "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张手牌。",
			},
		],
	},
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
				template: "poisonStack",
				params: { need: 2, value: 1 },
				info: "锁定技，你造成伤害后，令受伤角色获得1枚「毒」；其回合结束时若「毒」达到2枚，其失去1点体力并移去所有「毒」。",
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
				template: "stingDiscard",
				params: {},
				info: "锁定技，你造成伤害后，你弃置受伤角色一张牌。",
			},
		],
	},
	{
		id: "驭犬蛊",
		rank: 1,
		family: "兽",
		tier: "mass",
		desc: "奴兽类蛊虫，形似玉石酷似狗头，可驭使犬类野兽，也是犬王传承的钥匙",
		art: SHOU,
		skills: [
			{
				name: "犬噬",
				kind: "template",
				template: "summonSha",
				params: { range: 1 },
				info: "出牌阶段限一次，你可以弃置一张手牌，视为对一名距离1以内的角色使用【杀】。",
			},
		],
	},

	// ===== 续航 =====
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
				info: "锁定技，每回合限一次，当你受到伤害后，你回复1点体力。",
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
				template: "judgeRecoverPay",
				params: {},
				info: "当你受到伤害后，你可以弃置一张手牌，然后进行判定，若结果为红色，你回复1点体力。",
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
				template: "purgeCard",
				params: {},
				info: "出牌阶段限一次，你可以观看一名其他角色的手牌，并弃置其中一张黑色牌。",
			},
		],
	},

	// ===== 后勤：不加战力，各有专属机制 =====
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
				template: "healOther",
				params: {},
				info: "出牌阶段限一次，你可以弃置一张手牌，令一名已受伤的角色回复1点体力。",
			},
		],
	},
	{
		id: "粉豕蛊",
		rank: 1,
		family: "酒食",
		tier: "mass",
		desc: "书里被拿来增肥的趣味蛊虫，吃了睡睡了吃",
		art: SHI,
		skills: [
			{
				name: "催肥",
				kind: "template",
				template: "plusBan",
				params: { maxHandcard: 2, ban: "sha" },
				info: "锁定技，你的手牌上限+2；你不能使用【杀】。",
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
	{
		id: "皓珠蛊",
		rank: 4,
		family: "酒食",
		tier: "mass",
		desc: "四转存储蛊，用来封印蛊虫使其陷入沉眠、易于保存，珠光一照便能收蛊入珠",
		art: SHI,
		skills: [
			{
				name: "封蛊",
				kind: "template",
				template: "emptyDraw",
				params: { count: 2 },
				info: "锁定技，回合结束时，若你没有手牌，你摸两张牌。",
			},
			{
				name: "珠藏",
				kind: "template",
				template: "storeHandcard",
				params: { limit: 1 },
				info: "回合结束时，你可以将至多一张手牌置于武将牌上；每有一张，你的手牌上限+1。",
			},
			{
				name: "聚珠",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: 1 },
				info: "锁定技，你的手牌上限+1。",
			},
			{
				name: "珠光",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1 },
				info: "锁定技，你受到的伤害-1。",
			},
		],
	},
	{
		id: "狼吞蛊",
		rank: 4,
		family: "酒食",
		tier: "mass",
		desc: "狼头鱼肚，四转存储蛊，肚里能塞下一座小山，代价是撑得吃不下别的",
		art: SHI,
		skills: [
			{
				name: "鱼肚",
				kind: "template",
				template: "plusBan",
				params: { maxHandcard: 3, ban: "tao" },
				info: "锁定技，你的手牌上限+3；你不能使用【桃】。",
			},
			{
				name: "藏粮",
				kind: "template",
				template: "storeHandcard",
				params: { limit: 2 },
				info: "回合结束时，你可以将至多两张手牌置于武将牌上；每有一张，你的手牌上限+1。",
			},
			{
				name: "饱食",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: 2 },
				info: "锁定技，你的手牌上限+2。",
			},
			{
				name: "反刍",
				kind: "template",
				template: "drawPhaseUse",
				params: { count: 2, cost: 1 },
				info: "出牌阶段限一次，你可以弃置一张牌，然后摸两张牌。",
			},
		],
	},
	{
		id: "地听肉耳草",
		rank: 2,
		family: "草",
		tier: "mass",
		desc: "二转草蛊，需切掉一只耳朵、把肉耳草黏在伤口上长成新耳，侦察距离堪比三转蛊虫",
		art: CAO,
		skills: [
			{
				name: "地听",
				kind: "template",
				template: "scout",
				params: {},
				info: "准备阶段，你可以观看一名其他角色的手牌。",
			},
			{
				name: "听风",
				kind: "template",
				template: "distanceMod",
				params: { fromOthers: 1, toOthers: 0 },
				info: "锁定技，其他角色计算与你的距离+1。",
			},
		],
	},
	{
		id: "书虫",
		rank: 1,
		family: "虫",
		tier: "mass",
		desc: "将要记的东西喂给书虫吃，从此只要书虫不失，蛊师就能永远清晰地记得",
		art: CHONG,
		skills: [
			{
				name: "记诵",
				kind: "custom",
				info: "出牌阶段限一次，你可以观看牌堆顶的三张牌，并以任意顺序放回。",
				code: {
					enable: "phaseUse",
					usable: 1,
					filter: function filter(event, player) {
							return true;
						},
					content: async function content(event, trigger, player) {
							await player.chooseToGuanxing(3).forResult();
						},
					ai: {
						order: 1,
						result: {
							player: 0.2,
						},
					},
				},
			},
		],
	},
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
				template: "blindDiscard",
				params: {},
				info: "出牌阶段限一次，你可以弃置一张手牌，令一名其他角色弃置一张牌。",
			},
		],
	},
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
				template: "hideDistance",
				params: { value: 1 },
				info: "锁定技，其他角色计算与你的距离+1；你使用【杀】后，本回合此技能失效。",
			},
		],
	},

	// ===== 禁忌：强，但代价写在明面上 =====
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
				template: "relicHp",
				params: { up: 1 },
				info: "限定技，出牌阶段，你可以加1点体力上限并回复1点体力。",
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
				template: "lifeHp",
				params: { up: 2, handicap: 2 },
				info: "限定技，出牌阶段，你可以加2点体力上限并回复2点体力；然后你的手牌上限-2。",
			},
		],
		// 手牌上限惩罚搬到这里承载：本体用掉后会被禁用，挂在它身上的 mod 会一起失效
		extraSkills: [
			{
				name: "寿元_mod",
				kind: "template",
				template: "awakenHandicapMod",
				params: { handicap: 2, owner: "寿元" },
			},
		],
	},
	{
		id: "跳僵蛊",
		rank: 4,
		family: "丹",
		tier: "mass",
		desc: "僵尸类蛊虫的第四阶——二转游僵、三转毛僵、四转跳僵、五转飞僵，跳僵已能一跳丈余、尸身不腐",
		art: DAN,
		skills: [
			{
				name: "跳僵",
				kind: "template",
				template: "zombieSave",
				params: {},
				info: "限定技，当你进入濒死状态时，你可以弃置所有手牌，将体力回复至1点，然后摸一张牌。",
			},
			{
				name: "尸行",
				kind: "template",
				template: "distanceMod",
				params: { fromOthers: 0, toOthers: 1 },
				info: "锁定技，你计算与其他角色的距离-1。",
			},
			{
				name: "僵壳",
				kind: "template",
				template: "armorThick",
				params: { value: 1, bonus: 1, gap: 1 },
				info: "锁定技，你受到的伤害-1；若你的手牌数大于你的体力值，此伤害改为-2。",
			},
			{
				name: "尸毒",
				kind: "template",
				template: "stingDiscard",
				params: {},
				info: "锁定技，你造成伤害后，令受伤角色弃置一张牌。",
			},
		],
	},

	// 2.59 补漏：原文卷一·206 与 水箭蛊、灵涎蛊 同批三选一，只提名称、未写效果，机制为自拟
	{
		id: "火衣蛊",
		rank: 1,
		family: "甲",
		tier: "mass",
		desc: "外形像一件薄如蝉翼的红纱衣，贴上皮肤即成，火中取栗也不至于立毙（原文仅提及名称，效果为自拟）",
		art: JIA,
		skills: [
			{
				name: "火衣",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: "fire" },
				info: "锁定技，当你受到火属性伤害时，此伤害-1。",
			},
		],
	},

	// 2.59 补漏：原文卷一·206 与 水箭蛊、火衣蛊 同批三选一。三只里唯一纯治疗，
	// 原文外形「灰不溜秋、石头一样的质地，看着完全不像活物」，关键设定是
	// 「灵涎蛊暗中运用，一点外在的表现都没有」——配火衣蛊遮住全身，「谁能看得出里面的疗伤情况」。
	{
		id: "灵涎蛊",
		rank: 1,
		family: "水",
		tier: "mass",
		desc: "外形像一只石头蛤蟆，灰不溜秋、石头一样的质地，看着完全不像活物；能给蛊师疗伤，且暗中运用，一点外在的表现都没有",
		art: SHUI,
		skills: [
			{
				// 不能做成"出牌阶段当【桃】用"：一转=1 血，出牌阶段永远满血，【桃】对自己用不出来，等于空技能。
				// 改成濒死触发才贴原著——别人看不出你还有救，正是"毫无外在表现"的价值所在。
				name: "灵涎",
				kind: "custom",
				info: "锁定技，当你进入濒死状态时，你回复1点体力（每回合限一次）。",
				code: {
					trigger: { player: "dying" },
					forced: true,
					usable: 1,
					filter(event, player) {
						return player.hp < 1;
					},
					async content(event, trigger, player) {
						await player.recover(1);
					},
				},
			},
		],
	},
];
