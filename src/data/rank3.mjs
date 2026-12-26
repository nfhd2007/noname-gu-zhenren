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
				info: "锁定技，当你受到冰属性伤害时，此伤害-1。",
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
				template: "hurtDiscardSource",
				params: {},
				info: "当你受到伤害后，你可以弃置伤害来源一张牌。",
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


	// ===== 记录（从 parked 归位） =====
	{
		id: "留影存声蛊",
		rank: 3,
		family: "影",
		tier: "rank3",
		desc: "靠吸食光芒和声音为生，一击的影、一句话的声音都能收进蛊里，日后仍能放出",
		art: { kind: "own", file: "留影存声蛊.jpg" },
		skills: [
			{
				name: "留影",
				kind: "custom",
				info: "出牌阶段限一次，你可以观看弃牌堆，获得其中一张本回合进入弃牌堆的牌。",
				code: {
					enable: "phaseUse",
					usable: 1,
					filter: function filter(event, player) {
							const pile = Array.from(ui.discardPile.childNodes);
							if (!pile.length) return false;
							const atPile = function (pos) {
									if (Array.isArray(pos)) return pos.includes(ui.discardPile);
									return pos === ui.discardPile;
								};
							const used = game.getGlobalHistory("useCard", function (evt) {
									return !!evt.card && pile.includes(evt.card);
								});
							if (used.length) return true;
							return game.filterPlayer(function (p) {
									return p.getHistory("lose", function (evt) {
											return atPile(evt.position) && !!evt.cards && evt.cards.some(function (c) {
													return pile.includes(c);
												});
										}).length > 0;
								}).length > 0;
						},
					content: async function content(event, trigger, player) {
							const pile = Array.from(ui.discardPile.childNodes);
							const atPile = function (pos) {
									if (Array.isArray(pos)) return pos.includes(ui.discardPile);
									return pos === ui.discardPile;
								};
							const list = [];
							const add = function (c) {
									if (c && pile.includes(c) && !list.includes(c)) list.push(c);
								};
							game.getGlobalHistory("useCard").forEach(function (evt) {
									add(evt.card);
								});
							game.filterPlayer(function (p) {
									p.getHistory("lose").forEach(function (evt) {
											if (atPile(evt.position) && evt.cards) evt.cards.forEach(add);
										});
								});
							if (!list.length) return;
							const result = await player.chooseCardButton(list, "留影：选择一张本回合进入弃牌堆的牌", true, [1, 1]).forResult();
							const pick = result && result.links;
							if (!pick || !pick.length) return;
							await player.gain(pick.slice(0, 1), "gain2");
						},
					ai: { order: 8, result: { player: 1 } },
				},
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

	// ===== 批 7：纯现成模板 11 只 =====

	// 水行防御，体沉而稳
	{
		id: "天蓬蛊",
		rank: 3,
		family: "水",
		tier: "rank3",
		desc: "三转蛊虫，白玉蛊与水行防御蛊合炼而成，一蓬水幕罩身，攻守都不吃亏，只是身子越炼越沉",
		art: SHUI,
		skills: [
			{
				name: "天蓬",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: "normal" },
				info: "锁定技，当你受到非属性伤害时，此伤害-1。",
			},
			{
				name: "水甲",
				kind: "template",
				template: "guardOthers",
				params: { value: 1 },
				info: "锁定技，其他角色计算与你的距离+1。",
			},
			{
				name: "蓬身",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: -1 },
				info: "锁定技，你的手牌上限-1。",
			},
		],
	},

	// 酒道晋升，真元醇厚
	{
		id: "七香酒虫",
		rank: 3,
		family: "酒食",
		tier: "rank3",
		desc: "四味酒虫再进一步，一虫七香，饮一口真元就涨一截，蛊师随身带着当补药",
		art: SHI,
		skills: [
			{
				name: "七香",
				kind: "template",
				template: "drawPhaseUse",
				params: { count: 2, cost: 1 },
				info: "出牌阶段限一次，你可以弃置一张手牌，然后摸两张牌。",
			},
			{
				name: "凝元",
				kind: "template",
				template: "damageBonus",
				params: { value: 1 },
				info: "锁定技，你使用【杀】造成的伤害+1。",
			},
			{
				name: "酒香",
				kind: "template",
				template: "idleReward",
				params: { kind: "draw", count: 1 },
				info: "锁定技，回合结束时，若你本回合未造成伤害，你摸一张牌。",
			},
		],
	},

	// 风气蛊逆炼，力气见长
	{
		id: "力气蛊",
		rank: 3,
		family: "力",
		tier: "rank3",
		desc: "三转蛊虫，风气蛊逆炼而成，催动时双臂鼓胀如铁，一拳下去骨头都要震裂",
		art: LI,
		skills: [
			{
				name: "力气",
				kind: "template",
				template: "damageBonus",
				params: { value: 1 },
				info: "锁定技，你使用【杀】造成的伤害+1。",
			},
			{
				name: "气散",
				kind: "template",
				template: "stingDiscard",
				params: {},
				info: "锁定技，你造成伤害后，弃置受伤角色一张牌。",
			},
			{
				name: "借力",
				kind: "template",
				template: "drawPhaseUse",
				params: { count: 2, cost: 2 },
				info: "出牌阶段限一次，你可以弃置两张手牌，然后摸两张牌。",
			},
		],
	},

	// 屋蛊一脉，三层空间
	{
		id: "三星洞",
		rank: 3,
		family: "甲",
		tier: "rank3",
		desc: "三转屋蛊，洞开三层，越往里越深，外人一步踏进来就再难找到出口",
		art: JIA,
		skills: [
			{
				name: "洞天",
				kind: "template",
				template: "guardOthers",
				params: { value: 1 },
				info: "锁定技，其他角色计算与你的距离+1。",
			},
			{
				name: "三层",
				kind: "template",
				template: "storeHandcard",
				params: { limit: 3 },
				info: "回合结束时，你可以将至多三张手牌置于武将牌上，每张令你的手牌上限+1。",
			},
			{
				name: "屋窄",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: -1 },
				info: "锁定技，你的手牌上限-1。",
			},
		],
	},

	// 蜥屋蛊，厚甲慢行
	{
		id: "大蜥屋蛊",
		rank: 3,
		family: "甲",
		tier: "rank3",
		desc: "三转屋蛊，剥大蜥之皮为屋，厚得刀砍不进，代价是挪一步都要歇半天",
		art: JIA,
		skills: [
			{
				name: "蜥甲",
				kind: "template",
				template: "armorThick",
				params: { value: 1, bonus: 1 },
				info: "锁定技，你受到的伤害-1；若你的手牌数大于体力值，此伤害再-1。",
			},
			{
				name: "藏身",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: 2 },
				info: "锁定技，你的手牌上限+2。",
			},
			{
				name: "屋重",
				kind: "template",
				template: "guardOthers",
				params: { value: -1 },
				info: "锁定技，其他角色计算与你的距离-1（重甲挪不动，谁都能贴上来）。",
			},
		],
	},

	// 三转攻击最强一档
	{
		id: "剑影蛊",
		rank: 3,
		family: "影",
		tier: "rank3",
		desc: "三转蛊虫，飞剑一出只剩一道影，剑光落地时人已经倒了，是三转攻击蛊里的顶尖",
		art: YING,
		skills: [
			{
				name: "剑影",
				kind: "template",
				template: "rangePierce",
				params: { range: 1, value: 1 },
				info: "锁定技，你的攻击范围+1；你对装备区有牌的角色使用【杀】造成伤害时，此伤害+1。",
			},
			{
				name: "影击",
				kind: "template",
				template: "shaHitDraw",
				params: { count: 1 },
				info: "锁定技，你的【杀】造成伤害后，你摸一张牌。",
			},
			{
				name: "剑罡",
				kind: "template",
				template: "shaOnce",
				params: { value: 1, limit: 1 },
				info: "锁定技，你每回合使用的第一张【杀】伤害+1，且不计入使用次数。",
			},
		],
	},

	// 破空传讯
	{
		id: "飞剑传书蛊",
		rank: 3,
		family: "丹",
		tier: "rank3",
		desc: "三转蛊虫，把书信炼进飞剑里，破空而去，千里之外也能递到手上",
		art: DAN,
		skills: [
			{
				name: "飞书",
				kind: "template",
				template: "sendDraw",
				params: {},
				info: "出牌阶段限一次，你可以将一张手牌交给一名其他角色，然后摸一张牌。",
			},
			{
				name: "飞剑",
				kind: "template",
				template: "summonSha",
				params: { range: 2 },
				info: "出牌阶段限一次，你可以弃置一张手牌，视为对攻击范围内一名角色使用【杀】。",
			},
			{
				name: "破空",
				kind: "template",
				template: "attackRangeMod",
				params: { value: 2 },
				info: "锁定技，你的攻击范围+2。",
			},
		],
	},

	// 飞行机动
	{
		id: "鹰翼蛊",
		rank: 3,
		family: "虫",
		tier: "rank3",
		desc: "三转蛊虫，肋下生出一对鹰翼，起落之间已掠过半座山头，追不上也打不着",
		art: CHONG,
		skills: [
			{
				name: "鹰翼",
				kind: "template",
				template: "distanceMod",
				params: { toOthers: -1, unlessMark: "gu_winghurt" },
				info: "锁定技，你计算与其他角色的距离-1；若你本回合已受伤，此效果失效。",
			},
			{
				name: "俯冲",
				kind: "template",
				template: "extraSha",
				params: { limit: 1 },
				info: "出牌阶段限一次，你可以将一张手牌当【杀】使用（不计入出杀次数）。",
			},
			{
				name: "乘风",
				kind: "template",
				template: "armorOnce",
				params: { value: 1, key: "gu_yingyi", markOnHit: "gu_winghurt" },
				info: "锁定技，每回合你受到的第一点伤害-1；当你受到伤害后，本回合〖鹰翼〗失效。",
			},
		],
	},

	// 真元转换，加速修行（不是治疗蛊）
	{
		id: "骨肉团圆蛊",
		rank: 3,
		family: "骨",
		tier: "rank3",
		// 原文落点：①第 27 节——灰骨才子构想「如果有一种蛊，能够将别人的真元，转化为自己的真元」，
		// 炼制「必须得两位蛊师同时出手，而这两位蛊师，必须有血亲关系……依靠同根血脉中的联系，才能进行真元的转换」；
		// ②第 46 节「六分雪银真元进入到方源的空窍中」、第 166 节反向「灌注到白凝冰的空窍当中，帮助她温养窍壁」——双向；
		// ③第 102 节「真元通过骨肉团圆蛊的转化，消减几分，全数倾注到方源的空窍当中」——有损耗，不是原样搬运；
		// ④第 99 节「若不动用骨肉团圆蛊这类的蛊虫，蛊师相互灌输真元，会导致异种真元纠克，最终空窍爆炸」——它是安全通道；
		// ⑤第 146 节「它只是三转」、第 176 节「三转骨肉团圆蛊」——转数铁证，三转不降。
		// 第 32 节那句「位阶低，即便是一二转的蛊师也能够使用」讲的是谁能用，不是它的位阶。
		// 2.69 重做：原来做成「受伤回血 + 弃牌救人 + 加上限」的医疗蛊，方向反了，改为资源循环。
		desc: "三转蛊虫，靠同根血脉把一方的真元渡进另一方空窍，转化有损耗，但修行起来一日千里。血亲之间是互补，对外人则是异种相冲",
		art: GU,
		skills: [
			{
				name: "转元",
				kind: "custom",
				info: "出牌阶段限一次，你可以将一张手牌交给一名其他角色，然后摸两张牌。",
				code: {
					enable: "phaseUse",
					usable: 1,
					filter(event, player) {
						return player.countCards("h") > 0 && game.hasPlayer((c) => c !== player);
					},
					async content(event, trigger, player) {
						const result = await player
							.chooseCardTarget({
								position: "h",
								selectCard: 1,
								filterCard: () => true,
								filterTarget(card, player, target) {
									return target !== player;
								},
								ai1() {
									return 1;
								},
								ai2(target) {
									return get.attitude(player, target) > 0 ? 2 : -1;
								},
								prompt: "转元：将一张手牌交给一名其他角色，然后摸两张牌",
							})
							.forResult();
						if (!result.bool || !result.cards || !result.cards.length) return;
						const target = result.targets[0];
						// 同源：血亲之外要付代价——异种真元相冲，须先以净水洗去（第 99 / 27 节）
						if (target.group !== player.group) {
							const pay = await player
								.chooseToDiscard("h", "同源：对非同势力角色转元，须先弃置一张手牌", 1)
								.forResult();
							if (!pay.bool) return;
						}
						await player.give(result.cards[0], target);
						await player.draw(2);
						player.storage.gu_grt = true;
						game.log(player, "发动了", "#g转元");
					},
					ai: { order: 4, result: { player: 1 } },
				},
			},
			{
				name: "同源",
				kind: "custom",
				info: "锁定技，〖转元〗对与你势力相同的角色发动时不受限制；对非同势力角色发动，你须先弃置一张手牌。",
				code: { forced: true },
			},
			{
				name: "团圆",
				kind: "custom",
				info: "锁定技，回合结束时，若你本回合发动过〖转元〗且已受伤，你回复1点体力。",
				code: {
					forced: true,
					trigger: { player: "phaseEnd" },
					filter(event, player) {
						return !!player.storage.gu_grt;
					},
					async content(event, trigger, player) {
						player.storage.gu_grt = false;
						if (player.hp < player.maxHp) {
							await player.recover(1);
							game.log(player, "发动了", "#g团圆");
						}
					},
				},
			},
		],
	},

	// 金道防御，引雷入体
	{
		id: "金罡蛊",
		rank: 3,
		family: "甲",
		tier: "rank3",
		desc: "三转蛊虫，金罡罩体，寻常刀剑近了身就被弹开，唯雷电能穿得进去",
		art: JIA,
		skills: [
			{
				name: "金罡",
				kind: "template",
				template: "armorCostCard",
				params: { value: 1, nature: "normal" },
				info: "锁定技，当你受到非属性伤害时，此伤害-1；然后你须弃置一张牌（无牌则不弃）。",
			},
			{
				name: "罡气",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: "thunder" },
				info: "锁定技，当你受到雷属性伤害时，此伤害-1。",
			},
			{
				name: "锋锐",
				kind: "template",
				template: "idleReward",
				params: { kind: "draw", count: 1 },
				info: "锁定技，回合结束时，若你本回合未造成伤害，你摸一张牌。",
			},
		],
	},

	// 金道抗打，硬而迟缓
	{
		id: "钢筋蛊",
		rank: 3,
		family: "骨",
		tier: "rank3",
		desc: "三转蛊虫，周身骨骼炼得跟钢筋一样，砸不烂也砍不断，就是走路一步一顿",
		art: GU,
		skills: [
			{
				name: "钢筋",
				kind: "template",
				template: "armorOnce",
				params: { value: 1, key: "gu_gangjin" },
				info: "锁定技，每回合你受到的第一点伤害-1。",
			},
			{
				name: "硬骨",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: 1 },
				info: "锁定技，你的手牌上限+1。",
			},
			{
				name: "僵直",
				kind: "template",
				template: "distanceMod",
				params: { toOthers: 1 },
				info: "锁定技，你计算与其他角色的距离+1。",
			},
		],
	},

	// ===== 批 8：骨甲、冰寒、气道、寿养、花道、人药 10 只 =====

	// 骨道强化：玉质骨骼，碎了能长
	{
		id: "玉骨蛊",
		rank: 3,
		family: "骨",
		tier: "rank3",
		desc: "三转蛊虫，一身骨骼温润如白玉，刀斧加身只留一道白痕。原著里是一次性蛊，碎一次就得重新养",
		art: GU,
		skills: [
			{
				name: "玉骨",
				kind: "custom",
				info: "锁定技，当你受到伤害时，防止此伤害，然后你失去〖玉骨〗。",
				code: {
					trigger: {
						player: "damageBegin3",
					},
					forced: true,
					filter: function filter(event, player) {
							return !(player.disabledSkills && player.disabledSkills["玉骨"]) && event.num > 0;
						},
					content: async function content(event, trigger, player) {
							trigger.num = 0;
							// 注意签名是 disableSkill(原因, 目标技能)：只传一个参数时第二个是 undefined，
							// 函数直接空转，技能根本不会被禁掉（2.44 实机就是这么没生效的）
							player.disableSkill("玉骨", "玉骨");
						},
				},
			},
			{
				name: "玉碎",
				kind: "template",
				template: "reflectDamage",
				params: { value: 1 },
				info: "锁定技，当你受到伤害后，伤害来源失去1点体力。",
			},
			{
				name: "温养",
				kind: "custom",
				info: "回合结束时，若〖玉骨〗已失效，你可以弃置一张牌，令〖玉骨〗复原并回复1点体力。",
				code: {
					trigger: {
						player: "phaseEnd",
					},
					filter: function filter(event, player) {
							return !!(player.disabledSkills && player.disabledSkills["玉骨"]) && player.countCards("h") > 0;
						},
					content: async function content(event, trigger, player) {
							await player.chooseToDiscard("h", "温养：弃置一张牌，修复玉骨并回复1点体力", 1, true).forResult();
							player.enableSkill("玉骨");
							await player.recover();
						},
				},
			},
		],
	},

	// 骨道护人：骨片飞旋替人挡
	{
		id: "飞骨盾",
		rank: 3,
		family: "骨",
		tier: "rank3",
		desc: "三转蛊虫，骨片脱体飞旋，能替主人挡下一击，也能横在同伴身前",
		art: GU,
		skills: [
			{
				name: "飞盾",
				kind: "template",
				template: "guardOtherDamage",
				params: { value: 1 },
				info: "每回合限一次，其他角色受到伤害时，你可以弃置一张牌，令此伤害-1。",
			},
			{
				name: "骨壁",
				kind: "template",
				template: "armorOnce",
				params: { value: 1, key: "gu_feigu" },
				info: "锁定技，每回合你受到的第一点伤害-1。",
			},
			{
				name: "悬盾",
				kind: "template",
				template: "distanceMod",
				params: { fromOthers: 1 },
				info: "锁定技，其他角色计算与你的距离+1。",
			},
		],
	},

	// 冰道近身反噬：寒意顺伤口倒灌
	{
		id: "冰肌蛊",
		rank: 3,
		family: "水",
		tier: "rank3",
		desc: "三转蛊虫，肌肤覆着一层薄冰，碰一下就被寒气顺着骨头往里钻",
		art: SHUI,
		skills: [
			{
				name: "寒霜",
				kind: "template",
				template: "auraDamage",
				params: { value: 1, nature: "ice", range: 1 },
				info: "锁定技，当你受到距离1以内的角色造成的伤害后，该角色受到1点冰属性伤害。",
			},
			{
				name: "冰肌",
				kind: "template",
				template: "reduceDamage",
				params: { value: 1, nature: "ice" },
				info: "锁定技，当你受到冰属性伤害时，此伤害-1。",
			},
			{
				name: "玉容",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: 1 },
				info: "锁定技，你的手牌上限+1。",
			},
		],
	},

	// 冰道凝晶：硬，且能远程投掷
	{
		id: "冰晶蛊",
		rank: 3,
		family: "水",
		tier: "rank3",
		desc: "三转蛊虫，吐出的寒气凝成棱晶，既可贴身当甲，也能掷出去钉人",
		art: SHUI,
		skills: [
			{
				name: "冰晶",
				kind: "template",
				template: "armorThick",
				params: { value: 1, bonus: 1 },
				info: "锁定技，你受到的伤害-1；若你的手牌数大于体力值，改为-2。",
			},
			{
				name: "凝棱",
				kind: "template",
				template: "natureSha",
				params: { nature: "ice", limit: 1 },
				info: "出牌阶段限一次，你可以将一张手牌当冰属性【杀】使用。",
			},
			{
				name: "霜刃",
				kind: "template",
				template: "summonSha",
				params: { range: 2 },
				info: "出牌阶段限一次，你可以弃置一张手牌，视为对一名距离2以内的角色使用【杀】。",
			},
		],
	},

	// 气道：储气、憋劲、浮空
	{
		id: "气囊蛊",
		rank: 3,
		family: "虫",
		tier: "rank3",
		desc: "三转蛊虫，体内养着一囊浊气，憋得越久喷得越狠，胀起来还能托着人浮空",
		art: CHONG,
		skills: [
			{
				name: "储气",
				kind: "template",
				template: "leafTokenStart",
				params: { limit: 3, key: "gu_qi", start: 1 },
				info: "锁定技，游戏开始时，你获得1枚「气」；此后回合结束时，你获得1枚「气」，至多3枚。",
			},
			{
				name: "气爆",
				kind: "template",
				template: "markBurst",
				params: { key: "gu_qi", cost: 2, charge: "gu_burst", sub: "气爆·力" },
				info: "出牌阶段限一次，你可以移去两个「气」，本回合你使用的下一张【杀】伤害+2。",
			},
			{
				name: "浮空",
				kind: "template",
				template: "distanceMod",
				params: { toOthers: -1 },
				info: "锁定技，你计算与其他角色的距离-1。",
			},
		],
		// 「气爆」的伤害结算子技能，靠主技能的 group 自动获得，不进武将技能表（不占三转的三个技能位）
		extraSkills: [
			{
				name: "气爆·力",
				kind: "template",
				template: "burstHit",
				params: { charge: "gu_burst", value: 2 },
				info: "",
			},
		],
	},

	// 寿道进阶：续命千年，手脚变慢
	{
		id: "千年寿蛊",
		rank: 3,
		family: "丹",
		tier: "rank3",
		desc: "三转蛊虫，百年寿蛊的进阶，一枚能续千年，代价是手脚一年比一年沉",
		art: DAN,
		skills: [
			{
				name: "续寿",
				kind: "template",
				template: "lifeHp",
				params: { up: 3, handicap: 2 },
				info: "限定技，出牌阶段，你可以加3点体力上限并回复3点体力；然后你的手牌上限-2。",
			},
			{
				name: "龟息",
				kind: "template",
				template: "recoverAfterDamaged",
				params: { times: 1, value: 1 },
				info: "锁定技，每回合你第一次受到伤害后，回复1点体力。",
			},
			{
				name: "长眠",
				kind: "template",
				template: "idleReward",
				params: { kind: "recover", count: 1 },
				info: "锁定技，回合结束时，若你本回合未造成伤害，你回复1点体力。",
			},
		],
		extraSkills: [
			{
				name: "续寿_mod",
				kind: "template",
				template: "awakenHandicapMod",
				params: { handicap: 2, owner: "续寿" },
			},
		],
	},

	// 佛光护体：什么都挡一点，还能自净
	{
		id: "白银舍利蛊",
		rank: 3,
		family: "甲",
		tier: "rank3",
		desc: "三转蛊虫，舍利子外裹一层白银，光一照邪祟自散。原著里是一次性蛊，一枚五万元石，烧掉只为拔高空窍底蕴",
		art: JIA,
		skills: [
			{
				name: "银舍",
				kind: "template",
				template: "relicHp",
				params: { up: 2 },
				info: "限定技，出牌阶段，你可以加2点体力上限并回复2点体力。",
			},
			{
				name: "银辉",
				kind: "template",
				template: "cleanse",
				params: {},
				info: "出牌阶段限一次，你可以弃置一张牌，然后回复1点体力。",
			},
			{
				name: "净障",
				kind: "template",
				template: "recoverAfterDamaged",
				params: { times: 1, value: 1 },
				info: "锁定技，每回合你第一次受到伤害后，回复1点体力。",
			},
		],
	},

	// 花道：开合藏物，合起来是甲。原文一律写作「兜率花」（与兜笼草齐名，能存食物、藏元石）
	{
		id: "兜率花",
		rank: 3,
		family: "草",
		tier: "rank3",
		desc: "三转蛊虫，原文作「兜率花」，与兜笼草齐名，花瓣一开一合能藏下一堆物件，合拢时又硬得像块铁",
		art: CAO,
		skills: [
			{
				name: "花藏",
				kind: "template",
				template: "storeHandcard",
				params: { limit: 2 },
				info: "回合结束时，你可以将至多两张手牌置于武将牌上，每张令你的手牌上限+1。",
			},
			{
				name: "花甲",
				kind: "template",
				template: "armorCostCard",
				params: { value: 1, nature: "normal" },
				info: "锁定技，当你受到非属性伤害时，此伤害-1；然后你须弃置一张牌（无牌则不弃）。",
			},
			{
				name: "花开",
				kind: "template",
				template: "drawIfShort",
				params: { count: 1 },
				info: "锁定技，回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
			},
		],
	},

	// 花道蓄爆：攒苞，然后一口气开
	{
		id: "花苞蛊",
		rank: 3,
		family: "草",
		tier: "rank3",
		desc: "三转蛊虫，平时缩成一枚干苞，攒够了养分才开，一开就是满树",
		art: CAO,
		skills: [
			{
				name: "含苞",
				kind: "template",
				template: "leafToken",
				params: { limit: 3 },
				info: "锁定技，回合结束时，若你的「苞」不足3枚，你获得1枚「苞」。",
			},
			{
				name: "绽放",
				kind: "template",
				template: "leafHeal",
				params: {},
				info: "出牌阶段限一次，你可以移去一枚「苞」，令一名角色回复1点体力。",
			},
			{
				name: "花期",
				kind: "template",
				template: "burstSha",
				params: { value: 2 },
				info: "锁定技，出牌阶段开始时，你蓄力；本阶段你使用的第一张【杀】伤害+2。",
			},
		],
	},

	// 人道邪法：以人为药（2.70 按原著重做）
	{
		id: "人药蛊",
		rank: 3,
		family: "毒",
		tier: "rank3",
		// 原著卷四·第二十七节（节名即「人药蛊」）：
		// 「这人药蛊，是一种三转蛊。用人类孩童当做炼蛊的主要材料，历时数年，慢慢炼成。
		//   人药蛊一旦炼成，就只能使用一次，能给人增添寿命，但后遗症颇大。」
		// 同节还有两处机制落点：
		// ①「依照人药蛊炼制步骤，会令人的身体机能大大提高」——药人先被养壮；
		// ②「韩立身上的蛊虫可以时刻监视他的动态」「韩立出事之后，墨大夫就飞一般的赶来」——蛊虫盯人。
		// 2.70 重做：旧版是吸养型（lifesteal + poisonStrike + stealCard），与「一次性续命蛊」定位相反。
		// 改为绑定式：开局锁一名「药人」，其被养壮并全程被监视，最后一次性抽干换寿。
		desc: "三转蛊虫，以活人为材、历时数年慢慢养成。养成之后只用一次：把药人的寿元抽进自己空窍，后遗症极大",
		art: DU,
		skills: [
			{
				name: "炼材",
				kind: "custom",
				info: "锁定技，游戏开始时，你选择一名其他角色，其成为「药人」。锁定技，「药人」的摸牌阶段多摸一张牌；其获得牌后，你可以查看其所有手牌。",
				code: {
					forced: true,
					trigger: { global: "gameStart" },
					async content(event, trigger, player) {
						// 重开一局时 gameStart 会再触发一次，先清掉上局残留
						if (player.storage.gu_yaoren) {
							player.storage.gu_yaoren.removeSkill("人药·药人");
							delete player.storage.gu_yaoren;
						}
						const result = await player
							.chooseTarget(
								"炼材：选择一名其他角色，其成为「药人」",
								(card, player, target) => target !== player
							)
							.set("ai", (target) => -get.attitude(player, target))
							.forResult();
						if (!result.bool) return;
						const target = result.targets[0];
						player.storage.gu_yaoren = target;
						target.addSkill("人药·药人");
						game.log(player, "将", target, "炼成了", "#g药人");
					},
				},
			},
			{
				name: "人药",
				kind: "custom",
				info: "限定技，出牌阶段，你可以加 2 点体力上限并回复 2 点体力，然后令「药人」减 2 点体力上限（至多减至 1）。",
				code: {
					enable: "phaseUse",
					usable: 1,
					limited: true,
					skillAnimation: true,
					animationColor: "purple",
					filter(event, player) {
						const target = player.storage.gu_yaoren;
						return (
							!!target &&
							target.isAlive() &&
							target.maxHp > 1 &&
							!player.awakenedSkills.includes("人药")
						);
					},
					async content(event, trigger, player) {
						const target = player.storage.gu_yaoren;
						player.awakenSkill("人药");
						// 先把寿元接到自己身上：加 2 点上限、回 2 点体力
						player.gainMaxHp(2);
						player.recover(2);
						// 后遗症：服用者此后每回合少摸一张牌（形式自拟，原文只有「后遗症颇大」五字）
						player.storage.gu_ryy_after = true;
						// 再抽药人的寿元：只削体力上限，体力随上限自动夹取，不再额外失血
						const x = Math.min(2, target.maxHp - 1);
						if (x > 0) await target.loseMaxHp(x);
						game.log(player, "抽干了", target, "的寿元");
					},
					ai: { order: 6, result: { player: 2 } },
				},
			},
			{
				name: "后遗",
				kind: "custom",
				info: "锁定技，你发动〖人药〗后，你的摸牌阶段少摸一张牌。",
				code: {
					forced: true,
					mod: {
						phaseDraw(player, num) {
							if (player.storage && player.storage.gu_ryy_after) return Math.max(0, num - 1);
						},
					},
				},
			},
		],
		// 「药人」状态：不进武将技能表，只注册进 skill 包，由〖炼材〗挂到目标身上
		extraSkills: [
			{
				name: "人药·药人",
				kind: "custom",
				info: "锁定技，你的摸牌阶段多摸一张牌；你获得牌后，人药蛊可以查看你的所有手牌。",
				code: {
					forced: true,
					mark: true,
					trigger: { player: "gainAfter" },
					async content(event, trigger, player) {
						const owner = game.players.find((p) => p.storage && p.storage.gu_yaoren === player);
						// 只有本地玩家（人药蛊持有者）需要看牌；AI 观看会白白阻塞事件
						if (owner && owner === game.me) await owner.viewHandcards(player);
					},
					mod: {
						phaseDraw(player, num) {
							return num + 1;
						},
					},
				},
			},
		],
	},

	// ===== 批 9：攻杀系 10 只 =====

	// 火道爆发：一把丹火烧穿
	{
		id: "丹火蛊",
		rank: 3,
		family: "丹",
		tier: "rank3",
		desc: "三转蛊虫，丹田里炼着一炉火，出手是火，收手是丹，火气越积越旺",
		art: DAN,
		skills: [
			{
				name: "丹火",
				kind: "template",
				template: "natureSha",
				params: { nature: "fire", limit: 1 },
				info: "出牌阶段限一次，你可以将一张手牌当火属性【杀】使用。",
			},
			{
				name: "炼丹",
				kind: "template",
				template: "drawPhaseUse",
				params: { count: 2 },
				info: "出牌阶段限一次，你可以摸两张牌。",
			},
			{
				name: "火毒",
				kind: "template",
				template: "damageBonus",
				params: { value: 1 },
				info: "锁定技，你使用【杀】造成的伤害+1。",
			},
		],
	},

	// 骨道穿透：无视距离，专治有甲的人
	{
		id: "骨刺蛊",
		rank: 3,
		family: "骨",
		tier: "rank3",
		desc: "三转蛊虫，骨里抽出一根刺，隔着半张桌子也能捅进去，偏生骨薄怕属性",
		art: GU,
		skills: [
			{
				name: "骨刺",
				kind: "template",
				template: "rangePierce",
				params: { range: 1, value: 0 },
				info: "锁定技，你的攻击范围+1。",
			},
			{
				name: "穿刺",
				kind: "template",
				template: "pickOnHit",
				params: {},
				info: "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张牌。",
			},
			{
				name: "骨脆",
				kind: "template",
				template: "armorTrade",
				params: { value: -1, penalty: 0 },
				info: "锁定技，当你受到属性伤害时，此伤害+1。",
			},
		],
	},

	// 毒道：叠毒、给毒、自己还能化毒
	{
		id: "毒蝎蛊",
		rank: 3,
		family: "毒",
		tier: "rank3",
		desc: "三转蛊虫，尾钩上挂着蝎毒，一钩不致命，两钩就要命",
		art: DU,
		skills: [
			{
				name: "蝎钩",
				kind: "template",
				template: "poisonStack",
				params: { need: 2, value: 1 },
				info: "锁定技，你造成伤害后，受伤角色获得1个「毒」；其回合结束时若「毒」达到2个，失去1点体力并清空。",
			},
			{
				name: "尾刺",
				kind: "template",
				template: "poisonGive",
				params: {},
				info: "出牌阶段限一次，你可以弃置一张手牌，令一名其他角色获得1个「毒」。",
			},
			{
				name: "毒抗",
				kind: "template",
				template: "poisonImmune",
				params: {},
				info: "锁定技，你因「毒」失去体力时，防止之。",
			},
		],
	},

	// 雷道机动：跑得快、打得远、怕雷
	{
		id: "雷翼蛊",
		rank: 3,
		family: "影",
		tier: "rank3",
		desc: "三转蛊虫，背上生出一对带电的翅，振一下就到眼前，翅膜却薄得经不起雷",
		art: YING,
		skills: [
			{
				name: "雷翼",
				kind: "template",
				template: "attackRangeMod",
				params: { value: 9 },
				info: "锁定技，你的攻击范围+9。",
			},
			{
				name: "雷鸣",
				kind: "template",
				template: "natureSha",
				params: { nature: "thunder", limit: 2 },
				info: "出牌阶段限两次，你可以将一张手牌当雷属性【杀】使用。",
			},
			{
				// 2.63 补强：原来纯负面（只 +1 受雷伤），三转里唯一一条没有任何收益的技能，
				// 与同侪（电眼、炸雷、雪球）差一截。保留"翅膜薄"的代价，另给受雷伤后摸两张作补偿。
				name: "翼脆",
				kind: "custom",
				info: "锁定技，当你受到雷属性伤害时，此伤害+1；当你受到雷属性伤害后，你摸两张牌。",
				code: {
					trigger: { player: ["damageBegin3", "damageEnd"] },
					forced: true,
					filter(event, player, name) {
						if (name === "damageBegin3") {
							return typeof event.hasNature === "function" && event.hasNature("thunder");
						}
						if (name === "damageEnd") {
							return event.num > 0 && typeof event.hasNature === "function" && event.hasNature("thunder");
						}
						return false;
					},
					content(event, trigger, player) {
						if (event.triggername === "damageBegin3") {
							trigger.num += 1;
							return;
						}
						player.draw(2);
					},
				},
			},
		],
	},

	// 火道近战：贴身烧，手一空就抓不动
	{
		id: "火爪蛊",
		rank: 3,
		family: "丹",
		tier: "rank3",
		desc: "三转蛊虫，五指化成火爪，抓上去连甲带肉一起燎，可爪上没火就钝了",
		art: DAN,
		skills: [
			{
				name: "火爪",
				kind: "template",
				template: "natureSha",
				params: { nature: "fire", limit: 1 },
				info: "出牌阶段限一次，你可以将一张手牌当火属性【杀】使用。",
			},
			{
				name: "灼烧",
				kind: "template",
				template: "pickOnHit",
				params: {},
				info: "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张牌。",
			},
			{
				name: "爪钝",
				kind: "template",
				template: "damageBonus",
				params: { value: 0, emptyValue: -1 },
				info: "锁定技，若你没有手牌，你使用【杀】造成的伤害-1。",
			},
		],
	},

	// 流血：打一下挂一道，自己回合开始也渗
	{
		id: "血月蛊",
		rank: 3,
		family: "毒",
		tier: "rank3",
		desc: "三转蛊虫，月一红就往外渗血，别人的伤口渗，自己的也渗",
		art: DU,
		skills: [
			{
				name: "血月",
				kind: "template",
				template: "damageBonus",
				params: { value: 1 },
				info: "锁定技，你使用【杀】造成的伤害+1。",
			},
			{
				name: "流血",
				kind: "template",
				template: "poisonStack",
				params: { need: 2, value: 1 },
				info: "锁定技，你造成伤害后，受伤角色获得1个「毒」；其回合结束时若「毒」达到2个，失去1点体力并清空。",
			},
			{
				name: "渗血",
				kind: "template",
				template: "hpDrain",
				params: { value: 1 },
				info: "锁定技，回合开始时，若你的体力大于1，你失去1点体力。",
			},
		],
	},

	// 群攻：一撞一片，牌留不住
	{
		id: "横冲蛊",
		rank: 3,
		family: "力",
		tier: "rank3",
		desc: "三转蛊虫，横着撞过去，一条线上的人全被掀翻，撞完自己也散架",
		art: LI,
		skills: [
			{
				name: "横冲",
				kind: "template",
				template: "aoeActive",
				params: { value: 1, range: 1, mark: "gu_chong" },
				info: "出牌阶段限一次，你可以对距离1以内的所有其他角色各造成1点伤害。",
			},
			{
				name: "侧击",
				kind: "template",
				template: "pickOnHit",
				params: {},
				info: "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张牌。",
			},
			{
				name: "横尽",
				kind: "template",
				template: "maxHandcardWhileMark",
				params: { value: -1, key: "gu_chong" },
				info: "锁定技，本回合你发动过〖横冲〗后，你的手牌上限-1，回合结束后恢复。",
			},
		],
	},

	// 雷道爆发：一炸一片，炸完自己也震
	{
		id: "炸雷蛊",
		rank: 3,
		family: "力",
		tier: "rank3",
		desc: "三转蛊虫，贴身炸开一团雷，周围三尺都跟着抖，炸完自己手也麻",
		art: LI,
		skills: [
			{
				name: "炸雷",
				kind: "template",
				template: "natureSha",
				params: { nature: "thunder", limit: 1 },
				info: "出牌阶段限一次，你可以将一张手牌当雷属性【杀】使用。",
			},
			{
				name: "爆裂",
				kind: "template",
				template: "aoeOnHit",
				params: { value: 1, range: 1, nature: "thunder" },
				info: "锁定技，你的【杀】造成伤害后，对距离受伤角色1以内、除受伤角色外的其他角色各造成1点雷属性伤害。",
			},
			{
				name: "余震",
				kind: "template",
				template: "hpCostOnSha",
				params: { value: 1 },
				info: "锁定技，你每使用一张【杀】，失去1点体力。",
			},
		],
	},

	// 虫道吸血：一群蝠扑上去，独食时自己也瘦
	{
		id: "刀翅血蝠蛊",
		rank: 3,
		family: "虫",
		tier: "rank3",
		desc: "三转蛊虫，翅缘薄如刀，一群扑上来各咬一口，血全归自己",
		art: CHONG,
		skills: [
			{
				name: "血蝠",
				kind: "template",
				template: "lifesteal",
				params: {},
				info: "锁定技，每回合你第一次造成伤害后，回复1点体力。",
			},
			{
				name: "蝠群",
				kind: "template",
				template: "aoeActive",
				params: { value: 1, range: 1 },
				info: "出牌阶段限一次，你可以对距离1以内的所有其他角色各造成1点伤害。",
			},
			{
				name: "孤雄",
				kind: "template",
				template: "damageForHp",
				params: { value: 1, hp: 1 },
				info: "锁定技，游戏开始时，你减1点体力上限；你使用【杀】造成的伤害+1。",
			},
		],
	},

	// 突进：隔两个人也能撞，撞中直接翻面
	{
		id: "直撞蛊",
		rank: 3,
		family: "力",
		tier: "rank3",
		desc: "三转蛊虫，不绕弯，一条直线撞过去，撞上了人就被掀得翻过来",
		art: LI,
		skills: [
			{
				name: "直撞",
				kind: "template",
				template: "summonSha",
				params: { range: 2, needUseLimit: true },
				info: "出牌阶段限一次，你可以弃置一张手牌，视为对距离2以内的一名角色使用【杀】；此【杀】计入本回合使用【杀】的次数。",
			},
			{
				name: "冲势",
				kind: "template",
				template: "turnOverOnHit",
				params: {},
				info: "锁定技，你的【杀】造成伤害后，受伤角色翻面。",
			},
			{
				name: "受阻",
				kind: "template",
				template: "rangePierce",
				params: { range: 0, value: -1 },
				info: "锁定技，你的【杀】对装备区有牌的角色造成的伤害-1。",
			},
		],
	},

	// ===== 批 10（10a）：机制系第一批，六只 =====
	// 侦察 / 传讯三只全拼现成模板；控场三只各补一个"禁令"或"翻面"参数。

	// 雷道·侦察：先看一眼再动手，看到的是真牌，打出去的是雷
	{
		id: "电眼蛊",
		rank: 3,
		family: "虫",
		tier: "rank3",
		desc: "三转蛊虫，复眼蓄雷，看一眼便知底细，动起来一路霹雳",
		art: CHONG,
		skills: [
			{
				name: "电眼",
				kind: "template",
				template: "randView",
				params: { label: "电眼" },
				info: "准备阶段，你可以观看一名其他角色的一张随机手牌。",
			},
			{
				name: "电光",
				kind: "template",
				template: "natureSha",
				params: { nature: "thunder", limit: 1 },
				info: "出牌阶段限一次，你可以将一张手牌当雷属性【杀】使用。",
			},
			{
				name: "目眩",
				kind: "template",
				template: "naturePeek",
				params: { nature: "thunder" },
				info: "锁定技，你造成雷属性伤害后，观看受伤角色的一张随机手牌。",
			},
		],
	},

	// 侦察·明察：看牌、看顶、不动手就有收益，典型的慢节奏蛊
	{
		id: "目击蛊",
		rank: 3,
		family: "虫",
		tier: "rank3",
		desc: "三转蛊虫，孤眼独睁，被谁点了名就先把他看个透，反倒是自己动手会坏了耳目",
		art: CHONG,
		skills: [
			{
				name: "目击",
				kind: "template",
				template: "viewHandcard",
				params: {},
				info: "出牌阶段限一次，你可以观看一名其他角色的手牌。",
			},
			{
				name: "洞悉",
				kind: "template",
				template: "trickTargetPeek",
				params: {},
				info: "锁定技，每回合限一次，你成为普通锦囊牌的目标时，观看该牌使用者的一张随机手牌。",
			},
			{
				name: "明察",
				kind: "template",
				template: "idleReward",
				params: { kind: "draw", count: 1 },
				info: "锁定技，回合结束时，若你本回合未造成伤害，你摸一张牌。",
			},
		],
	},

	// 传讯·支援：把牌递出去、把消息送出去，代价是手里存不住东西
	{
		id: "电文纸鹤蛊",
		rank: 3,
		family: "丹",
		tier: "rank3",
		desc: "三转蛊虫，化纸为鹤，一夜千里传书，只是纸薄，攥不住太多东西",
		art: DAN,
		skills: [
			{
                name: "鹤讯",
				kind: "template",
				template: "giveCard",
				params: { count: 1 },
				info: "出牌阶段限一次，你可以令一名其他角色摸一张牌。",
			},
			{
                name: "驿传",
				kind: "template",
				template: "sendDraw",
				params: { label: "驿传" },
				info: "出牌阶段限一次，你可以将一张手牌交给一名其他角色，然后你摸一张牌。",
			},
			{
				name: "纸薄",
				kind: "template",
				template: "maxHandcardMod",
				params: { value: -1 },
				info: "锁定技，你的手牌上限-1。",
			},
		],
	},

	// 智道·控场：资历就是资本，能递人情、能压人一头，但自己不再冲锋
	{
		id: "元老蛊",
		rank: 3,
		family: "甲",
		tier: "rank3",
		desc: "三转蛊虫，壳上刻满年轮，坐得最久的那一只，说一句话比别人的刀还重",
		art: JIA,
		skills: [
			{
				name: "元老",
				kind: "template",
				template: "handOff",
				params: { draw: 1 },
				info: "出牌阶段限一次，你可以交给一名其他角色一张手牌，然后其摸一张牌。",
			},
			{
				// 原名「号令」：与吧友 DIY 曹操的「号令」撞名，选将搜索会把两只一起搜出来，
				// 且同名技能跨扩展互相覆盖。改成「训诫」——长辈当面训话，后辈当场不敢拔刀。
				name: "训诫",
				kind: "template",
				template: "tangleSha",
				params: { extra: "训诫·禁杀", label: "训诫" },
				info: "出牌阶段限一次，你可以令一名角色本回合不能使用【杀】。",
			},
			{
				name: "倚老",
				kind: "custom",
				info: "锁定技，你的手牌上限+2；你使用【杀】造成的伤害-1。",
				code: {
					mod: {
						maxHandcard(player, num) {
							return num + 2;
						},
					},
					trigger: { source: "damageBegin3" },
					forced: true,
					filter(event, player, name) {
						if (name && name !== "damageBegin3") return false;
						return !!event.card && get.name(event.card) === "sha";
					},
					content(event, trigger, player) {
						if (!trigger || event.triggername !== "damageBegin3") return;
						trigger.num -= 1;
					},
				},
			},
		],
		extraSkills: [
			{
                name: "训诫·禁杀",
				kind: "template",
				template: "banShaAura",
				params: {},
				info: "锁定技，本回合你不能使用【杀】。",
			},
		],
	},

	// 音律·干扰：伤人顺手夺牌，再封住锦囊，自己不打就攒余音
	{
		id: "琴蛊",
		rank: 3,
		family: "影",
		tier: "rank3",
		desc: "三转蛊虫，翼如琴弦，一振乱人心神，二振夺人手中物",
		art: YING,
		skills: [
			{
				name: "琴音",
				kind: "custom",
				info: "出牌阶段限一次，你可以弃置一名其他角色的一张牌。",
				code: {
					enable: "phaseUse",
					usable: 1,
					filter: function filter(event, player) {
							return game.hasPlayer(function (current) {
								return current !== player && current.countCards("he") > 0;
							});
						},
					content: async function content(event, trigger, player) {
							const result = await player
								.chooseTarget("琴音：弃置一名其他角色的一张牌", function (card, self, target) {
									return target !== self && target.countCards("he") > 0;
								})
								.forResult();
							if (!result.bool || !result.targets || !result.targets.length) return;
							await player.discardPlayerCard(result.targets[0], "he", true);
						},
					ai: {
						order: 4,
						result: {
							target: -1,
						},
					},
				},
			},
			{
				name: "乱心",
				kind: "template",
				template: "tangleTrick",
				params: { extra: "乱心·禁锦", label: "乱心" },
				info: "出牌阶段限一次，你可以令一名角色本回合不能使用锦囊牌。",
			},
			{
                name: "绕梁",
				kind: "template",
				template: "idleReward",
				params: { kind: "draw", count: 1 },
				info: "锁定技，回合结束时，若你本回合未造成伤害，你摸一张牌。",
			},
		],
		extraSkills: [
			{
                name: "乱心·禁锦",
				kind: "template",
				template: "banTrickAura",
				params: {},
				info: "锁定技，本回合你不能使用锦囊牌。",
			},
		],
	},

	// 冰道·控制：翻面 + 冰杀 + 封出牌阶段，三重锁，全靠打中才成立
	{
		id: "蓝鸟冰棺蛊",
		rank: 3,
		family: "水",
		tier: "rank3",
		desc: "三转蛊虫，蓝羽一振成棺，冻住的不是血，是那口想出招的气",
		art: SHUI,
		skills: [
			{
				name: "冰棺",
				kind: "template",
				template: "turnOverDraw",
				params: { count: 0, label: "冰棺" },
				info: "出牌阶段限一次，你可以令一名角色翻面。",
			},
			{
				name: "蓝鸟",
				kind: "template",
				template: "natureSha",
				params: { nature: "ice", limit: 1 },
				info: "出牌阶段限一次，你可以将一张手牌当冰属性【杀】使用。",
			},
			{
				name: "棺封",
				kind: "template",
				template: "freezeOnHit",
				params: { nature: "ice" },
				info: "锁定技，你的冰属性伤害造成后，受伤角色跳过其下一个出牌阶段。",
			},
		],
	},

	// ===== 批 10b =====
	// 消耗·一次性爆发：回血、避刀、撑手牌，三样都是一次性的胆气
	{
		id: "胆识蛊",
		rank: 3,
		family: "甲",
		tier: "rank3",
		desc: "三转蛊虫，一身的胆气都撑在壳里，壮起来惊天动地，泄下去只剩空壳",
		art: JIA,
		skills: [
			{
				name: "壮魂",
				kind: "template",
				template: "selfHealDraw",
				params: { value: 1, draw: 1, needDamaged: true },
				info: "出牌阶段限一次，若你已受伤，你可以回复1点体力并摸一张牌。",
			},
			{
				name: "胆魄",
				kind: "template",
				template: "noShaTarget",
				params: { extra: "胆魄·护", label: "胆魄" },
				info: "出牌阶段限一次，你可以令本回合【杀】不能以你为目标。",
			},
			{
				name: "一瞬",
				kind: "template",
				template: "limitedHandcardBoost",
				params: { extra: "一瞬·胀", value: 3 },
				info: "限定技，出牌阶段，你可以令本回合你的手牌上限+3。",
			},
		],
		extraSkills: [
			{
				name: "胆魄·护",
				kind: "template",
				template: "banShaTargetAura",
				params: {},
				info: "锁定技，本回合【杀】不能以你为目标。",
			},
			{
				name: "一瞬·胀",
				kind: "template",
				template: "boostAura",
				params: { value: 3 },
				info: "锁定技，本回合你的手牌上限+3。",
			},
		],
	},

	// 干扰·反制：锦囊打不进来，锦囊也放不出去，放完还得赔牌
	{
		id: "言而无信蛊",
		rank: 3,
		family: "毒",
		tier: "rank3",
		desc: "三转蛊虫，话一出口就烂在肚里，答应的事从不算数，到最后连自己都不信自己",
		art: DU,
		skills: [
			{
				name: "无信",
				kind: "template",
				template: "trickNegateJudge",
				params: { color: "black" },
				info: "当你成为其他角色锦囊牌的目标时，你可以判定，若结果为黑色，此牌对你无效。",
			},
			{
				name: "食言",
				kind: "template",
				template: "tangleTrick",
				params: { extra: "食言·禁锦", label: "食言", mark: "gu_syan" },
				info: "出牌阶段限一次，你可以令一名角色本回合不能使用锦囊牌。",
			},
			{
				name: "信尽",
				kind: "template",
				template: "markPhaseCost",
				params: { key: "gu_syan", count: 1 },
				info: "锁定技，回合结束时，若你本回合发动过〖食言〗，你弃置一张手牌。",
			},
		],
		extraSkills: [
			{
				name: "食言·禁锦",
				kind: "template",
				template: "banTrickAura",
				params: {},
				info: "锁定技，本回合你不能使用锦囊牌。",
			},
		],
	},

	// 替身·挡灾：攒一个「傀」替死，傀没了就是一把枯草
	{
		id: "草傀蛊",
		rank: 3,
		family: "草",
		tier: "rank3",
		desc: "三转蛊虫，草叶扎成的小人，替你挨一刀，刀过之后只剩一把干草",
		art: CAO,
		skills: [
			{
				name: "草傀",
				kind: "template",
				template: "puppetToken",
				params: { limit: 1, key: "gu_kui" },
				info: "锁定技，回合开始时，你获得1枚「傀」，至多1枚。",
			},
			{
				name: "替死",
				kind: "template",
				template: "puppetBlock",
				params: { key: "gu_kui", value: 2 },
				info: "当你受到伤害时，你可以移去1枚「傀」，令此伤害-2。",
			},
			{
				name: "枯草",
				kind: "template",
				template: "puppetFrail",
				params: { key: "gu_kui", value: 1 },
				info: "锁定技，你没有「傀」时，受到的伤害+1。",
			},
		],
	},

	// 恐吓·干扰：一叫伤人夺物，二叫封刀，第三声自己先哑
	{
		id: "鬼叫蛊",
		rank: 3,
		family: "影",
		tier: "rank3",
		desc: "三转蛊虫，一叫惊魂，二叫夺魄，第三声还没出口，自己先哑了",
		art: YING,
		skills: [
			{
				name: "鬼叫",
				kind: "template",
				template: "stingDiscard",
				params: {},
				info: "锁定技，你造成伤害后，弃置受伤角色一张牌。",
			},
			{
				name: "惊魂",
				kind: "template",
				template: "tangleSha",
				params: { extra: "惊魂·禁杀", label: "惊魂", mark: "gu_hui" },
				info: "出牌阶段限一次，你可以令一名角色本回合不能使用【杀】。",
			},
			{
				name: "回声",
				kind: "template",
				template: "markPhaseCost",
				params: { key: "gu_hui", count: 1 },
				info: "锁定技，回合结束时，若你本回合发动过〖惊魂〗，你弃置一张手牌。",
			},
		],
		extraSkills: [
			{
				name: "惊魂·禁杀",
				kind: "template",
				template: "banShaAura",
				params: {},
				info: "锁定技，本回合你不能使用【杀】。",
			},
		],
	},

	// 赌命：把命押在一刀上，赢了活，输了被自己拖死
	{
		id: "人兽葬生蛊",
		rank: 3,
		family: "力",
		tier: "rank3",
		desc: "三转蛊虫，人兽合一再葬送肉身，一刀换一条命，早晚要被自己反噬",
		art: LI,
		skills: [
			{
				name: "人兽",
				kind: "template",
				template: "drawPhaseUse",
				params: { count: 3, cost: 2 },
				info: "出牌阶段限一次，你可以弃两张手牌，然后摸三张牌。",
			},
			{
				name: "葬生",
				kind: "template",
				template: "sacrificeMaxHp",
				params: { extra: "葬生·力", value: 1 },
				info: "限定技，出牌阶段，你可以减1点体力上限，本回合你使用【杀】的伤害+3。",
			},
			{
				name: "反噬",
				kind: "template",
				template: "backlash",
				params: { key: "gu_zangsheng", value: 1 },
				info: "锁定技，你发动〖葬生〗的回合结束时，你失去1点体力，然后此技能不再生效。",
			},
		],
		extraSkills: [
			{
				name: "葬生·力",
				kind: "template",
				template: "zangShaBonus",
				params: { value: 3 },
				info: "锁定技，本回合你的【杀】伤害+3。",
			},
		],
	},
	// ===== 禁忌 / 续命 =====

	{
		id: "石窍蛊",
		rank: 3,
		family: "丹",
		tier: "rank3",
		// 原著第 144 节：「石窍蛊形如骰子，正正方方，通体灰白，坚硬无比。这蛊是消耗蛊，用一次就消失，
		// 它的作用是将蛊师的窍壁转变成坚硬的石壁。此举是将空窍的底蕴和潜力完全榨干，令蛊师能在瞬间达到
		// 巅峰修为……代价是终生将没有晋升的可能性，同时丧失自我回复真元的能力，今后只能利用元石进行补充。
		// 石窍蛊是给一些走投无路的蛊师们使用……必须在短时间之内提升修为，才能活命。」
		// 第 187 节：「灰烟把空窍四壁加厚成石，强到能承受春秋蝉的压力」，修为当场从三转初阶跃到三转巅峰。
		// 另「血颅蛊高达四转，石窍蛊却只有三转」定为本层。
		// 2.68 重做：三转 3 血 3 技能，把「未来」换成「现在」，代价写死且不可逆。
		desc: "形如骰子、通体灰白的消耗蛊，用一次就消失。把窍壁转成石壁，榨干空窍底蕴换瞬间巅峰，代价是断了晋升之路、再不能自生真元",
		art: DAN,
		skills: [
			{
				name: "绝境",
				kind: "custom",
				// 纯门槛技能：真正的判定写在「石窍」的 filter 里（hp === 1），
				// 这条只负责把门槛写成玩家看得见的规则。
				info: "锁定技，你只能在自己体力值为1时发动〖石窍〗。",
				code: { forced: true },
			},
			{
				name: "石窍",
				kind: "custom",
				info: "限定技，出牌阶段，若你的体力值为1，你可以加2点体力上限并回复2点体力，然后你获得「石窍」状态：此后你受到的非属性伤害-1，摸牌阶段少摸一张牌。",
				code: {
					enable: "phaseUse",
					usable: 1,
					limited: true,
					skillAnimation: true,
					animationColor: "orange",
					filter(event, player) {
						return player.hp === 1 && !player.awakenedSkills.includes("石窍");
					},
					async content(event, trigger, player) {
						player.awakenSkill("石窍");
						player.gainMaxHp(2);
						player.recover(2);
						player.storage.gu_shiqiao = true;
						game.log(player, "发动了", "#g石窍");
					},
					ai: { order: 6, result: { player: 2 } },
				},
			},
			{
				name: "石壁",
				kind: "custom",
				info: "锁定技，你有「石窍」状态时，你受到的非属性伤害-1，且你的摸牌阶段少摸一张牌。",
				code: {
					forced: true,
					trigger: { player: ["damageBegin3", "phaseDrawBegin2"] },
					filter(event, player, name) {
						if (!player.storage.gu_shiqiao) return false;
						if (name === "damageBegin3") {
							return !(typeof event.hasNature === "function" && event.hasNature());
						}
						return true;
					},
					async content(event, trigger, player) {
						if (trigger.num > 0) {
							trigger.num--;
						}
					},
				},
			},
		],
	},
];
