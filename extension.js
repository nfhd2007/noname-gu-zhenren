import { lib, game, ui, get, ai, _status } from "noname";

export const type = "extension";

export default function () {
	return {
		name: "蛊真人",
		editable: true,
		connect: false,
		arenaReady() {},
		content() {},
		prepare() {
			// 把本扩展的武将包登记进“已启用武将包”，否则新环境下选将池里看不到这些蛊
			if (!Array.isArray(lib.config.characters)) lib.config.characters = [];
			if (!lib.config.characters.includes("蛊真人")) {
				lib.config.characters.push("蛊真人");
				game.saveConfig("characters", lib.config.characters);
			}
		},
		precontent() {},
		help: {},
		config: {},
		package: {
			character: {
				character: {
					// ===== 一转 · 1 血 1 技能 =====
					"月光蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["月刃"],
						img: "extension/蛊真人/月光蛊.jpg",
						trashBin: ["des:外形为掌心大小的幽蓝色弯月，边缘萦绕清冷光晕。催动后发射一道锋利月刃，可轻易切割皮肉与普通木料，是古月一族的镇族基础蛊"],
					},
					"水箭蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["水箭速射"],
						img: "extension/蛊真人/水箭蛊.jpg",
						trashBin: ["des:外形为半透明的水滴状虫蛊，体内似有水线流转。可凝聚水箭连射，消耗极低，适合骚扰与补刀"],
					},
					"石皮蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["石肤"],
						img: "extension/蛊真人/石皮蛊.jpg",
						trashBin: ["des:形如灰褐色的圆润鹅卵石，背甲由层层石片叠压而成。催动后体表浮现石质护甲，刀剑难伤"],
					},
					"木衣蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["木愈"],
						img: "extension/蛊真人/木衣蛊.jpg",
						trashBin: ["des:外形是碧绿的薄叶包裹成的小虫，叶脉里藏着生命灵纹。既是轻型木甲，也能缓缓自愈伤口"],
					},
					"酒虫": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["醇养"],
						img: "extension/蛊真人/酒虫.jpg",
						trashBin: ["des:莹白半透明的蚕蛹状蛊虫，腹内琥珀色的真元缓缓流动。能精炼真元、提升修行效率，是合炼高阶酒虫的基础"],
					},
					"小光蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["照明"],
						img: "extension/蛊真人/小光蛊.jpg",
						trashBin: ["des:米粒大小的暖白色光团，内藏一对极小的透明薄翅。催动后散出柔和光亮，是最常见的照明蛊"],
					},
					"祛毒蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["净毒"],
						img: "extension/蛊真人/祛毒蛊.jpg",
						trashBin: ["des:土黄色的小型虫蛊，背甲上残留的暗紫毒纹正被一点点净化。可解草木之毒、虫蛇之毒与属性侵蚀"],
					},
					"猫眼蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["夜视"],
						img: "extension/蛊真人/猫眼蛊.jpg",
						trashBin: ["des:暗黄小虫，头部生着一对幽绿猫眼。黑暗中视物如白昼，能看穿潜藏的杀机"],
					},
					"轻身蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["轻身"],
						img: "extension/蛊真人/轻身蛊.jpg",
						trashBin: ["des:半透明的薄翼小飞虫，四翅流转淡青风纹。催动后身轻如羽，行动迅捷难测"],
					},
					// ===== 二转 · 2 血 2 技能 =====
					"月痕蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["月痕", "蚀月"],
						img: "extension/蛊真人/月痕蛊.jpg",
						trashBin: ["des:由月光蛊合炼升阶而成的二转攻击蛊，蜕去弯月外壳后体表布满银色月纹裂痕，月刃的射程从十米翻倍，是古月一族的常见二转蛊"],
					},
					"月旋蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["旋刃", "回旋"],
						img: "extension/蛊真人/月旋蛊.jpg",
						trashBin: ["des:月光蛊的另一条合炼路线，虫体盘旋成漩涡状，月刃可沿弧线飞行，攻击轨迹难以预判"],
					},
					"地藏花蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["藏蛊", "眠养"],
						img: "extension/蛊真人/地藏花蛊.jpg",
						trashBin: ["des:存储类蛊虫，虫身蜷缩在暗色花瓣里，可将其他蛊虫或物资封存在花液中沉眠，降低喂养消耗"],
					},
				},
				translate: {
					"月光蛊": "月光蛊",
					"水箭蛊": "水箭蛊",
					"石皮蛊": "石皮蛊",
					"木衣蛊": "木衣蛊",
					"酒虫": "酒虫",
					"小光蛊": "小光蛊",
					"祛毒蛊": "祛毒蛊",
					"猫眼蛊": "猫眼蛊",
					"轻身蛊": "轻身蛊",
					"月痕蛊": "月痕蛊",
					"月旋蛊": "月旋蛊",
					"地藏花蛊": "地藏花蛊",
					"蛊真人": "蛊真人",
				},
			},
			card: {
				card: {},
				translate: {},
				list: [],
			},
			skill: {
				skill: {
					// ---------- 一转 ----------
					"月刃": {
						mod: {
							attackRange(player, range) {
								return range + 9;
							},
						},
						trigger: {
							source: "damageSource",
						},
						filter(event, player) {
							return event.card && get.name(event.card) == "sha" && event.num > 0 && event.player.countCards("he") > 0;
						},
						async content(event, trigger, player) {
							await player.discardPlayerCard(trigger.player, "he", true);
						},
					},
					"水箭速射": {
						mod: {
							attackRange(player, range) {
								return range + 9;
							},
						},
						enable: "phaseUse",
						usable: 2,
						filter(event, player) {
							return player.countCards("h") > 0;
						},
						filterCard: true,
						selectCard: 1,
						position: "h",
						viewAs: {
							name: "sha",
						},
						prompt: "将一张手牌当作【杀】使用",
						check(card) {
							return 6 - get.value(card);
						},
						ai: {
							order: 4,
							result: {
								target(player, target) {
									return get.effect(target, { name: "sha" }, player, player);
								},
							},
						},
					},
					"石肤": {
						trigger: {
							player: "damageBegin3",
						},
						forced: true,
						filter(event) {
							return event.card && get.name(event.card) == "sha" && !event.hasNature();
						},
						async content(event, trigger) {
							if (trigger.num > 0) {
								trigger.num--;
							}
						},
					},
					"木愈": {
						trigger: {
							player: "damageEnd",
						},
						forced: true,
						filter(event) {
							return event.num > 0;
						},
						async content(event, trigger, player) {
							const result = await player.judge((card) => (get.color(card) == "red" ? 1 : -1)).forResult();
							if (result.judge > 0) {
								await player.recover();
							}
						},
					},
					"醇养": {
						mod: {
							maxHandcard(player, num) {
								return num + 2;
							},
						},
						trigger: {
							player: "phaseEnd",
						},
						forced: true,
						filter(event, player) {
							return player.countCards("h") < player.getHandcardLimit();
						},
						async content(event, trigger, player) {
							await player.draw();
						},
					},
					"照明": {
						enable: "phaseUse",
						usable: 1,
						filter(event, player) {
							return game.hasPlayer((current) => current != player && current.countCards("h") > 0);
						},
						filterTarget(card, player, target) {
							return target && target != player && target.countCards("h") > 0;
						},
						async content(event, trigger, player) {
							await player.viewHandcards(event.target);
						},
						ai: {
							order: 2,
							result: {
								target: 1,
							},
						},
					},
					"净毒": {
						trigger: {
							player: "damageBegin3",
						},
						forced: true,
						filter(event) {
							return event.hasNature();
						},
						async content(event, trigger) {
							if (trigger.num > 0) {
								trigger.num--;
							}
						},
					},
					"夜视": {
						trigger: {
							player: "phaseZhunbeiBegin",
						},
						forced: true,
						async content(event, trigger, player) {
							await player.chooseToGuanxing(2).set("prompt", "夜视：观看牌堆顶的两张牌，可调整其顺序").forResult();
						},
					},
					"轻身": {
						mod: {
							globalFrom(from, to, distance) {
								return distance - 1;
							},
							globalTo(from, to, distance) {
								return distance + 1;
							},
						},
					},
					// ---------- 二转 ----------
					"月痕": {
						mod: {
							attackRange(player, range) {
								return range + 9;
							},
						},
						trigger: {
							player: "useCard",
						},
						forced: true,
						filter(event, player) {
							return get.name(event.card) == "sha";
						},
						async content(event, trigger, player) {
							trigger.baseDamage = (trigger.baseDamage || 1) + 1;
						},
					},
					"蚀月": {
						enable: "phaseUse",
						usable: 1,
						filter(event, player) {
							return player.countCards("h", { color: "black" }) > 0;
						},
						filterCard(card) {
							return get.color(card) == "black";
						},
						selectCard: 1,
						position: "h",
						viewAs: {
							name: "sha",
						},
						prompt: "弃一张黑色牌，视为使用【杀】",
						check(card) {
							return 5 - get.value(card);
						},
						ai: {
							order: 4,
							result: {
								target(player, target) {
									return get.effect(target, { name: "sha" }, player, player);
								},
							},
						},
					},
					"旋刃": {
						trigger: {
							player: "useCard2",
						},
						filter(event, player) {
							if (get.name(event.card) != "sha") {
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
						async content(event, trigger, player) {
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
								player(card, player, target) {
									if (player == target && get.name(card) == "sha") {
										return [1, 3];
									}
								},
							},
						},
					},
					"回旋": {
						trigger: {
							player: "shaMiss",
						},
						forced: true,
						filter(event, player) {
							return !event.card || get.name(event.card) == "sha";
						},
						async content(event, trigger, player) {
							await player.draw();
						},
					},
					"藏蛊": {
						enable: "phaseUse",
						usable: 1,
						filter(event, player) {
							return player.countCards("h") > 0;
						},
						filterCard: true,
						selectCard: 1,
						position: "h",
						prompt: "藏蛊：将一张手牌置于武将牌上，称为「藏」",
						async content(event, trigger, player) {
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
					"眠养": {
						trigger: {
							player: "damageBegin3",
						},
						filter(event, player) {
							return player.countMark("cang") > 0;
						},
						async content(event, trigger, player) {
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
				translate: {
					"月刃": "月刃",
					"月刃_info": "锁定技，你使用【杀】无距离限制；你的【杀】造成伤害后，你弃置受伤害角色一张牌。",
					"水箭速射": "水箭速射",
					"水箭速射_info": "出牌阶段限两次，你可以将一张手牌当作【杀】使用（无距离限制）。",
					"石肤": "石肤",
					"石肤_info": "锁定技，你受到普通【杀】造成的伤害时，此伤害-1（最低为0）。",
					"木愈": "木愈",
					"木愈_info": "锁定技，你受到伤害后，进行一次判定，若结果为红色，你回复1点体力。",
					"醇养": "醇养",
					"醇养_info": "锁定技，你的手牌上限+2；回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
					"照明": "照明",
					"照明_info": "出牌阶段限一次，你可以观看一名其他角色的所有手牌。",
					"净毒": "净毒",
					"净毒_info": "锁定技，你受到属性伤害时，此伤害-1（最低为0）。",
					"夜视": "夜视",
					"夜视_info": "准备阶段，你可以观看牌堆顶的两张牌并调整其顺序。",
					"轻身": "轻身",
					"轻身_info": "锁定技，其他角色计算与你的距离+1，你计算与其他角色的距离-1。",
					"月痕": "月痕",
					"月痕_info": "锁定技，你使用【杀】无距离限制且伤害+1。",
					"蚀月": "蚀月",
					"蚀月_info": "出牌阶段限一次，你可以弃置一张黑色牌，视为使用一张【杀】。",
					"旋刃": "旋刃",
					"旋刃_info": "锁定技，你使用【杀】指定目标后，可额外指定一名与原目标距离为1的角色为目标。",
					"回旋": "回旋",
					"回旋_info": "锁定技，你使用的【杀】被【闪】抵消后，你摸一张牌。",
					"藏蛊": "藏蛊",
					"藏蛊_info": "出牌阶段限一次，你可以将一张手牌置于武将牌上，称为「藏」。",
					"眠养": "眠养",
					"眠养_info": "锁定技，你的「藏」不计入手牌上限；当你受到伤害时，你可以弃一张「藏」，令此伤害-1。",
				},
			},
			intro: "人是万物之灵，蛊是天地真精",
			author: "xian",
			diskURL: "",
			forumURL: "",
			version: "2.0",
		},
		files: {
			character: [
				"月光蛊.jpg",
				"水箭蛊.jpg",
				"石皮蛊.jpg",
				"木衣蛊.jpg",
				"酒虫.jpg",
				"小光蛊.jpg",
				"祛毒蛊.jpg",
				"猫眼蛊.jpg",
				"轻身蛊.jpg",
				"月痕蛊.jpg",
				"月旋蛊.jpg",
				"地藏花蛊.jpg",
			],
			card: [],
			skill: [],
			audio: [],
		},
	};
}
