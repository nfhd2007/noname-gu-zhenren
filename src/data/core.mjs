// 核心层：手写技能。由 src/migrate.mjs 从 v2.0 单文件抽取，之后手工维护。
// 每条：{ id, rank, family, tier, desc, art, skills:[{name, kind:"custom", info, code}] }
// 约定：code 里的函数必须自包含，不得引用本文件里的其它变量。

export const entries = [
	{
		id: "月光蛊",
		rank: 1,
		family: "月",
		tier: "core",
		desc: "外形为掌心大小的幽蓝色弯月，边缘萦绕清冷光晕。催动后发射一道锋利月刃，可轻易切割皮肉与普通木料，是古月一族的镇族基础蛊",
		art: {
			kind: "own",
			file: "月光蛊.jpg",
		},
		skills: [
			{
				name: "月刃",
				kind: "custom",
				info: "锁定技，你使用【杀】无距离限制；你的【杀】造成伤害后，若目标与你距离大于1，你摸一张牌。",
				code: {
					mod: {
						attackRange: function attackRange(player, range) {
								return range + 9;
							},
					},
					trigger: {
						source: "damageSource",
					},
					filter: function filter(event, player) {
							return event.card && get.name(event.card) == "sha" && event.num > 0 && player.distanceTo(event.player) > 1;
						},
					content: async function content(event, trigger, player) {
							await player.draw();
						},
				},
			},
		],
	},
	{
		id: "水箭蛊",
		rank: 1,
		family: "月",
		tier: "core",
		desc: "外形为半透明的水滴状虫蛊，体内似有水线流转。可凝聚水箭连射，消耗极低，适合骚扰与补刀",
		art: {
			kind: "own",
			file: "水箭蛊.jpg",
		},
		skills: [
			{
				name: "水箭速射",
				kind: "custom",
				info: "出牌阶段限两次，你可以将一张手牌当作【杀】使用（无距离限制）。",
				code: {
					mod: {
						attackRange: function attackRange(player, range) {
								return range + 9;
							},
					},
					enable: "phaseUse",
					usable: 2,
					filter: function filter(event, player) {
							return player.countCards("h") > 0;
						},
					filterCard: true,
					selectCard: 1,
					position: "h",
					viewAs: {
						name: "sha",
					},
					prompt: "将一张手牌当作【杀】使用",
					check: function check(card) {
							return 6 - get.value(card);
						},
					ai: {
						order: 4,
						result: {
							target: function target(player, target) {
									return get.effect(target, { name: "sha" }, player, player);
								},
						},
					},
				},
			},
		],
	},
	{
		id: "石皮蛊",
		rank: 1,
		family: "月",
		tier: "core",
		desc: "形如灰褐色的圆润鹅卵石，背甲由层层石片叠压而成。催动后体表浮现石质护甲，刀剑难伤",
		art: {
			kind: "own",
			file: "石皮蛊.jpg",
		},
		skills: [
			{
				name: "石肤",
				kind: "custom",
				info: "锁定技，你受到普通【杀】造成的伤害时，此伤害-1（最低为0）。",
				code: {
					trigger: {
						player: "damageBegin3",
					},
					forced: true,
					filter: function filter(event) {
							return !!(event.card && get.name(event.card) == "sha" && typeof event.hasNature === "function" && !event.hasNature());
						},
					content: async function content(event, trigger) {
							if (trigger.num > 0) {
								trigger.num--;
							}
						},
				},
			},
		],
	},
	{
		id: "木衣蛊",
		rank: 1,
		family: "月",
		tier: "core",
		desc: "外形是碧绿的薄叶包裹成的小虫，叶脉里藏着生命灵纹。既是轻型木甲，也能缓缓自愈伤口",
		art: {
			kind: "own",
			file: "木衣蛊.jpg",
		},
		skills: [
			{
				name: "木愈",
				kind: "custom",
				info: "锁定技，你受到伤害后，进行一次判定，若结果为红色，你回复1点体力。",
				code: {
					trigger: {
						player: "damageEnd",
					},
					forced: true,
					filter: function filter(event) {
							return event.num > 0;
						},
					content: async function content(event, trigger, player) {
							const result = await player.judge((card) => (get.color(card) == "red" ? 1 : -1)).forResult();
							if (result.judge > 0) {
								await player.recover();
							}
						},
				},
			},
		],
	},
	{
		id: "酒虫",
		rank: 1,
		family: "月",
		tier: "core",
		desc: "莹白半透明的蚕蛹状蛊虫，腹内琥珀色的真元缓缓流动。能精炼真元、提升修行效率，是合炼高阶酒虫的基础",
		art: {
			kind: "own",
			file: "酒虫.jpg",
		},
		skills: [
			{
				name: "醇养",
				kind: "custom",
				info: "锁定技，你的手牌上限+2；回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
				code: {
					mod: {
						maxHandcard: function maxHandcard(player, num) {
								return num + 2;
							},
					},
					trigger: {
						player: "phaseEnd",
					},
					forced: true,
					filter: function filter(event, player) {
							return player.countCards("h") < player.getHandcardLimit();
						},
					content: async function content(event, trigger, player) {
							await player.draw();
						},
				},
			},
		],
	},
	{
		id: "小光蛊",
		rank: 1,
		family: "月",
		tier: "core",
		desc: "米粒大小的暖白色光团，内藏一对极小的透明薄翅。原著里它专给月刃添光，一点白光落在别人的刀锋上，杀伤便翻倍",
		art: {
			kind: "own",
			file: "小光蛊.jpg",
		},
		skills: [
			{
				name: "添光",
				kind: "custom",
				info: "其他角色使用【杀】时，你可以弃置一张手牌，令此【杀】伤害+1（每回合限一次）。",
				code: {
					trigger: {
						global: "useCard",
					},
					usable: 1,
					filter: function filter(event, player) {
							return !!event.card && get.name(event.card) == "sha" && event.player != player && player.countCards("h") > 0;
						},
					check: function check(event, player) {
							return event.player.isFriendOf(player) ? 1 : -1;
						},
					content: async function content(event, trigger, player) {
							await player.chooseToDiscard("h", "添光：弃置一张手牌，令此【杀】伤害+1", 1, true).forResult();
							trigger.baseDamage = (trigger.baseDamage || 1) + 1;
						},
				},
			},
		],
	},
	{
		id: "祛毒蛊",
		rank: 1,
		family: "月",
		tier: "core",
		desc: "土黄色的小型虫蛊，背甲上残留的暗紫毒纹正被一点点净化。可解草木之毒、虫蛇之毒与属性侵蚀",
		art: {
			kind: "own",
			file: "祛毒蛊.jpg",
		},
		skills: [
			{
				name: "净毒",
				kind: "custom",
				info: "锁定技，你受到属性伤害时，此伤害-1（最低为0）。",
				code: {
					trigger: {
						player: "damageBegin3",
					},
					forced: true,
					filter: function filter(event) {
							return typeof event.hasNature === "function" && event.hasNature();
						},
					content: async function content(event, trigger) {
							if (trigger.num > 0) {
								trigger.num--;
							}
						},
				},
			},
		],
	},
	{
		id: "猫眼蛊",
		rank: 1,
		family: "月",
		tier: "core",
		desc: "暗黄小虫，头部生着一对幽绿猫眼。黑暗中视物如白昼，能看穿潜藏的杀机",
		art: {
			kind: "own",
			file: "猫眼蛊.jpg",
		},
		skills: [
			{
				name: "夜视",
				kind: "custom",
				info: "每回合限一次，当你成为【杀】的目标后，你可以观看使用者的一张手牌（夜色里看清是谁在动手）。",
				code: {
					trigger: {
						player: ["useCardToTargeted", "phaseBegin"],
					},
					frequent: true,
					filter: function filter(event, player, name) {
							if (name === "phaseBegin") return true;
							if (name && name !== "useCardToTargeted") return false;
							if (player.getStorage("gu_yeshi", 0) >= 1) return false;
							if (!event.card || get.name(event.card) !== "sha") return false;
							return event.player !== player && event.player && event.player.countCards("h") > 0;
						},
					content: async function content(event, trigger, player) {
							if (event.triggername === "phaseBegin") {
								player.setStorage("gu_yeshi", 0);
								return;
							}
							const from = trigger.player;
							const cards = from.getCards("h");
							if (!cards.length) return;
							player.setStorage("gu_yeshi", 1);
							const card = cards[Math.floor(Math.random() * cards.length)];
							await player.viewCards("夜视：" + get.translation(from) + " 的一张手牌", [card]);
						},
				},
			},
		],
	},
	{
		id: "轻身蛊",
		rank: 1,
		family: "月",
		tier: "core",
		desc: "半透明的薄翼小飞虫，四翅流转淡青风纹。催动后身轻如羽，行动迅捷难测",
		art: {
			kind: "own",
			file: "轻身蛊.jpg",
		},
		skills: [
			{
				name: "轻身",
				kind: "custom",
				info: "锁定技，其他角色计算与你的距离+1，你计算与其他角色的距离-1。",
				code: {
					mod: {
						globalFrom: function globalFrom(from, to, distance) {
								return distance - 1;
							},
						globalTo: function globalTo(from, to, distance) {
								return distance + 1;
							},
					},
				},
			},
		],
	},
	{
		id: "月痕蛊",
		rank: 2,
		family: "月",
		tier: "core",
		desc: "由月光蛊合炼升阶而成的二转攻击蛊，蜕去弯月外壳后体表布满银色月纹裂痕，月刃的射程从十米翻倍，是古月一族的常见二转蛊",
		art: {
			kind: "own",
			file: "月痕蛊.jpg",
		},
		skills: [
			{
				name: "月痕",
				kind: "custom",
				info: "锁定技，你使用【杀】无距离限制；你对距离 2 或更远的角色使用【杀】，此【杀】伤害+1（贴身反而没有优势）。",
				code: {
					mod: {
						attackRange: function attackRange(player, range) {
								return range + 9;
							},
					},
					trigger: {
						player: "useCard",
					},
					forced: true,
					filter: function filter(event, player) {
							return event.name === "useCard" && !!event.card && get.name(event.card) == "sha";
						},
					content: async function content(event, trigger, player) {
							// 阶段名在 event.triggername；trigger 才是 useCard 事件
							if (!trigger || event.triggername !== "useCard") return;
							// 只有"远远地扎"才吃到 +1：贴身时距离 <2，不加伤，这就是它的破绽
							const far = (trigger.targets || []).some(function (t) {
								return t && t !== player && player.distanceTo(t) >= 2;
							});
							if (far) trigger.baseDamage = (trigger.baseDamage || 1) + 1;
						},
				},
			},
			{
				name: "蚀月",
				kind: "custom",
				info: "出牌阶段限一次，你可以弃置一张黑色牌，视为使用一张【杀】。",
				code: {
					enable: "phaseUse",
					usable: 1,
					filter: function filter(event, player) {
							return player.countCards("h", { color: "black" }) > 0;
						},
					filterCard: function filterCard(card) {
							return get.color(card) == "black";
						},
					selectCard: 1,
					position: "h",
					viewAs: {
						name: "sha",
					},
					prompt: "弃一张黑色牌，视为使用【杀】",
					check: function check(card) {
							return 5 - get.value(card);
						},
					ai: {
						order: 4,
						result: {
							target: function target(player, target) {
									return get.effect(target, { name: "sha" }, player, player);
								},
						},
					},
				},
			},
		],
	},
	{
		id: "月旋蛊",
		rank: 2,
		family: "月",
		tier: "core",
		desc: "月光蛊的另一条合炼路线，虫体盘旋成漩涡状，月刃可沿弧线飞行，攻击轨迹难以预判",
		art: {
			kind: "own",
			file: "月旋蛊.jpg",
		},
		skills: [
			{
				name: "旋刃",
				kind: "custom",
				info: "锁定技，你使用【杀】指定目标后，可额外指定一名与原目标距离为1的角色为目标。",
				code: {
					trigger: {
						player: "useCard2",
					},
					filter: function filter(event, player) {
							if (event.name !== "useCard2") {
								return false;
							}
							if (!event.card || get.name(event.card) != "sha") {
								return false;
							}
							if (!event.targets || event.targets.length != 1) {
								return false;
							}
							const target = event.targets[0];
							return game.hasPlayer((current) => {
								return (
									current != player &&
									current != target &&
									get.distance(target, current) <= 1 &&
									lib.filter.targetEnabled2(event.card, player, current) &&
									lib.filter.targetInRange(event.card, player, current)
								);
							});
						},
					content: async function content(event, trigger, player) {
							// 预编译时 trigger 为空；真正触发时 event.triggername 是 useCard2
							if (!trigger || event.triggername !== "useCard2") return;
							if (!trigger.targets || !trigger.targets.addArray) return;
							const result = await player
								.chooseTarget("旋刃：是否额外指定一名与原目标距离为1的角色为目标？", (card, player2, current) => {
									const trigger2 = get.event().getTrigger();
									if (trigger2.targets.includes(current)) {
										return false;
									}
									if (!trigger2.targets.length) {
										return false;
									}
									if (get.distance(trigger2.targets[0], current) > 1) {
										return false;
									}
									return lib.filter.targetEnabled2(trigger2.card, player2, current) && lib.filter.targetInRange(trigger2.card, player2, current);
								})
								.set("ai", (current) => {
									const player2 = get.player();
									const trigger2 = get.event().getTrigger();
									return get.effect(current, trigger2.card, player2, player2);
								})
								.forResult();
							if (result.bool && result.targets && result.targets.length) {
								trigger.targets.addArray(result.targets);
							}
						},
					ai: {
						effect: {
							player: function player(card, player, target) {
									if (player == target && get.name(card) == "sha") {
										return [1, 3];
									}
								},
						},
					},
				},
			},
			{
				name: "回旋",
				kind: "custom",
				info: "锁定技，你使用的【杀】被【闪】抵消后，你摸一张牌。",
				code: {
					trigger: {
						player: "shaMiss",
					},
					forced: true,
					filter: function filter(event, player) {
							return !event.card || get.name(event.card) == "sha";
						},
					content: async function content(event, trigger, player) {
							await player.draw();
						},
				},
			},
		],
	},
	{
		id: "地藏花蛊",
		rank: 2,
		family: "月",
		tier: "core",
		desc: "存储类蛊虫，虫身蜷缩在暗色花瓣里，可将其他蛊虫或物资封存在花液中沉眠，降低喂养消耗",
		art: {
			kind: "own",
			file: "地藏花蛊.jpg",
		},
		skills: [
			{
				name: "藏蛊",
				kind: "custom",
				info: "出牌阶段限一次，你可以将一张手牌置于武将牌上，称为「藏」。",
				code: {
					enable: "phaseUse",
					usable: 1,
					filter: function filter(event, player) {
							return player.countCards("h") > 0;
						},
					filterCard: true,
					selectCard: 1,
					position: "h",
					prompt: "藏蛊：将一张手牌置于武将牌上，称为「藏」",
					content: async function content(event, trigger, player) {
							await player.discard(event.cards);
							player.addMark("cang", 1, true);
						},
					ai: {
						order: 2,
						result: {
							player: 1,
						},
					},
				},
			},
			{
				name: "眠养",
				kind: "custom",
				info: "锁定技，你的「藏」不计入手牌上限；当你受到伤害时，你可以弃一张「藏」，令此伤害-1。",
				code: {
					trigger: {
						player: "damageBegin3",
					},
					filter: function filter(event, player) {
							return player.countMark("cang") > 0;
						},
					content: async function content(event, trigger, player) {
							if (player.countMark("cang") > 0) {
								player.removeMark("cang", 1, true);
								if (trigger.num > 0) {
									trigger.num--;
								}
							}
						},
					ai: {
						neg: true,
					},
				},
			},
		],
	},
];

export const meta = {
	name: "蛊真人",
	intro: "人是万物之灵，蛊是天地真精",
	author: "xian",
	version: "2.0",
	diskURL: "",
	forumURL: "",
};
