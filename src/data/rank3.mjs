// 三转层：3 血 3 技能。
// 首批 4 只：parked.mjs 归位的留影存声蛊（原著三转，原先只有 1 技能，按硬规则补到 3 个）
//            + 原著三转的雪球蛊、木魅蛊、光牢蛊。
//
// 三转口径：
// 1. 三转开始有"多段结构"——一只有进攻、有防御、有节奏，不再是一转那种单一功能。
// 2. 减伤可以做到无破绽，但数值仍是 1，靠血少平衡（3 血）。
// 3. 控场必须能反制：冰封跳阶段、光牢翻面都要求先打中人 / 有目标可指。
// 4. 原著里三转蛊已经是"一方强者"级别，技能允许组合（禁杀 + 减伤 + 回复）出现在同一只身上。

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
	// ===== 冰控 =====
	{
		id: "雪球蛊",
		rank: 3,
		family: "水",
		tier: "rank3",
		desc: "三转蛊虫，凝真元成雪球，砸中即封，方源在青茅山雪战中的主力",
		art: SHUI,
		skills: [
			{
				name: "雪球",
				kind: "template",
				template: "natureSha",
				params: { nature: "ice", limit: 1 },
				info: "出牌阶段限一次，你可以将一张手牌当冰属性【杀】使用。",
			},
			{
				name: "冰封",
				kind: "template",
				template: "freezeOnHit",
				params: { nature: "ice" },
				info: "锁定技，你造成冰属性伤害后，受伤角色跳过其下个出牌阶段。",
			},
			{
				name: "凝霜",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: "ice" },
				info: "锁定技，你受到的冰属性伤害-1。",
			},
		],
	},

	// ===== 坦克恢复 =====
	{
		id: "木魅蛊",
		rank: 3,
		family: "草",
		tier: "rank3",
		desc: "三转蛊虫，木道化魅，缠人而不伤人，越拖越难杀",
		art: CAO,
		skills: [
			{
				name: "化魅",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: "normal" },
				info: "锁定技，你受到的非属性伤害-1。",
			},
			{
				name: "魅息",
				kind: "template",
				template: "idleReward",
				params: { kind: "recover", count: 1 },
				info: "锁定技，回合结束时，若你本回合未造成伤害，你回复1点体力。",
			},
			{
				name: "缠绕",
				kind: "template",
				template: "tangleSha",
				params: {},
				info: "出牌阶段限一次，你可以令一名角色本回合不能使用【杀】。",
			},
		],
		extraSkills: [
			{
				name: "缠缚",
				kind: "template",
				template: "banShaAura",
				params: {},
				info: "锁定技，本回合你不能使用【杀】。",
			},
		],
	},

	// ===== 控制 =====
	{
		id: "光牢蛊",
		rank: 3,
		family: "丹",
		tier: "rank3",
		desc: "三转蛊虫，聚光成牢，锁住的不只是身体，连退路一并封死",
		art: DAN,
		skills: [
			{
				name: "光牢",
				kind: "template",
				template: "turnOverDraw",
				params: { count: 2 },
				info: "出牌阶段限一次，你可以令一名角色翻面，然后其摸两张牌。",
			},
			{
				name: "折射",
				kind: "template",
				template: "deflectSha",
				params: {},
				info: "当你成为【杀】的目标时，你可以弃置一张牌，将此【杀】转移给你攻击范围内的一名其他角色。",
			},
			{
				name: "聚光",
				kind: "template",
				template: "lightFocus",
				params: { value: 1 },
				info: "锁定技，你使用【杀】无距离限制，且你的【杀】伤害+1。",
			},
		],
	},

	// ===== 记录（从 parked 归位） =====
	{
		id: "留影存声蛊",
		rank: 3,
		family: "影",
		tier: "rank3",
		desc: "靠吸食光芒和声音为生，只能记录一次，记下的画面却历久弥新",
		art: { kind: "own", file: "留影存声蛊.jpg" },
		skills: [
			{
				name: "留影",
				kind: "template",
				template: "viewNoSha",
				params: {},
				info: "出牌阶段限一次，你可以观看一名其他角色的手牌；若如此做，本回合你不能使用【杀】。",
			},
			{
				name: "存声",
				kind: "template",
				template: "shaHitDraw",
				params: { count: 1 },
				info: "锁定技，你的【杀】造成伤害后，你摸一张牌。",
			},
			{
				name: "余音",
				kind: "template",
				template: "idleReward",
				params: { kind: "draw", count: 2 },
				info: "锁定技，回合结束时，若你本回合未造成伤害，你摸两张牌。",
			},
		],
	},
];
