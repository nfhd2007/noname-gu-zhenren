import { lib, game, ui, get, ai, _status } from "noname";

// 本文件由 src/build.mjs 生成，请勿手改；要改技能请改 src/data/*.mjs
export const type = "extension";

// 控制条分隔线：同一时机有多个技能时，框架会把它们塞进同一个按钮条
// （#control > .control > div > div，父 block + 子 inline-block，两个 2 字技能各 66px 正好铺满 132px），
// 内层子按钮之间没有任何视觉分隔，两个 2 字技能名并排就像"丹火炼丹"一个词，玩家分不清是两个可点项。
// 这里补一条 2px 竖线，选择器 div + div 只命中"第二个及以后"的子按钮，单按钮的条完全不受影响。
// 只改 box-shadow（inset），不占布局，不压缩按钮宽度，长技能名也不会被挤出去。
if (typeof document !== "undefined" && !document.getElementById("gu-zhenren-style")) {
	const style = document.createElement("style");
	style.id = "gu-zhenren-style";
	style.textContent = "#control > .control > div + div { box-shadow: inset 2px 0 0 rgba(255, 255, 255, 0.55); }";
	document.head.appendChild(style);
}

export default function () {
	const pack = {
		name: "蛊真人",
		editable: true,
		connect: false,
		arenaReady: function arenaReady() {},
		content: function content() {},
		prepare: function prepare() {
		// 把本扩展的武将包登记进“已启用武将包”，否则新环境下选将池里看不到这些蛊
		if (!Array.isArray(lib.config.characters)) lib.config.characters = [];
		if (!lib.config.characters.includes("蛊真人")) {
			lib.config.characters.push("蛊真人");
			game.saveConfig("characters", lib.config.characters);
		}
	},
		precontent: function precontent() {
		// 选将界面按体力（= 转数）筛选。原生只有势力 / 武将包两个维度，没有体力。
		// 挂两处：dialog.getCurrentCapt 叠加条件（原生每次重绘都会经过它，势力页签不会覆盖体力）；
		// 自己的档位按钮则用独立 CSS 类隐藏，绝不碰 nodisplay / style.display——
		// 那两个是原生重绘和分页共用的，手动改会把整页按钮藏空。
		try {
			const raw = ui.create.characterDialog;
			if (!raw || raw.__guWrapped) return;
			const wrapped = function () {
				const dialog = raw.apply(this, arguments);
				try {
					if (!dialog || !dialog.buttons || !dialog.buttons.length) return dialog;

					// 选将搜索：原生 updateFind 把命中项标 nodisplay 后只调 updatePagination()，
					// 而 setTotalPageCount 内部只把页码重置成 1 并重绘页码按钮，不重排卡片数据区，
					// 于是停在第 N 页时搜出来的东西既不显示、也不会自动跳回第 1 页。
					// 这里在原生监听之后再接管一次：自己算命中集、自己按每页数量铺第 1 页，并把命中集同步给分页器。
					try {
						const searcher = dialog.querySelector(".searcher");
						const sInput = searcher && searcher.querySelector("input");
						if (searcher && sInput && !sInput.__guFind) {
							sInput.__guFind = true;
							const sBtn = searcher.querySelector(".tdnodes") || searcher.querySelector(".pointerdiv");
							const guFind = function () {
								const value = (sInput.value || "").trim();
								let reg = null;
								if (value) {
									try {
										reg = new RegExp(value);
									} catch (e) {
										reg = null;
									}
								}
								// 搜索是全局的：先撤销体力筛选，否则 3 血档下搜 2 血蛊会一条不出，
								// 而且体力筛选挂在 content 的 click 委托上，80ms 后会用全量把搜索结果盖掉。
								if (dialog.__guHp) {
									dialog.__guHp = 0;
									const hpBar = dialog.__guHpBar;
									if (hpBar) {
										for (let i = 0; i < hpBar.children.length; i++) hpBar.children[i].classList.remove("thundertext");
									}
								}
								const hits = [];
								for (let i = 0; i < dialog.buttons.length; i++) {
									const btn = dialog.buttons[i];
									const info = lib.character[btn.link];
									if (!info || !info.skills) continue;
									let hit = !value;
									if (!hit) hit = reg.test(get.translation(btn.link) || "") || reg.test(get.translation(btn.link + "_ab") || "");
									if (!hit && value in lib.skill) hit = info.skills.indexOf(value) >= 0;
									if (!hit) {
										for (let j = 0; j < info.skills.length && !hit; j++) {
											if (reg.test(lib.translate[info.skills[j]] || "")) hit = true;
										}
									}
									if (hit) hits.push(btn);
								}
								const rawMax = (dialog.paginationMaxCount && dialog.paginationMaxCount.get("character")) || 10;
								const pmc = dialog.__guPageMax || rawMax;
								for (let i = 0; i < dialog.buttons.length; i++) {
									if (lib.character[dialog.buttons[i].link]) dialog.buttons[i].classList.add("nodisplay");
								}
								hits.slice(0, pmc).forEach(function (btn) {
									btn.classList.remove("nodisplay");
								});
								dialog.__guHits = hits;
								try {
									if (dialog.paginationMap) {
										dialog.paginationMap.forEach(function (pg) {
											if (!pg || !pg.state || !Array.isArray(pg.state.data)) return;
											const relate = pg.state.data.some(function (item) {
												return dialog.buttons.indexOf(item) >= 0;
											});
											if (!relate) return;
											pg.state.data = hits;
											pg.setTotalPageCount(Math.max(1, Math.ceil(hits.length / pmc)));
											pg.gotoPage(1);
										});
									}
								} catch (e) {}
							};
							if (sBtn) sBtn.addEventListener(lib.config.touchscreen ? "touchend" : "click", guFind);
							sInput.addEventListener("keydown", function (e) {
								if (e.key === "Enter") guFind();
							});
						}
					} catch (e) {
						console.error("[蛊真人] 选将搜索挂载失败", e);
					}

					const hasGu = dialog.buttons.some(function (btn) {
						const info = lib.character[btn.link];
						return info && typeof info.img === "string" && info.img.indexOf("extension/蛊真人/") === 0;
					});
					if (!hasGu) return dialog;

					dialog.__guHp = 0;
					const gcc = dialog.getCurrentCapt;
					dialog.getCurrentCapt = function (link, capt, noalph) {
						const res = gcc.call(this, link, capt, noalph);
						if (res == null || !dialog.__guHp) return res;
						const info = lib.character[link];
						if (!info) return null;
						return info.hp === dialog.__guHp ? res : null;
					};

					// 可见性判定照搬原生重绘的三层：字母页签 currentcapt、收藏/最近 currentcapt2、势力 currentgroup
					// （注意 btn.capt 是拼音首字母，势力在 btn.group 上，两者别搞混），最后叠加体力。
					dialog.__guVisible = function (btn) {
						if (dialog.currentcapt && btn.capt != dialog.getCurrentCapt(btn.link, btn.capt)) return false;
						if (dialog.currentcapt2 && btn.capt != dialog.getCurrentCapt(btn.link, btn.capt, true)) return false;
						if (dialog.currentgroup) {
							if (dialog.currentgroup == "double") {
								if (!btn._changeGroup) return false;
							} else if (dialog.currentgroup == "ye") {
								if (btn.group != "ye") return false;
							} else if (btn._changeGroup || btn.group != dialog.currentgroup) return false;
						}
						if (dialog.__guHp) {
							const info = lib.character[btn.link];
							if (!info || info.hp !== dialog.__guHp) return false;
						}
						// 搜索与体力筛选叠加：命中集之外的直接藏掉
						if (dialog.__guHits && dialog.__guHits.indexOf(btn) < 0) return false;
						return true;
					};

					// 分页本身也是用 nodisplay 切页的（onPageChange 里逐页加 nodisplay），
					// 所以筛完必须把可见集合和页大小一起交给分页器，否则只能看到第一页里命中的那几个。
					const refresh = function () {
						const vis = [];
						for (let i = 0; i < dialog.buttons.length; i++) {
							if (dialog.__guVisible(dialog.buttons[i])) vis.push(dialog.buttons[i]);
						}
						if (dialog.__guPageMax == null) {
							dialog.__guPageMax = (dialog.paginationMaxCount && dialog.paginationMaxCount.get("character")) || 0;
						}
						// 筛选中：命中项铺成一页全给看；取消筛选：回到原来的每页数量
						const limit = dialog.__guHp ? Math.max(vis.length, 1) : dialog.__guPageMax || Math.max(vis.length, 1);
						for (let i = 0; i < dialog.buttons.length; i++) {
							dialog.buttons[i].classList.add("nodisplay");
						}
						vis.forEach(function (btn, i) {
							btn.classList.toggle("nodisplay", i >= limit);
						});
						try {
							if (dialog.paginationMaxCount) dialog.paginationMaxCount.set("character", limit);
							const box = dialog.content.querySelector(".buttons");
							const p = dialog.paginationMap && box && dialog.paginationMap.get(box);
							if (p) {
								p.state.data = vis;
								p.setTotalPageCount(Math.max(1, Math.ceil(vis.length / limit)));
							}
						} catch (e) {}
					};

					const hps = [];
					for (let i = 0; i < dialog.buttons.length; i++) {
						const info = lib.character[dialog.buttons[i].link];
						if (info && typeof info.hp === "number" && hps.indexOf(info.hp) < 0) hps.push(info.hp);
					}
					hps.sort(function (a, b) {
						return a - b;
					});
					const bar = ui.create.div(".gu-hp-filter");

					dialog.__guHpBar = bar;
					bar.style.cssText = "margin-top:6px;text-align:center;";
					bar.setAttribute("title", "按体力（转数）筛选");
					hps.forEach(function (hp) {
						const span = ui.create.div(".tdnode.pointerdiv.shadowed.reduce_radius.reduce_margin", String(hp), bar);
						span.style.margin = "3px";
						span.hp = hp;
						span.setAttribute("title", hp + " 血（" + hp + " 转）");
						span.addEventListener(lib.config.touchscreen ? "touchend" : "click", function () {
							dialog.__guHp = dialog.__guHp === hp ? 0 : hp;
							for (let i = 0; i < bar.children.length; i++) {
								const s = bar.children[i];
								s.classList.toggle("thundertext", !!dialog.__guHp && s.hp === dialog.__guHp);
							}
							// 与搜索互斥：点体力档等于重新筛，关键词一并清掉，否则两者取交集只剩空
							dialog.__guHits = null;
							const sBox = dialog.querySelector(".searcher input");
							if (sBox) sBox.value = "";
							refresh();
						});
					});
					const caps = dialog.content.querySelector(".caption.pointerspan");
					if (caps && caps.parentNode) caps.parentNode.insertBefore(bar, caps.nextSibling);
					else dialog.content.appendChild(bar);
					// 切势力 / 切字母页签走的是原生重绘，体力条件不在它的判定里（它只看 capt 和 group），
					// 所以点完让它再跑一遍自己的重算，否则按钮高亮着但列表是全势力。
					dialog.content.addEventListener(lib.config.touchscreen ? "touchend" : "click", function () {
						if (!dialog.__guHp) return;
						setTimeout(refresh, 80);
					});
				} catch (e) {
					console.error("[蛊真人] 体力筛选挂载失败", e);
				}
				return dialog;
			};
			wrapped.__guWrapped = true;
			ui.create.characterDialog = wrapped;
		} catch (e) {
			console.error("[蛊真人] 选将界面挂载失败", e);
		}
	},
		help: {},
		config: {},
		package: {
			character: {
				character: {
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
						skills: ["添光"],
						img: "extension/蛊真人/小光蛊.jpg",
						trashBin: ["des:米粒大小的暖白色光团，内藏一对极小的透明薄翅。原著里它专给月刃添光，一点白光落在别人的刀锋上，杀伤便翻倍"],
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
					"铜皮蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["铜皮"],
						img: "extension/蛊真人/铜皮蛊.jpg",
						trashBin: ["des:皮肤泛起一层铜色，能承受更多打击。古月一族最常见的防御蛊之一"],
					},
					"铁皮蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["铁皮"],
						img: "extension/蛊真人/铁皮蛊.jpg",
						trashBin: ["des:与铜皮蛊同源，皮肉硬如生铁，连属性伤害也能削去一分"],
					},
					"青丝蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["青丝"],
						img: "extension/蛊真人/青丝蛊.jpg",
						trashBin: ["des:催动时全身缠满青色丝线，一次性消耗三成青铜真元，专为挡打击而生"],
					},
					"兽皮蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["兽皮"],
						img: "extension/蛊真人/兽皮蛊.jpg",
						trashBin: ["des:最普通的护身蛊，市价比石皮蛊还低，胜在晋升路线极多"],
					},
					"玉皮蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["玉肤"],
						img: "extension/蛊真人/玉皮蛊.jpg",
						trashBin: ["des:比铜皮蛊更省真元、防御也更厚一分，方正与方源各持有一枚"],
					},
					"蜥屋蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["蜥屋", "屋脊"],
						img: "extension/蛊真人/蜥屋蛊.jpg",
						trashBin: ["des:二转屋蛊，催动后周身浮现蜥蜴皮般的厚重屋壁，大蜥屋蛊即由其晋升而成"],
					},
					"铁骨蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["铁骨", "淬骨", "铁壁"],
						img: "extension/蛊真人/铁骨蛊.jpg",
						trashBin: ["des:三转骨蛊，与飞骨盾、玉骨蛊同级，催动后全身骨骼转成铁骨，硬抗刀兵"],
					},
					"蛮力天牛蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["蛮力"],
						img: "extension/蛊真人/蛮力天牛蛊.jpg",
						trashBin: ["des:消耗类蛊虫，赋予蛊师一牛之力，能维持五个呼吸"],
					},
					"熊力蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["熊力"],
						img: "extension/蛊真人/熊力蛊.jpg",
						trashBin: ["des:熊家的标志蛊虫，如同古月一族的月光蛊。以蜂蜜为食"],
					},
					"棕熊本力蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["熊本力", "熊皮"],
						img: "extension/蛊真人/棕熊本力蛊.jpg",
						trashBin: ["des:二转本力蛊，号称一熊之力，比蛮力天牛蛊更猛，也更吃真元"],
					},
					"花豕蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["猪力"],
						img: "extension/蛊真人/花豕蛊.jpg",
						trashBin: ["des:号称一猪之力，消耗与蛮力天牛蛊相当，却能维持十个呼吸"],
					},
					"黑豕蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["豕力"],
						img: "extension/蛊真人/黑豕蛊.jpg",
						trashBin: ["des:消耗类蛊虫，增加给蛊师的力量，方源饮黑豕酒时常见此蛊"],
					},
					"白豕蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["白豕"],
						img: "extension/蛊真人/白豕蛊.jpg",
						trashBin: ["des:同为消耗类力量蛊，与黑豕蛊是一对，常被拿来合炼白玉蛊"],
					},
					"鳄力蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["鳄力", "咬合"],
						img: "extension/蛊真人/鳄力蛊.jpg",
						trashBin: ["des:二转本力蛊，与背甲蛊同为二转，永久性增加一鳄之力，用得越久力气越沉"],
					},
					"骨枪蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["骨枪"],
						img: "extension/蛊真人/骨枪蛊.jpg",
						trashBin: ["des:催动后凝结一支森白骨枪，射程远胜寻常蛊虫"],
					},
					"骨竹蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["骨竹"],
						img: "extension/蛊真人/骨竹蛊.jpg",
						trashBin: ["des:形如一截骨头制成的竹竿，与二转鬼火蛊搭配可修复战骨车轮"],
					},
					"寡妇蛛": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["蛛毒"],
						img: "extension/蛊真人/寡妇蛛.jpg",
						trashBin: ["des:炼成二转第一毒「爱生离」的三种主蛊之一，毒性阴狠"],
					},
					"红针蝎": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["蝎毒"],
						img: "extension/蛊真人/红针蝎.jpg",
						trashBin: ["des:尾针赤红，同样是「爱生离」的主蛊之一"],
					},
					"驭犬蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["犬噬"],
						img: "extension/蛊真人/驭犬蛊.jpg",
						trashBin: ["des:奴兽类蛊虫，形似玉石酷似狗头，可驭使犬类野兽，也是犬王传承的钥匙"],
					},
					"生息草": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["生息"],
						img: "extension/蛊真人/生息草.jpg",
						trashBin: ["des:治疗类蛊虫，也是炼成二转第一毒「爱生离」的必需蛊虫"],
					},
					"生机叶": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["生机"],
						img: "extension/蛊真人/生机叶.jpg",
						trashBin: ["des:用一次就消逝；疗伤后一个时辰内，再多的生机叶也没有效果"],
					},
					"草人蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["草人"],
						img: "extension/蛊真人/草人蛊.jpg",
						trashBin: ["des:又称草傀蛊，本身带草木系的轻微自愈能力"],
					},
					"净水蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["净水"],
						img: "extension/蛊真人/净水蛊.jpg",
						trashBin: ["des:能洗练蛊师的窍壁，把空窍元海里的异种气息化去"],
					},
					"酒囊花蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["花蜜"],
						img: "extension/蛊真人/酒囊花蛊.jpg",
						trashBin: ["des:草类天然蛊虫，灌注真元即可生长，花心会分泌花蜜酒"],
					},
					"饭袋草蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["饭袋"],
						img: "extension/蛊真人/饭袋草蛊.jpg",
						trashBin: ["des:草袋中会长出香喷喷的米饭，养活一支商队不成问题"],
					},
					"粉豕蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["催肥"],
						img: "extension/蛊真人/粉豕蛊.jpg",
						trashBin: ["des:书里被拿来增肥的趣味蛊虫，吃了睡睡了吃"],
					},
					"黄骆天牛蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["耐久"],
						img: "extension/蛊真人/黄骆天牛蛊.jpg",
						trashBin: ["des:赐予蛊师耐力，体力消耗速度大大降低，可维持一刻钟"],
					},
					"皓珠蛊": {
						sex: "none",
						group: "qun",
						hp: 4,
						maxHp: 4,
						hujia: 0,
						skills: ["封蛊", "珠藏", "聚珠", "珠光"],
						img: "extension/蛊真人/皓珠蛊.jpg",
						trashBin: ["des:四转存储蛊，用来封印蛊虫使其陷入沉眠、易于保存，珠光一照便能收蛊入珠"],
					},
					"狼吞蛊": {
						sex: "none",
						group: "qun",
						hp: 4,
						maxHp: 4,
						hujia: 0,
						skills: ["鱼肚", "藏粮", "饱食", "反刍"],
						img: "extension/蛊真人/狼吞蛊.jpg",
						trashBin: ["des:狼头鱼肚，四转存储蛊，肚里能塞下一座小山，代价是撑得吃不下别的"],
					},
					"地听肉耳草": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["地听", "听风"],
						img: "extension/蛊真人/地听肉耳草.jpg",
						trashBin: ["des:二转草蛊，需切掉一只耳朵、把肉耳草黏在伤口上长成新耳，侦察距离堪比三转蛊虫"],
					},
					"书虫": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["记诵"],
						img: "extension/蛊真人/书虫.jpg",
						trashBin: ["des:将要记的东西喂给书虫吃，从此只要书虫不失，蛊师就能永远清晰地记得"],
					},
					"龙丸蛐蛐蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["蛐蛐"],
						img: "extension/蛊真人/龙丸蛐蛐蛊.jpg",
						trashBin: ["des:消耗类蛊虫，催动后身法轻捷，极难被抓住"],
					},
					"闪光蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["闪光"],
						img: "extension/蛊真人/闪光蛊.jpg",
						trashBin: ["des:消耗类蛊虫，催动时爆出一片刺目白光"],
					},
					"溪流蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["溪流"],
						img: "extension/蛊真人/溪流蛊.jpg",
						trashBin: ["des:白家的标志蛊虫，如同古月一族的月光蛊。催动时身周流水不息"],
					},
					"隐石蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["隐石"],
						img: "extension/蛊真人/隐石蛊.jpg",
						trashBin: ["des:能力是隐身，但只能隐去身体、隐不去衣服，实战价值有限"],
					},
					"青铜舍利蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["舍利"],
						img: "extension/蛊真人/青铜舍利蛊.jpg",
						trashBin: ["des:消耗类蛊虫，能直接提升一转蛊师一个小境界。用掉就没有了"],
					},
					"十年寿蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["寿元"],
						img: "extension/蛊真人/十年寿蛊.jpg",
						trashBin: ["des:消耗类蛊虫，用了可增加十到九十年寿命，是蛊师续命的根本"],
					},
					"跳僵蛊": {
						sex: "none",
						group: "qun",
						hp: 4,
						maxHp: 4,
						hujia: 0,
						skills: ["跳僵", "尸行", "僵壳", "尸毒"],
						img: "extension/蛊真人/跳僵蛊.jpg",
						trashBin: ["des:僵尸类蛊虫的第四阶——二转游僵、三转毛僵、四转跳僵、五转飞僵，跳僵已能一跳丈余、尸身不腐"],
					},
					"火衣蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["火衣"],
						img: "extension/蛊真人/火衣蛊.jpg",
						trashBin: ["des:外形像一件薄如蝉翼的红纱衣，贴上皮肤即成，火中取栗也不至于立毙（原文仅提及名称，效果为自拟）"],
					},
					"灵涎蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["灵涎"],
						img: "extension/蛊真人/灵涎蛊.jpg",
						trashBin: ["des:外形像一只石头蛤蟆，灰不溜秋、石头一样的质地，看着完全不像活物；能给蛊师疗伤，且暗中运用，一点外在的表现都没有"],
					},
					"黑鬃蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["黑鬃", "鬃撞"],
						img: "extension/蛊真人/黑鬃蛊.jpg",
						trashBin: ["des:黑豕蛊的进阶，催动后一身黑鬃倒竖，力大无穷"],
					},
					"月芒蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["芒刺", "月华"],
						img: "extension/蛊真人/月芒蛊.jpg",
						trashBin: ["des:月光蛊的二转进阶，芒刺如针，远远便能洞穿护甲"],
					},
					"螺旋骨枪蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["旋枪", "穿骨"],
						img: "extension/蛊真人/螺旋骨枪蛊.jpg",
						trashBin: ["des:骨枪蛊的进阶，枪尖旋转成螺旋，专破甲胄"],
					},
					"螺旋水箭蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["旋水", "贯流"],
						img: "extension/蛊真人/螺旋水箭蛊.jpg",
						trashBin: ["des:水箭蛊的进阶，水线拧成螺旋，射出时自行旋转、去势不绝"],
					},
					"白玉蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["玉身", "玉力"],
						img: "extension/蛊真人/白玉蛊.jpg",
						trashBin: ["des:由白豕蛊与玉皮蛊合炼而成，攻守兼备，是二转防御蛊里的名品"],
					},
					"月霓裳": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["霓裳", "月衣"],
						img: "extension/蛊真人/月霓裳.jpg",
						trashBin: ["des:化月光为衣，轻盈却坚韧，是月光蛊一脉少见的纯防御路线"],
					},
					"水罩蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["水幕", "回流"],
						img: "extension/蛊真人/水罩蛊.jpg",
						trashBin: ["des:催动后周身裹一层水幕，任何伤害都被水卸去一分，代价是必须维持圆球状，行动滞重"],
					},
					"隐鳞蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["藏鳞", "鳞甲"],
						img: "extension/蛊真人/隐鳞蛊.jpg",
						trashBin: ["des:把鳞片藏进皮肉里，身形一隐，远距离的杀招便落不到身上"],
					},
					"爱生离": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["情毒", "施毒"],
						img: "extension/蛊真人/爱生离.jpg",
						trashBin: ["des:二转第一毒。中此毒者，愈是爱惜身边之人，毒性发作愈烈，故称爱生离"],
					},
					"清热蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["清热", "解毒"],
						img: "extension/蛊真人/清热蛊.jpg",
						trashBin: ["des:治疗类蛊虫，专去火毒之症，与爱生离一脉相克"],
					},
					"蛇信蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["吐信", "蛇行"],
						img: "extension/蛊真人/蛇信蛊.jpg",
						trashBin: ["des:吐信探气，方圆数里的活物气息都逃不过它的舌头"],
					},
					"强取蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["豪夺", "贪欲"],
						img: "extension/蛊真人/强取蛊.jpg",
						trashBin: ["des:抢夺类蛊虫，专夺他人手中之物，夺来的东西还会残留原主的真元"],
					},
					"纸鹤蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["纸鹤", "传书"],
						img: "extension/蛊真人/纸鹤蛊.jpg",
						trashBin: ["des:后勤类蛊虫，专门用来传信，也是进入信王传承的钥匙"],
					},
					"九叶生机草": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["生叶", "叶疗"],
						img: "extension/蛊真人/九叶生机草.jpg",
						trashBin: ["des:生机叶的成株，九片叶子各自能蓄一份生机，救人于危难"],
					},
					"四味酒虫": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["醇酿", "温酒"],
						img: "extension/蛊真人/四味酒虫.jpg",
						trashBin: ["des:酒虫的进阶，能同时酿四种酒，七香酒虫的前身"],
					},
					"大肚蛙": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["蛙腹", "蛙鸣"],
						img: "extension/蛊真人/大肚蛙.jpg",
						trashBin: ["des:肚子里另有宽敞空间，能存下大量杂物，缺点是每次吐东西都要叫一声"],
					},
					"石窍蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["石窍", "窍壁"],
						img: "extension/蛊真人/石窍蛊.jpg",
						trashBin: ["des:用一次就消失，把蛊师窍壁转成石壁，榨干空窍底蕴换取瞬间巅峰"],
					},
					"赤铁舍利蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["赤铁", "铁壳"],
						img: "extension/蛊真人/赤铁舍利蛊.jpg",
						trashBin: ["des:青铜舍利蛊的进阶，能直接推高一转蛊师两个小境界，用掉就没有了"],
					},
					"百年寿蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["增寿", "养生"],
						img: "extension/蛊真人/百年寿蛊.jpg",
						trashBin: ["des:十年寿蛊的进阶，一枚可增寿百年，蛊师寿元将尽的最后一根稻草"],
					},
					"游僵蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["游僵", "吸血"],
						img: "extension/蛊真人/游僵蛊.jpg",
						trashBin: ["des:僵尸类蛊虫中最经典的一种，化身僵尸后只要定时吸血，就能苟且长存"],
					},
					"影殇蛊": {
						sex: "none",
						group: "qun",
						hp: 2,
						maxHp: 2,
						hujia: 0,
						skills: ["影殇", "影遁"],
						img: "extension/蛊真人/影殇蛊.jpg",
						trashBin: ["des:持蛊者受多少伤，攻击者也要承受其中十分之一"],
					},
					"雪球蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["雪球", "冰封", "凝霜"],
						img: "extension/蛊真人/雪球蛊.jpg",
						trashBin: ["des:三转蛊虫，凝真元成雪球，砸中即封，方源在青茅山雪战中的主力"],
					},
					"木魅蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["化魅", "魅息", "缠绕"],
						img: "extension/蛊真人/木魅蛊.jpg",
						trashBin: ["des:三转蛊虫，木道化魅，缠人而不伤人，越拖越难杀"],
					},
					"光牢蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["光牢", "折射", "聚光"],
						img: "extension/蛊真人/光牢蛊.jpg",
						trashBin: ["des:三转蛊虫，聚光成牢，锁住的不只是身体，连退路一并封死"],
					},
					"留影存声蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["留影", "存声", "余音"],
						img: "extension/蛊真人/留影存声蛊.jpg",
						trashBin: ["des:靠吸食光芒和声音为生，一击的影、一句话的声音都能收进蛊里，日后仍能放出"],
					},
					"天蓬蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["天蓬", "水甲", "蓬身"],
						img: "extension/蛊真人/天蓬蛊.jpg",
						trashBin: ["des:三转蛊虫，白玉蛊与水行防御蛊合炼而成，一蓬水幕罩身，攻守都不吃亏，只是身子越炼越沉"],
					},
					"七香酒虫": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["七香", "凝元", "酒香"],
						img: "extension/蛊真人/七香酒虫.jpg",
						trashBin: ["des:四味酒虫再进一步，一虫七香，饮一口真元就涨一截，蛊师随身带着当补药"],
					},
					"力气蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["力气", "气散", "借力"],
						img: "extension/蛊真人/力气蛊.jpg",
						trashBin: ["des:三转蛊虫，风气蛊逆炼而成，催动时双臂鼓胀如铁，一拳下去骨头都要震裂"],
					},
					"三星洞": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["洞天", "三层", "屋窄"],
						img: "extension/蛊真人/三星洞.jpg",
						trashBin: ["des:三转屋蛊，洞开三层，越往里越深，外人一步踏进来就再难找到出口"],
					},
					"大蜥屋蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["蜥甲", "藏身", "屋重"],
						img: "extension/蛊真人/大蜥屋蛊.jpg",
						trashBin: ["des:三转屋蛊，剥大蜥之皮为屋，厚得刀砍不进，代价是挪一步都要歇半天"],
					},
					"剑影蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["剑影", "影击", "剑罡"],
						img: "extension/蛊真人/剑影蛊.jpg",
						trashBin: ["des:三转蛊虫，飞剑一出只剩一道影，剑光落地时人已经倒了，是三转攻击蛊里的顶尖"],
					},
					"飞剑传书蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["飞书", "飞剑", "破空"],
						img: "extension/蛊真人/飞剑传书蛊.jpg",
						trashBin: ["des:三转蛊虫，把书信炼进飞剑里，破空而去，千里之外也能递到手上"],
					},
					"鹰翼蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["鹰翼", "俯冲", "乘风"],
						img: "extension/蛊真人/鹰翼蛊.jpg",
						trashBin: ["des:三转蛊虫，肋下生出一对鹰翼，起落之间已掠过半座山头，追不上也打不着"],
					},
					"骨肉团圆蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["血肉", "团圆", "骨肉"],
						img: "extension/蛊真人/骨肉团圆蛊.jpg",
						trashBin: ["des:三转蛊虫，断骨能续、烂肉能生，只要还有一口气，就能把人从鬼门关拉回来"],
					},
					"金罡蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["金罡", "罡气", "锋锐"],
						img: "extension/蛊真人/金罡蛊.jpg",
						trashBin: ["des:三转蛊虫，金罡罩体，寻常刀剑近了身就被弹开，唯雷电能穿得进去"],
					},
					"钢筋蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["钢筋", "硬骨", "僵直"],
						img: "extension/蛊真人/钢筋蛊.jpg",
						trashBin: ["des:三转蛊虫，周身骨骼炼得跟钢筋一样，砸不烂也砍不断，就是走路一步一顿"],
					},
					"玉骨蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["玉骨", "玉碎", "温养"],
						img: "extension/蛊真人/玉骨蛊.jpg",
						trashBin: ["des:三转蛊虫，一身骨骼温润如白玉，刀斧加身只留一道白痕。原著里是一次性蛊，碎一次就得重新养"],
					},
					"飞骨盾": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["飞盾", "骨壁", "悬盾"],
						img: "extension/蛊真人/飞骨盾.jpg",
						trashBin: ["des:三转蛊虫，骨片脱体飞旋，能替主人挡下一击，也能横在同伴身前"],
					},
					"冰肌蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["寒霜", "冰肌", "玉容"],
						img: "extension/蛊真人/冰肌蛊.jpg",
						trashBin: ["des:三转蛊虫，肌肤覆着一层薄冰，碰一下就被寒气顺着骨头往里钻"],
					},
					"冰晶蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["冰晶", "凝棱", "霜刃"],
						img: "extension/蛊真人/冰晶蛊.jpg",
						trashBin: ["des:三转蛊虫，吐出的寒气凝成棱晶，既可贴身当甲，也能掷出去钉人"],
					},
					"气囊蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["储气", "气爆", "浮空"],
						img: "extension/蛊真人/气囊蛊.jpg",
						trashBin: ["des:三转蛊虫，体内养着一囊浊气，憋得越久喷得越狠，胀起来还能托着人浮空"],
					},
					"千年寿蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["续寿", "龟息", "长眠"],
						img: "extension/蛊真人/千年寿蛊.jpg",
						trashBin: ["des:三转蛊虫，百年寿蛊的进阶，一枚能续千年，代价是手脚一年比一年沉"],
					},
					"白银舍利蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["银舍", "银辉", "净障"],
						img: "extension/蛊真人/白银舍利蛊.jpg",
						trashBin: ["des:三转蛊虫，舍利子外裹一层白银，光一照邪祟自散。原著里是一次性蛊，一枚五万元石，烧掉只为拔高空窍底蕴"],
					},
					"兜率花": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["花藏", "花甲", "花开"],
						img: "extension/蛊真人/兜率花.jpg",
						trashBin: ["des:三转蛊虫，原文作「兜率花」，与兜笼草齐名，花瓣一开一合能藏下一堆物件，合拢时又硬得像块铁"],
					},
					"花苞蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["含苞", "绽放", "花期"],
						img: "extension/蛊真人/花苞蛊.jpg",
						trashBin: ["des:三转蛊虫，平时缩成一枚干苞，攒够了养分才开，一开就是满树"],
					},
					"人药蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["人药", "药引", "采药"],
						img: "extension/蛊真人/人药蛊.jpg",
						trashBin: ["des:三转蛊虫，把活人当药材炼，别人伤得越重，自己养得越足"],
					},
					"丹火蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["丹火", "炼丹", "火毒"],
						img: "extension/蛊真人/丹火蛊.jpg",
						trashBin: ["des:三转蛊虫，丹田里炼着一炉火，出手是火，收手是丹，火气越积越旺"],
					},
					"骨刺蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["骨刺", "穿刺", "骨脆"],
						img: "extension/蛊真人/骨刺蛊.jpg",
						trashBin: ["des:三转蛊虫，骨里抽出一根刺，隔着半张桌子也能捅进去，偏生骨薄怕属性"],
					},
					"毒蝎蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["蝎钩", "尾刺", "毒抗"],
						img: "extension/蛊真人/毒蝎蛊.jpg",
						trashBin: ["des:三转蛊虫，尾钩上挂着蝎毒，一钩不致命，两钩就要命"],
					},
					"雷翼蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["雷翼", "雷鸣", "翼脆"],
						img: "extension/蛊真人/雷翼蛊.jpg",
						trashBin: ["des:三转蛊虫，背上生出一对带电的翅，振一下就到眼前，翅膜却薄得经不起雷"],
					},
					"火爪蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["火爪", "灼烧", "爪钝"],
						img: "extension/蛊真人/火爪蛊.jpg",
						trashBin: ["des:三转蛊虫，五指化成火爪，抓上去连甲带肉一起燎，可爪上没火就钝了"],
					},
					"血月蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["血月", "流血", "渗血"],
						img: "extension/蛊真人/血月蛊.jpg",
						trashBin: ["des:三转蛊虫，月一红就往外渗血，别人的伤口渗，自己的也渗"],
					},
					"横冲蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["横冲", "侧击", "横尽"],
						img: "extension/蛊真人/横冲蛊.jpg",
						trashBin: ["des:三转蛊虫，横着撞过去，一条线上的人全被掀翻，撞完自己也散架"],
					},
					"炸雷蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["炸雷", "爆裂", "余震"],
						img: "extension/蛊真人/炸雷蛊.jpg",
						trashBin: ["des:三转蛊虫，贴身炸开一团雷，周围三尺都跟着抖，炸完自己手也麻"],
					},
					"刀翅血蝠蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["血蝠", "蝠群", "孤雄"],
						img: "extension/蛊真人/刀翅血蝠蛊.jpg",
						trashBin: ["des:三转蛊虫，翅缘薄如刀，一群扑上来各咬一口，血全归自己"],
					},
					"直撞蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["直撞", "冲势", "受阻"],
						img: "extension/蛊真人/直撞蛊.jpg",
						trashBin: ["des:三转蛊虫，不绕弯，一条直线撞过去，撞上了人就被掀得翻过来"],
					},
					"电眼蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["电眼", "电光", "目眩"],
						img: "extension/蛊真人/电眼蛊.jpg",
						trashBin: ["des:三转蛊虫，复眼蓄雷，看一眼便知底细，动起来一路霹雳"],
					},
					"目击蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["目击", "洞悉", "明察"],
						img: "extension/蛊真人/目击蛊.jpg",
						trashBin: ["des:三转蛊虫，孤眼独睁，被谁点了名就先把他看个透，反倒是自己动手会坏了耳目"],
					},
					"电文纸鹤蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["鹤讯", "驿传", "纸薄"],
						img: "extension/蛊真人/电文纸鹤蛊.jpg",
						trashBin: ["des:三转蛊虫，化纸为鹤，一夜千里传书，只是纸薄，攥不住太多东西"],
					},
					"元老蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["元老", "训诫", "倚老"],
						img: "extension/蛊真人/元老蛊.jpg",
						trashBin: ["des:三转蛊虫，壳上刻满年轮，坐得最久的那一只，说一句话比别人的刀还重"],
					},
					"琴蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["琴音", "乱心", "绕梁"],
						img: "extension/蛊真人/琴蛊.jpg",
						trashBin: ["des:三转蛊虫，翼如琴弦，一振乱人心神，二振夺人手中物"],
					},
					"蓝鸟冰棺蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["冰棺", "蓝鸟", "棺封"],
						img: "extension/蛊真人/蓝鸟冰棺蛊.jpg",
						trashBin: ["des:三转蛊虫，蓝羽一振成棺，冻住的不是血，是那口想出招的气"],
					},
					"胆识蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["壮魂", "胆魄", "一瞬"],
						img: "extension/蛊真人/胆识蛊.jpg",
						trashBin: ["des:三转蛊虫，一身的胆气都撑在壳里，壮起来惊天动地，泄下去只剩空壳"],
					},
					"言而无信蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["无信", "食言", "信尽"],
						img: "extension/蛊真人/言而无信蛊.jpg",
						trashBin: ["des:三转蛊虫，话一出口就烂在肚里，答应的事从不算数，到最后连自己都不信自己"],
					},
					"草傀蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["草傀", "替死", "枯草"],
						img: "extension/蛊真人/草傀蛊.jpg",
						trashBin: ["des:三转蛊虫，草叶扎成的小人，替你挨一刀，刀过之后只剩一把干草"],
					},
					"鬼叫蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["鬼叫", "惊魂", "回声"],
						img: "extension/蛊真人/鬼叫蛊.jpg",
						trashBin: ["des:三转蛊虫，一叫惊魂，二叫夺魄，第三声还没出口，自己先哑了"],
					},
					"人兽葬生蛊": {
						sex: "none",
						group: "qun",
						hp: 3,
						maxHp: 3,
						hujia: 0,
						skills: ["人兽", "葬生", "反噬"],
						img: "extension/蛊真人/人兽葬生蛊.jpg",
						trashBin: ["des:三转蛊虫，人兽合一再葬送肉身，一刀换一条命，早晚要被自己反噬"],
					},
					"全力以赴蛊": {
						sex: "none",
						group: "qun",
						hp: 4,
						maxHp: 4,
						hujia: 0,
						skills: ["赴死", "一击", "嗜血", "余勇"],
						img: "extension/蛊真人/全力以赴蛊.jpg",
						trashBin: ["des:四转蛊虫，以命换力的搏杀蛊，方源北原恶战里的破局手段"],
					},
					"苦力蛊": {
						sex: "none",
						group: "qun",
						hp: 4,
						maxHp: 4,
						hujia: 0,
						skills: ["苦力", "绵长", "耐战", "死磕"],
						img: "extension/蛊真人/苦力蛊.jpg",
						trashBin: ["des:四转蛊虫，扛得住也耗得起的苦役蛊，方源在北原搬山运粮时的依仗"],
					},
					"血颅蛊": {
						sex: "none",
						group: "qun",
						hp: 4,
						maxHp: 4,
						hujia: 0,
						skills: ["洗练", "血颅", "血亲", "颅骨"],
						img: "extension/蛊真人/血颅蛊.jpg",
						trashBin: ["des:四转蛊虫，以血亲之身养己身的邪蛊，方源影宗时期用来清洗族人的杀器"],
					},
					"敛息蛊": {
						sex: "none",
						group: "qun",
						hp: 4,
						maxHp: 4,
						hujia: 0,
						skills: ["敛息", "扮常", "藏锋", "观息"],
						img: "extension/蛊真人/敛息蛊.jpg",
						trashBin: ["des:四转蛊虫，藏气敛息、匿于暗处，一动手便暴露的刺客蛊"],
					},
					"黄金舍利蛊": {
						sex: "none",
						group: "qun",
						hp: 4,
						maxHp: 4,
						hujia: 0,
						skills: ["金舍", "底蕴", "金光", "舍利子"],
						img: "extension/蛊真人/黄金舍利蛊.jpg",
						trashBin: ["des:四转蛊虫，金身舍利，靠堆血硬吃伤害的护体蛊"],
					},
					"东窗蛊": {
						sex: "none",
						group: "qun",
						hp: 4,
						maxHp: 4,
						hujia: 0,
						skills: ["东窗", "传讯", "窃听", "密报"],
						img: "extension/蛊真人/东窗蛊.jpg",
						trashBin: ["des:四转蛊虫，专司窃听传讯的谍报蛊，东窗事发便是一条人命"],
					},
					"鹰扬蛊": {
						sex: "none",
						group: "qun",
						hp: 4,
						maxHp: 4,
						hujia: 0,
						skills: ["鹰扬", "六翼", "疾飞", "掠空"],
						img: "extension/蛊真人/鹰扬蛊.jpg",
						trashBin: ["des:四转蛊虫，化翼腾空、来去如风的飞行蛊"],
					},
					"驭狼蛊": {
						sex: "none",
						group: "qun",
						hp: 4,
						maxHp: 4,
						hujia: 0,
						skills: ["驭狼", "蓄印", "狼殒", "号令"],
						img: "extension/蛊真人/驭狼蛊.jpg",
						trashBin: ["des:四转蛊虫，以狼印驭使狼兽，印在手则狼在侧"],
					},
					"血河蟒": {
						sex: "none",
						group: "qun",
						hp: 5,
						maxHp: 5,
						hujia: 0,
						skills: ["血河", "蟒缠", "血债", "血鳞", "血噬"],
						img: "extension/蛊真人/血河蟒.jpg",
						trashBin: ["des:五转蛊虫，血湖底下看守的巨蟒，血水不绝则近乎不死"],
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
					"铜皮蛊": "铜皮蛊",
					"铁皮蛊": "铁皮蛊",
					"青丝蛊": "青丝蛊",
					"兽皮蛊": "兽皮蛊",
					"玉皮蛊": "玉皮蛊",
					"蜥屋蛊": "蜥屋蛊",
					"铁骨蛊": "铁骨蛊",
					"蛮力天牛蛊": "蛮力天牛蛊",
					"熊力蛊": "熊力蛊",
					"棕熊本力蛊": "棕熊本力蛊",
					"花豕蛊": "花豕蛊",
					"黑豕蛊": "黑豕蛊",
					"白豕蛊": "白豕蛊",
					"鳄力蛊": "鳄力蛊",
					"骨枪蛊": "骨枪蛊",
					"骨竹蛊": "骨竹蛊",
					"寡妇蛛": "寡妇蛛",
					"红针蝎": "红针蝎",
					"驭犬蛊": "驭犬蛊",
					"生息草": "生息草",
					"生机叶": "生机叶",
					"草人蛊": "草人蛊",
					"净水蛊": "净水蛊",
					"酒囊花蛊": "酒囊花蛊",
					"饭袋草蛊": "饭袋草蛊",
					"粉豕蛊": "粉豕蛊",
					"黄骆天牛蛊": "黄骆天牛蛊",
					"皓珠蛊": "皓珠蛊",
					"狼吞蛊": "狼吞蛊",
					"地听肉耳草": "地听肉耳草",
					"书虫": "书虫",
					"龙丸蛐蛐蛊": "龙丸蛐蛐蛊",
					"闪光蛊": "闪光蛊",
					"溪流蛊": "溪流蛊",
					"隐石蛊": "隐石蛊",
					"青铜舍利蛊": "青铜舍利蛊",
					"十年寿蛊": "十年寿蛊",
					"跳僵蛊": "跳僵蛊",
					"火衣蛊": "火衣蛊",
					"灵涎蛊": "灵涎蛊",
					"黑鬃蛊": "黑鬃蛊",
					"月芒蛊": "月芒蛊",
					"螺旋骨枪蛊": "螺旋骨枪蛊",
					"螺旋水箭蛊": "螺旋水箭蛊",
					"白玉蛊": "白玉蛊",
					"月霓裳": "月霓裳",
					"水罩蛊": "水罩蛊",
					"隐鳞蛊": "隐鳞蛊",
					"爱生离": "爱生离",
					"清热蛊": "清热蛊",
					"蛇信蛊": "蛇信蛊",
					"强取蛊": "强取蛊",
					"纸鹤蛊": "纸鹤蛊",
					"九叶生机草": "九叶生机草",
					"四味酒虫": "四味酒虫",
					"大肚蛙": "大肚蛙",
					"石窍蛊": "石窍蛊",
					"赤铁舍利蛊": "赤铁舍利蛊",
					"百年寿蛊": "百年寿蛊",
					"游僵蛊": "游僵蛊",
					"影殇蛊": "影殇蛊",
					"雪球蛊": "雪球蛊",
					"木魅蛊": "木魅蛊",
					"光牢蛊": "光牢蛊",
					"留影存声蛊": "留影存声蛊",
					"天蓬蛊": "天蓬蛊",
					"七香酒虫": "七香酒虫",
					"力气蛊": "力气蛊",
					"三星洞": "三星洞",
					"大蜥屋蛊": "大蜥屋蛊",
					"剑影蛊": "剑影蛊",
					"飞剑传书蛊": "飞剑传书蛊",
					"鹰翼蛊": "鹰翼蛊",
					"骨肉团圆蛊": "骨肉团圆蛊",
					"金罡蛊": "金罡蛊",
					"钢筋蛊": "钢筋蛊",
					"玉骨蛊": "玉骨蛊",
					"飞骨盾": "飞骨盾",
					"冰肌蛊": "冰肌蛊",
					"冰晶蛊": "冰晶蛊",
					"气囊蛊": "气囊蛊",
					"千年寿蛊": "千年寿蛊",
					"白银舍利蛊": "白银舍利蛊",
					"兜率花": "兜率花",
					"花苞蛊": "花苞蛊",
					"人药蛊": "人药蛊",
					"丹火蛊": "丹火蛊",
					"骨刺蛊": "骨刺蛊",
					"毒蝎蛊": "毒蝎蛊",
					"雷翼蛊": "雷翼蛊",
					"火爪蛊": "火爪蛊",
					"血月蛊": "血月蛊",
					"横冲蛊": "横冲蛊",
					"炸雷蛊": "炸雷蛊",
					"刀翅血蝠蛊": "刀翅血蝠蛊",
					"直撞蛊": "直撞蛊",
					"电眼蛊": "电眼蛊",
					"目击蛊": "目击蛊",
					"电文纸鹤蛊": "电文纸鹤蛊",
					"元老蛊": "元老蛊",
					"琴蛊": "琴蛊",
					"蓝鸟冰棺蛊": "蓝鸟冰棺蛊",
					"胆识蛊": "胆识蛊",
					"言而无信蛊": "言而无信蛊",
					"草傀蛊": "草傀蛊",
					"鬼叫蛊": "鬼叫蛊",
					"人兽葬生蛊": "人兽葬生蛊",
					"全力以赴蛊": "全力以赴蛊",
					"苦力蛊": "苦力蛊",
					"血颅蛊": "血颅蛊",
					"敛息蛊": "敛息蛊",
					"黄金舍利蛊": "黄金舍利蛊",
					"东窗蛊": "东窗蛊",
					"鹰扬蛊": "鹰扬蛊",
					"驭狼蛊": "驭狼蛊",
					"血河蟒": "血河蟒",
				},
			},
			skill: {
				skill: {
					"月刃": {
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
					"水箭速射": {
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
					"石肤": {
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
					"木愈": {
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
					"醇养": {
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
					"添光": {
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
					"净毒": {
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
					"夜视": {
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
					"轻身": {
						mod: {
							globalFrom: function globalFrom(from, to, distance) {
								return distance - 1;
							},
							globalTo: function globalTo(from, to, distance) {
								return distance + 1;
							},
						},
					},
					"月痕": {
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
					"蚀月": {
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
					"旋刃": {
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
					"回旋": {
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
					"藏蛊": {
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
					"眠养": {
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
					"铜皮": {
				trigger: { player: ["damageBegin3", "phaseBegin"] },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里（damage 事件的 event.name 恒为 "damage"）
					if (name === "phaseBegin") return player.countMark("gu_forbid") > 0;
					if (name && name !== "damageBegin3") return false;
					if (typeof event.hasNature !== 'function' || event.hasNature()) return false;
					
					return true;
				},
				forced: true,
				content(event, trigger, player) {
					// content 的 event 是技能事件，trigger 是 damage / phaseBegin 事件
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_forbid", 0, false);
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					
					trigger.num = Math.max(0, trigger.num - 1);
				},
				mod: {
					cardEnabled2(card) {
						if (get.name(card) === "shan") return false;
					},
				},
				ai: { neg: true },
			},
					"铁皮": {
				trigger: { player: ["damageBegin3", "damageEnd", "phaseBegin"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") {
						return player.countMark("gu_armor") > 0;
					}
					if (name === "damageEnd") {
						return false;
					}
					if (name && name !== "damageBegin3") return false;
					return player.countMark("gu_armor") < 1;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_armor", 0, false);
						
						return;
					}
					if (event.triggername === "damageEnd") {
						
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					player.addMark("gu_armor", 1, false);
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"青丝": {
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return typeof event.hasNature === 'function' && !event.hasNature();
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				mod: {
					maxHandcard(player, num) {
						return num - 1;
					},
				},
				ai: { neg: true },
			},
					"兽皮": {
				trigger: { player: "damageBegin3" },
				filter(event, player) {
					return player.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					const result = await player.chooseToDiscard("he", "兽皮：弃置一张牌，令此伤害-1", 1).forResult();
					if (result.bool) trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"玉肤": {
				trigger: { player: "damageBegin3" },
				filter(event, player) {
					return player.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					const result = await player.chooseToDiscard("he", "兽皮：弃置一张牌，令此伤害-1", 1).forResult();
					if (result.bool) trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"蜥屋": {
				mod: {
					globalFrom(from, to, distance) {
						
						return distance + 2;
					},
					globalTo(from, to, distance) {
						
						return distance + 2;
					},
				},
			},
					"屋脊": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 2;
					},
				},
			},
					"铁骨": {
				trigger: { player: "damageBegin3" },
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					let cut = 1;
					if (player.countCards("h") >= player.hp + 2) cut += 1;
					trigger.num = Math.max(0, trigger.num - cut);
				},
				ai: { neg: true },
			},
					"淬骨": {
				trigger: { player: ["damageBegin3", "damageEnd", "phaseBegin"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") {
						return player.countMark("gu_armor") > 0;
					}
					if (name === "damageEnd") {
						return false;
					}
					if (name && name !== "damageBegin3") return false;
					return player.countMark("gu_armor") < 1;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_armor", 0, false);
						
						return;
					}
					if (event.triggername === "damageEnd") {
						
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					player.addMark("gu_armor", 1, false);
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"铁壁": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 1;
					},
				},
			},
					"蛮力": {
				trigger: { player: ["phaseUseBegin", "useCard"], source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseUseBegin") return true;
					if (name === "useCard") {
						return player.countMark("gu_burst") > 0 && !!event.card && get.name(event.card) === "sha";
					}
					return !!player.getStorage("gu_burst_card") && !!event.card && event.card === player.getStorage("gu_burst_card");
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseUseBegin") {
						player.setMark("gu_burst", 1, false);
						player.setStorage("gu_burst_card", null);
						return;
					}
					if (event.triggername === "useCard") {
						player.setMark("gu_burst", 0, false);
						player.setStorage("gu_burst_card", trigger.card);
						return;
					}
					player.setStorage("gu_burst_card", null);
					trigger.num += 2;
				},
			},
					"熊力": {
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
				mod: {
					cardUsable(card, player, num) {
						if (get.name(card) === "sha") return Math.min(num, 1);
					},
				},
			},
					"熊本力": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name === "damageBegin3") {
						return !!event.card && get.name(event.card) === "sha" && player.countMark("gu_pay") > 0;
					}
					if (name) return false;
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					// 同一个技能有两条路径：出牌阶段主动发动（triggername 为空）与伤害触发
					if (trigger && event.triggername === "damageBegin3") {
						player.setMark("gu_pay", 0, false);
						trigger.num += 2;
						return;
					}
					const result = await player.chooseToDiscard("h", "棕熊本力：弃一张手牌，令本回合你的【杀】伤害+2", 1, true).forResult();
					if (result.bool) player.addMark("gu_pay", 1, false);
				},
				trigger: { source: "damageBegin3" },
				forced: true,
				ai: { order: 3, result: { player: 1 } },
			},
					"熊皮": {
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里；event 是 damage 事件本身（name 为 "damage"）
					if (name && name !== "damageBegin3") return false;
					return true;
				},
				content(event, trigger, player) {
					// 伤害数值挂在 trigger（damage 事件）上
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				forced: true,
				ai: { neg: true },
			},
					"猪力": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name === "damageEnd") {
						return !!event.card && get.name(event.card) === "sha" && event.num > 0;
					}
					if (name) return false;
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					if (trigger && event.triggername === "damageEnd") {
						player.draw();
						return;
					}
					await player.chooseToUse({
						prompt: "将一张手牌当【杀】使用",
						filterCard() {
							return true;
						},
						selectCard: 1,
						viewAs: { name: "sha" },
						filterTarget(card, player, target) {
							return player !== target;
						},
					}).forResult();
				},
				trigger: { source: "damageEnd" },
				forced: true,
				ai: { order: 3, result: { player: 1 } },
			},
					"豕力": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name === "damageBegin3") {
						return !!event.card && get.name(event.card) === "sha" && player.countMark("gu_pay") > 0;
					}
					if (name) return false;
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					// 同一个技能有两条路径：出牌阶段主动发动（triggername 为空）与伤害触发
					if (trigger && event.triggername === "damageBegin3") {
						player.setMark("gu_pay", 0, false);
						trigger.num += 1;
						return;
					}
					const result = await player.chooseToDiscard("h", "棕熊本力：弃一张手牌，令本回合你的【杀】伤害+1", 1, true).forResult();
					if (result.bool) player.addMark("gu_pay", 1, false);
				},
				trigger: { source: "damageBegin3" },
				forced: true,
				ai: { order: 3, result: { player: 1 } },
			},
					"白豕": {
				mod: {
					cardEnabled2(card) {
						if (get.name(card) === "shan") return false;
					}
				},
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
				ai: { neg: true },
			},
					"鳄力": {
				trigger: { source: ["damageBegin3", "damageEnd"] },
				forced: true,
				filter(event, player, name) {
					
					if (!event.card || get.name(event.card) !== "sha") return false;
					if (name === "damageEnd") return event.num > 0 && player.countMark("gu_grow") < 3;
					if (name && name !== "damageBegin3") return false;
					return true;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					
					if (event.triggername === "damageEnd") {
						player.addMark("gu_grow", 1, false);
						
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					trigger.num += 1 + player.countMark("gu_grow");
				},
			},
					"咬合": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					return !!event.card && get.name(event.card) === "sha" && event.num > 0 && event.player.countCards("h") > player.countCards("h");
				},
				async content(event, trigger, player) {
					// 必须带 filterOk：否则命中 content.js 的 directFilter 捷径，directh 为真时直接 randomGets(1)
					// 随机抽走一张，玩家看不到选择框（强制 but 可选，靠 filterOk 恒真保证不可取消）
					await player.discardPlayerCard({ target: trigger.player, position: "h", forced: true, filterOk: () => true });
				},
			},
					"骨枪": {
				mod: {
					attackRange(player, range) {
						return range + 2;
					},
				},
			},
					"骨竹": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					return !!event.card && get.name(event.card) === "sha" && event.num > 0 && event.player.countCards("h") > player.countCards("h");
				},
				async content(event, trigger, player) {
					// 必须带 filterOk：否则命中 content.js 的 directFilter 捷径，directh 为真时直接 randomGets(1)
					// 随机抽走一张，玩家看不到选择框（强制 but 可选，靠 filterOk 恒真保证不可取消）
					await player.discardPlayerCard({ target: trigger.player, position: "h", forced: true, filterOk: () => true });
				},
			},
					"蛛毒": {
				trigger: { source: "damageEnd", global: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name === "damageEnd") return event.num > 0;
					if (name && name !== "phaseEnd") return false;
					return !!event.player && event.player.hasMark("gu_poison") && event.player.countMark("gu_poison") >= 2;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "damageEnd") {
						trigger.player.addMark("gu_poison", 1, false);
						// 毒是双方都要盯着的公开资源，不画图标玩家根本数不清层数
						trigger.player.markSkill("毒");
						return;
					}
					if (event.triggername !== "phaseEnd") return;
					const target = trigger.player;
					if (!target) return;
					target.setMark("gu_poison", 0, false);
					target.unmarkSkill("毒");
					// 免疫走官方技能标签：任何 ai.guPoisonImmune === true 的技能都能扛下这次结算
					// （实测 trigger: { player: "loseHp" } 收不到 player.loseHp() 造的事件，filter 一次都不会被调用）
					if (target.hasSkillTag("guPoisonImmune")) {
						game.log(target, "以毒抗抵下了「毒」");
						return;
					}
					target.loseHp(1);
				},
			},
					"蝎毒": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event) {
					return event.num > 0 && event.player.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					await player.discardPlayerCard({ target: trigger.player, position: "he", forced: true, filterOk: () => true });
				},
			},
					"犬噬": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					
					return (
						player.countCards("h") > 0 &&
						game.hasPlayer((current) => current !== player && player.distanceTo(current) <= 1)
					);
				},
				async content(event, trigger, player) {
					const discard = await player.chooseToDiscard("h", "弃置一张手牌", 1).forResult();
					if (!discard.bool) return;
					const result = await player
						.chooseTarget("视为对一名距离1以内的角色使用【杀】", (card, player, target) => {
							return target !== player && player.distanceTo(target) <= 1;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						await player.useCard({ name: "sha" }, result.targets[0], false);
					}
				},
				ai: { order: 3, result: { player: 1 } },
			},
					"生息": {
				trigger: { player: ["damageEnd", "phaseBegin"] },
				filter(event, player, name) {
					if (name === "phaseBegin") return true;
					// 减伤把 num 打到 0 时 damageEnd 照样触发，必须显式排除，否则等于白回一点
					return event.num > 0 && player.getStorage("gu_recover", 0) < 1 && player.isDamaged();
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setStorage("gu_recover", 0);
						return;
					}
					player.setStorage("gu_recover", player.getStorage("gu_recover", 0) + 1);
					player.recover(1);
				},
			},
					"生机": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("he") > 0 && player.isDamaged();
				},
				async content(event, trigger, player) {
					const result = await player.chooseToDiscard("he", "弃置一张牌，然后回复1点体力", 1).forResult();
					if (result.bool) player.recover();
				},
				ai: { order: 4, result: { player: 1 } },
			},
					"草人": {
				trigger: { player: "damageEnd" },
				filter(event, player) {
					return event.num > 0 && player.countCards("h") > 0 && player.isDamaged();
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "草人：弃一张手牌，展开判定，红色则回复1点体力", 1).forResult();
					if (!pay.bool) return;
					const result = await player.judge((card) => (get.color(card) === "red" ? 1 : -1)).forResult();
					if (result.judge > 0) player.recover();
				},
			},
					"净水": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("净水：观看一名角色的手牌，并弃置其一张黑色牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					await player.viewHandcards(target);
					if (target.countCards("h", { color: "black" }) > 0) {
						await player.discardPlayerCard(target, { color: "black" }, "h", true);
					}
				},
				ai: { order: 1, result: { player: 0.5 } },
			},
					"花蜜": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return true;
				},
				async content(event, trigger, player) {
					
					player.draw(1);
				},
				ai: { order: 2, result: { player: 1 } },
			},
					"饭袋": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current.isDamaged());
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "饭袋：弃一张手牌，令一名已受伤角色回复1点体力", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("令一名已受伤角色回复1点体力", (card, player, target) => {
							return target.isDamaged();
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) result.targets[0].recover();
				},
				ai: { order: 1, result: { player: 1 } },
			},
					"催肥": {
				mod: {
					maxHandcard(player, num) {
						return num + 2;
					},
					cardEnabled2(card) {
						if (get.name(card) === "sha") return false;
					}
				},
				ai: { neg: true },
			},
					"耐久": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") < player.getHandcardLimit();
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"封蛊": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player) {
					return player.countCards("h") === 0;
				},
				content(event, trigger, player) {
					player.draw(2);
				},
			},
					"珠藏": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") > 0 && player.countMark("gu_store") < 1;
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseCard("h", "可将手牌置于武将牌上，每张令手牌上限+1", [1, 1], false)
						.forResult();
					if (result.bool && result.cards && result.cards.length) {
						await player.discard(result.cards);
						player.addMark("gu_store", result.cards.length, true);
					}
				},
				mod: {
					maxHandcard(player, num) {
						return num + player.countMark("gu_store");
					},
				},
			},
					"聚珠": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 1;
					},
				},
			},
					"珠光": {
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里；event 是 damage 事件本身（name 为 "damage"）
					if (name && name !== "damageBegin3") return false;
					return true;
				},
				content(event, trigger, player) {
					// 伤害数值挂在 trigger（damage 事件）上
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				forced: true,
				ai: { neg: true },
			},
					"鱼肚": {
				mod: {
					maxHandcard(player, num) {
						return num + 3;
					},
					cardEnabled2(card) {
						if (get.name(card) === "tao") return false;
					}
				},
				ai: { neg: true },
			},
					"藏粮": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") > 0 && player.countMark("gu_store") < 2;
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseCard("h", "可将手牌置于武将牌上，每张令手牌上限+1", [1, 2], false)
						.forResult();
					if (result.bool && result.cards && result.cards.length) {
						await player.discard(result.cards);
						player.addMark("gu_store", result.cards.length, true);
					}
				},
				mod: {
					maxHandcard(player, num) {
						return num + player.countMark("gu_store");
					},
				},
			},
					"饱食": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 2;
					},
				},
			},
					"反刍": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") >= 1;
				},
				async content(event, trigger, player) {
					await player.chooseToDiscard("h", 1, true).forResult();
					player.draw(2);
				},
				ai: { order: 2, result: { player: 1 } },
			},
					"地听": {
				trigger: { player: "phaseZhunbeiBegin" },
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("观看一名其他角色的手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						await player.viewHandcards(result.targets[0]);
					}
				},
			},
					"听风": {
				mod: {
					globalFrom(from, to, distance) {
						
						return distance + 0;
					},
					globalTo(from, to, distance) {
						
						return distance + 1;
					},
				},
			},
					"记诵": {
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
					"蛐蛐": {
				mod: {
					globalFrom(from, to, distance) {
						
						return distance + -1;
					},
					globalTo(from, to, distance) {
						
						return distance + 0;
					},
				},
			},
					"闪光": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player && current.countCards("he") > 0);
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "闪光：弃一张手牌，令一名角色弃置一张牌", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("令一名角色弃置一张牌", (card, player, target) => {
							return target !== player && target.countCards("he") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await result.targets[0].chooseToDiscard("he", true);
				},
				ai: { order: 2, result: { player: 0.5 } },
			},
					"溪流": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") >= 1;
				},
				async content(event, trigger, player) {
					await player.chooseToDiscard("h", 1, true).forResult();
					player.draw(2);
				},
				ai: { order: 2, result: { player: 1 } },
			},
					"隐石": {
				mod: {
					globalTo(from, to, distance) {
						if (to.countMark("gu_hide") > 0) return distance;
						return distance + 1;
					},
				},
				trigger: { player: ["useCard", "phaseEnd"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseEnd") return player.countMark("gu_hide") > 0;
					if (name && name !== "useCard") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseEnd") {
						player.setMark("gu_hide", 0, false);
						return;
					}
					if (event.triggername !== "useCard") return;
					player.setMark("gu_hide", 1, false);
				},
			},
					"舍利": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "metal",
				filter(event, player) {
					return !player.awakenedSkills.includes("舍利");
				},
				content(event, trigger, player) {
					player.awakenSkill("舍利");
					player.gainMaxHp(1);
					player.recover(1);
					player.addMark("gu_relic", 1, false);
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"寿元": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				init(player) {
					player.addSkill("寿元" + "_mod");
				},
				filter(event, player) {
					return !player.awakenedSkills.includes("寿元");
				},
				content(event, trigger, player) {
					player.awakenSkill("寿元");
					player.gainMaxHp(2);
					player.recover(2);
					player.addMark("gu_life", 1, false);
					// 寿元层数直接决定手牌上限 -2 是否生效，必须可见
					// 标记伪技能叫"寿元层"：原名"寿元"会和本技能名撞，把技能整个覆盖（见 build.mjs markSkills）
					player.markSkill("寿元层");
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"寿元_mod": {
				charlotte: true,
				mod: {
					maxHandcard(player, num) {
						return num - (player.awakenedSkills.includes("寿元") ? 2 : 0);
					},
				},
			},
					"跳僵": {
				trigger: { player: "dying" },
				forced: true,
				limited: true,
				skillAnimation: true,
				animationColor: "metal",
				filter(event, player) {
					return true;
				},
				async content(event, trigger, player) {
					player.awakenSkill("跳僵");
					if (player.countCards("h") > 0) await player.discard(player.getCards("h"));
					player.recover(1 - player.hp);
					player.draw(1);
				},
			},
					"尸行": {
				mod: {
					globalFrom(from, to, distance) {
						
						return distance + 1;
					},
					globalTo(from, to, distance) {
						
						return distance + 0;
					},
				},
			},
					"僵壳": {
				trigger: { player: "damageBegin3" },
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					let cut = 1;
					if (player.countCards("h") >= player.hp + 1) cut += 1;
					trigger.num = Math.max(0, trigger.num - cut);
				},
				ai: { neg: true },
			},
					"尸毒": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event) {
					return event.num > 0 && event.player.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					await player.discardPlayerCard({ target: trigger.player, position: "he", forced: true, filterOk: () => true });
				},
			},
					"火衣": {
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里；event 是 damage 事件本身（name 为 "damage"）
					if (name && name !== "damageBegin3") return false;
					return typeof event.hasNature === 'function' && event.hasNature("fire");
				},
				content(event, trigger, player) {
					// 伤害数值挂在 trigger（damage 事件）上
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				forced: true,
				ai: { neg: true },
			},
					"灵涎": {
						trigger: {
							player: "dying",
						},
						forced: true,
						usable: 1,
						filter: function filter(event, player) {
						return player.hp < 1;
					},
						content: async function content(event, trigger, player) {
						await player.recover(1);
					},
					},
					"黑鬃": {
				mod: {
					cardEnabled2(card) {
						if (get.name(card) === "shan") return false;
					}
				},
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 2;
				},
				ai: { neg: true },
			},
					"鬃撞": {
				enable: "phaseUse",
				usable: 2,
				filter(event, player) {
					return player.countCards("h", { name: "shan" }) > 0;
				},
				filterCard(card) {
					return get.name(card) === "shan";
				},
				selectCard: 1,
				position: "h",
				viewAs: { name: "sha" },
				prompt: "将一张【闪】当【杀】使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: { order: 4, result: { target: -1 } },
			},
					"芒刺": {
				mod: {
					attackRange(player, num) {
						return num + 9;
					},
				},
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event) {
					return !!event.card && get.name(event.card) === "sha" && event.player.countCards("e") > 0;
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
			},
					"月华": {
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
					"旋枪": {
				mod: {
					attackRange(player, num) {
						return num + 4;
					},
				},
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event) {
					return !!event.card && get.name(event.card) === "sha" && event.player.countCards("e") > 0;
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
			},
					"穿骨": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					return !!event.card && get.name(event.card) === "sha" && event.num > 0 && event.player.countCards("h") > player.countCards("h");
				},
				async content(event, trigger, player) {
					// 必须带 filterOk：否则命中 content.js 的 directFilter 捷径，directh 为真时直接 randomGets(1)
					// 随机抽走一张，玩家看不到选择框（强制 but 可选，靠 filterOk 恒真保证不可取消）
					await player.discardPlayerCard({ target: trigger.player, position: "h", forced: true, filterOk: () => true });
				},
			},
					"旋水": {
				mod: {
					attackRange(player, num) {
						return num + 9;
					},
				},
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event) {
					return !!event.card && get.name(event.card) === "sha" && event.player.countCards("e") > 0;
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
			},
					"贯流": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageEnd") return false;
					if (!event.num || event.num <= 0) return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"玉身": {
				trigger: { player: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.player || !event.player.isAlive()) return false;
					if (!event.num || event.num <= 0) return false;
					return typeof event.hasNature === 'function' && !event.hasNature();
				},
				async content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					if (player.hasDiscardableCards(player, "he")) {
						const result = await player
							.chooseToDiscard({
								forced: true,
								position: "he",
								selectCard: () => [1, 1],
								// 这里是锁定技的**强制弃牌框**，不是"是否发动"的询问。
								// 用 get.prompt2 会生成"是否发动【花甲】？"当标题，看着像可选，改陈述句。
								prompt: "【" + get.translation(event.skill) + "】须弃置一张牌",
								prompt2: "锁定技：弃一张牌，令此伤害-1",
							})
							.forResult();
						if (!result.cards || !result.cards.length) return;
					}
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"玉力": {
				mod: {
					maxHandcard(player, num) {
						return num + -1;
					}
				},
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
				ai: { neg: true },
			},
					"霓裳": {
				trigger: { player: ["damageBegin3", "damageEnd", "phaseBegin"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") {
						return player.countMark("gu_nichang") > 0;
					}
					if (name === "damageEnd") {
						return false;
					}
					if (name && name !== "damageBegin3") return false;
					return player.countMark("gu_nichang") < 1;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_nichang", 0, false);
						
						return;
					}
					if (event.triggername === "damageEnd") {
						
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					player.addMark("gu_nichang", 1, false);
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"月衣": {
				trigger: { global: "damageBegin3" },
				usable: 1,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.player || event.player === player || !event.player.isAlive()) return false;
					if (event.source === player) return false;
					if (!event.num || event.num <= 0) return false;
					return player.hasDiscardableCards(player, "he");
				},
				check(event, player) {
					if (!event || !event.player) return false;
					if (event.source === player) return false;
					return player.isFriendOf(event.player);
				},
				async content(event, trigger, player) {
					if (!trigger || !trigger.player || trigger.player === player) return;
					if (trigger.source === player) return;
					if (!trigger.num || trigger.num <= 0) return;
					const result = await player
						.chooseToDiscard({
							position: "he",
							selectCard: () => [1, 1],
							prompt: get.prompt2(event.skill),
							prompt2: "弃置一张牌，令" + get.translation(trigger.player) + "受到的此伤害-1",
						})
						.forResult();
					if (!result.cards || !result.cards.length) return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"水幕": {
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return true;
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				mod: {
					maxHandcard(player, num) {
						return num - 1;
					},
				},
				ai: { neg: true },
			},
					"回流": {
				trigger: { player: "damageEnd" },
				filter(event, player) {
					return event.num > 0 && player.countCards("h") > 0 && player.isDamaged();
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "草人：弃一张手牌，展开判定，红色则回复1点体力", 1).forResult();
					if (!pay.bool) return;
					const result = await player.judge((card) => (get.color(card) === "red" ? 1 : -1)).forResult();
					if (result.judge > 0) player.recover();
				},
			},
					"藏鳞": {
				mod: {
					globalTo(from, to, distance) {
						if (to.countMark("gu_hide") > 0) return distance;
						return distance + 1;
					},
				},
				trigger: { player: ["useCard", "phaseEnd"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseEnd") return player.countMark("gu_hide") > 0;
					if (name && name !== "useCard") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseEnd") {
						player.setMark("gu_hide", 0, false);
						return;
					}
					if (event.triggername !== "useCard") return;
					player.setMark("gu_hide", 1, false);
				},
			},
					"鳞甲": {
				trigger: { player: "damageBegin3" },
				filter(event, player) {
					return player.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					const result = await player.chooseToDiscard("he", "兽皮：弃置一张牌，令此伤害-1", 1).forResult();
					if (result.bool) trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"情毒": {
				trigger: { source: "damageEnd", global: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name === "damageEnd") return event.num > 0;
					if (name && name !== "phaseEnd") return false;
					return !!event.player && event.player.hasMark("gu_poison") && event.player.countMark("gu_poison") >= 3;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "damageEnd") {
						trigger.player.addMark("gu_poison", 1, false);
						// 毒是双方都要盯着的公开资源，不画图标玩家根本数不清层数
						trigger.player.markSkill("毒");
						return;
					}
					if (event.triggername !== "phaseEnd") return;
					const target = trigger.player;
					if (!target) return;
					target.setMark("gu_poison", 0, false);
					target.unmarkSkill("毒");
					// 免疫走官方技能标签：任何 ai.guPoisonImmune === true 的技能都能扛下这次结算
					// （实测 trigger: { player: "loseHp" } 收不到 player.loseHp() 造的事件，filter 一次都不会被调用）
					if (target.hasSkillTag("guPoisonImmune")) {
						game.log(target, "以毒抗抵下了「毒」");
						return;
					}
					target.loseHp(2);
				},
			},
					"施毒": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "弃置一张手牌，令一名角色获得一个「毒」", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("令一名角色获得一个「毒」标记", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						result.targets[0].addMark("gu_poison", 1, false);
					}
				},
				ai: { order: 4, result: { player: 1 } },
			},
					"清热": {
				trigger: { player: "damageBegin3" },
				forced: true,
				content(event, trigger, player) {
					// content 的 event 是技能事件（阶段名看 event.triggername），伤害数值在 trigger 上
					if (!trigger || event.triggername !== "damageBegin3") return;
					if (typeof trigger.hasNature !== "function" || trigger.hasNature()) trigger.num = Math.max(0, trigger.num - 1);
					else trigger.num += 1;
				},
			},
					"解毒": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current.isDamaged());
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "饭袋：弃一张手牌，令一名已受伤角色回复1点体力", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("令一名已受伤角色回复1点体力", (card, player, target) => {
							return target.isDamaged();
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) result.targets[0].recover();
				},
				ai: { order: 1, result: { player: 1 } },
			},
					"吐信": {
				trigger: { player: "phaseZhunbeiBegin" },
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("观看一名其他角色的一张随机手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					const cards = target.getCards("h");
					if (!cards.length) return;
					const card = cards[Math.floor(Math.random() * cards.length)];
					await player.viewCards("吐信：" + get.translation(target) + " 的一张随机手牌", [card]);
				},
			},
					"蛇行": {
				mod: {
					globalFrom(from, to, distance) {
						
						return distance + -1;
					},
					globalTo(from, to, distance) {
						
						return distance + 0;
					},
				},
			},
					"豪夺": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return (
						player.countCards("h") > 0 &&
						game.hasPlayer((current) => current !== player && current.countCards("h") > 0)
					);
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "弃置一张手牌，夺取一名角色的一张手牌", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("夺取一名其他角色的一张随机手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					const cards = target.getCards("h");
					if (!cards.length) return;
					const card = cards[Math.floor(Math.random() * cards.length)];
					await player.gain(card, target, "give");
				},
				ai: { order: 3, result: { player: 2 } },
			},
					"贪欲": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") < player.getHandcardLimit();
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"纸鹤": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const card = await player.chooseCard("h", "纸鹤：将一张手牌交给一名其他角色，然后你摸一张牌", 1).forResult();
					if (!card.bool) return;
					const result = await player
						.chooseTarget("选择一名其他角色", (c, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await result.targets[0].gain(card.cards, player);
					player.draw();
				},
				ai: { order: 1, result: { player: 1 } },
			},
					"传书": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") < player.getHandcardLimit();
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"生叶": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player) {
					return player.countMark("gu_leaf") < 3;
				},
				content(event, trigger, player) {
					player.addMark("gu_leaf", 1, false);
				},
			},
					"叶疗": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return (
						player.countMark("gu_leaf") > 0 && game.hasPlayer((current) => current.hp < current.maxHp)
					);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("移去一个「叶」，令一名角色回复1点体力", (card, player, target) => {
							return target.hp < target.maxHp;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					player.removeMark("gu_leaf", 1, false);
					result.targets[0].recover(1);
				},
				ai: { order: 4, result: { player: 2 } },
			},
					"醇酿": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 3;
					},
				},
			},
					"温酒": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") >= 1;
				},
				async content(event, trigger, player) {
					await player.chooseToDiscard("h", 1, true).forResult();
					player.draw(2);
				},
				ai: { order: 2, result: { player: 1 } },
			},
					"蛙腹": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") > 0 && player.countMark("gu_store") < 3;
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseCard("h", "可将手牌置于武将牌上，每张令手牌上限+1", [1, 3], false)
						.forResult();
					if (result.bool && result.cards && result.cards.length) {
						await player.discard(result.cards);
						player.addMark("gu_store", result.cards.length, true);
					}
				},
				mod: {
					maxHandcard(player, num) {
						return num + player.countMark("gu_store");
					},
				},
			},
					"蛙鸣": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player && current.countCards("he") > 0);
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "闪光：弃一张手牌，令一名角色弃置一张牌", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("令一名角色弃置一张牌", (card, player, target) => {
							return target !== player && target.countCards("he") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await result.targets[0].chooseToDiscard("he", true);
				},
				ai: { order: 2, result: { player: 0.5 } },
			},
					"石窍": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				filter(event, player) {
					return !player.awakenedSkills.includes("石窍");
				},
				content(event, trigger, player) {
					player.awakenSkill("石窍");
					player.addMark("gu_desperate", 1, false);
					player.gainMaxHp(2);
					player.recover(2);
					player.addSkill("石窍" + "_awaken");
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"窍壁": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 1;
					},
				},
			},
					"石窍_awaken": {
				charlotte: true,
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player) {
					return player.hasMark("gu_desperate");
				},
				content(event, trigger, player) {
					if (player.countCards("he") > 0) player.chooseToDiscard("he", true);
					else player.loseHp(1);
				},
			},
					"赤铁": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "metal",
				filter(event, player) {
					return !player.awakenedSkills.includes("赤铁");
				},
				content(event, trigger, player) {
					player.awakenSkill("赤铁");
					player.gainMaxHp(2);
					player.recover(2);
					player.addMark("gu_relic", 1, false);
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"铁壳": {
				trigger: { player: ["damageBegin3", "phaseBegin"] },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里（damage 事件的 event.name 恒为 "damage"）
					if (name === "phaseBegin") return player.countMark("gu_tieke") > 0;
					if (name && name !== "damageBegin3") return false;
					if (typeof event.hasNature !== 'function' || event.hasNature()) return false;
					if (player.countMark("gu_tieke") >= 1) return false;
					return true;
				},
				forced: true,
				content(event, trigger, player) {
					// content 的 event 是技能事件，trigger 是 damage / phaseBegin 事件
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_tieke", 0, false);
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					player.addMark("gu_tieke", 1, false);
					trigger.num = Math.max(0, trigger.num - 1);
				},
				mod: {
					cardEnabled2(card) {
						if (get.name(card) === "shan") return false;
					},
				},
				ai: { neg: true },
			},
					"增寿": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				init(player) {
					player.addSkill("增寿" + "_mod");
				},
				filter(event, player) {
					return !player.awakenedSkills.includes("增寿");
				},
				content(event, trigger, player) {
					player.awakenSkill("增寿");
					player.gainMaxHp(3);
					player.recover(3);
					player.addMark("gu_life", 1, false);
					// 寿元层数直接决定手牌上限 -2 是否生效，必须可见
					// 标记伪技能叫"寿元层"：原名"寿元"会和本技能名撞，把技能整个覆盖（见 build.mjs markSkills）
					player.markSkill("寿元层");
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"养生": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 1;
					},
				},
			},
					"增寿_mod": {
				charlotte: true,
				mod: {
					maxHandcard(player, num) {
						return num - (player.awakenedSkills.includes("增寿") ? 2 : 0);
					},
				},
			},
					"游僵": {
				trigger: { player: "dying" },
				forced: true,
				limited: true,
				skillAnimation: true,
				animationColor: "metal",
				init(player) {
					player.addSkill("游僵" + "_mod");
				},
				filter(event, player) {
					return !player.awakenedSkills.includes("游僵");
				},
				async content(event, trigger, player) {
					player.awakenSkill("游僵");
					if (player.countCards("h") > 0) await player.discard(player.getCards("h"));
					player.recover(2 - player.hp);
					player.addMark("gu_zombie", 1, false);
				},
			},
					"吸血": {
				trigger: { source: "damageEnd", player: "phaseBegin" },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") return player.countMark("gu_stealhp") > 0;
					if (name && name !== "damageEnd") return false;
					return event.num > 0 && player.countMark("gu_stealhp") < 1 && player.hp < player.maxHp;
				},
				content(event, trigger, player) {
					// 阶段名在 event.triggername；trigger 是 damage / phaseBegin 事件
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_stealhp", 0, false);
						return;
					}
					if (event.triggername !== "damageEnd") return;
					player.addMark("gu_stealhp", 1, false);
					player.recover(1);
				},
			},
					"游僵_mod": {
				charlotte: true,
				mod: {
					maxHandcard(player, num) {
						return num - (player.awakenedSkills.includes("游僵") ? 1 : 0);
					},
				},
			},
					"影殇": {
				trigger: { player: "damageEnd" },
				forced: true,
				filter(event, player) {
					return event.num > 0 && !!event.source && event.source !== player && event.source.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					await player.discardPlayerCard({ target: trigger.source, position: "he", forced: true, filterOk: () => true });
				},
			},
					"影遁": {
				mod: {
					globalFrom(from, to, distance) {
						
						return distance + -1;
					},
					globalTo(from, to, distance) {
						
						return distance + 0;
					},
				},
			},
					"雪球": {
				enable: "chooseToUse",
				usable: 1,
				position: "h",
				filterCard() {
					return true;
				},
				selectCard: 1,
				viewAs: { name: "sha", nature: "ice" },
				prompt: "将一张手牌当" + get.translation("ice") + "属性【杀】使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: {
					order: 3,
					result: { player: 1 },
					effect: { player: [1, 2] },
					threaten: 0.8,
				},
			},
					"冰封": {
				trigger: { source: "damageEnd", global: ["phaseBeforeStart", "phaseAfter"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBeforeStart") {
						const target = event.player;
						return !!target && target !== player && target.countMark("gu_freeze") > 0 && target.isTurnedOver();
					}
					if (name === "phaseAfter") {
						const target = event.player;
						return !!target && target !== player && target.countMark("gu_freeze") > 0;
					}
					if (name && name !== "damageEnd") return false;
					if (!event.num || event.num <= 0) return false;
					if (typeof event.hasNature !== "function" || !event.hasNature("ice")) return false;
					return !!event.player && event.player !== player && event.player.isAlive();
				},
				content(event, trigger, player) {
					if (event.triggername === "phaseBeforeStart") {
						const target = trigger.player;
						if (target.skipList && typeof target.skipList.includes === "function" && target.skipList.includes("phaseUse")) {
							target.skipList.remove("phaseUse");
						}
						target.setMark("gu_freeze", 0);
						return;
					}
					if (event.triggername === "phaseAfter") {
						trigger.player.setMark("gu_freeze", 0);
						return;
					}
					if (!trigger || event.triggername !== "damageEnd") return;
					trigger.player.setMark("gu_freeze", 1);
					trigger.player.skip("phaseUse");
				},
			},
					"凝霜": {
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里；event 是 damage 事件本身（name 为 "damage"）
					if (name && name !== "damageBegin3") return false;
					return typeof event.hasNature === 'function' && event.hasNature("ice");
				},
				content(event, trigger, player) {
					// 伤害数值挂在 trigger（damage 事件）上
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				forced: true,
				ai: { neg: true },
			},
					"化魅": {
				trigger: { player: "damageEnd" },
				filter(event, player) {
					return event.num > 0 && !!event.source && event.source !== player && event.source.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					const source = trigger.source;
					if (!source || source.countCards("he") === 0) return;
					const result = await player.chooseBool("是否弃置伤害来源一张牌？").forResult();
					if (!result.bool) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await player.discardPlayerCard({ target: source, position: "he", forced: true, filterOk: () => true });
				},
			},
					"魅息": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseEnd") return false;
					return player.getHistory("sourceDamage", (evt) => evt.num > 0).length === 0;
				},
				content(event, trigger, player) {
					if (player.hp < player.maxHp) player.recover();
				},
			},
					"缠绕": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("缠绕：令一名角色本回合不能使用【杀】", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					target.addTempSkill("缠缚", { player: "phaseAfter" });
					
				},
				ai: { order: 2, result: { player: 0.5 } },
			},
					"缠缚": {
				mod: {
					cardEnabled2(card) {
						if (get.name(card) === "sha") return false;
					},
					cardUsable(card, player, num) {
						if (get.name(card) === "sha") return 0;
					},
				},
			},
					"光牢": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("光牢：令一名角色翻面，然后其摸2张牌", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					await target.turnOver();
					target.draw(2);
				},
				ai: { order: 4, result: { player: 1 } },
			},
					"折射": {
				trigger: { target: "useCardToTarget" },
				filter(event, player, name) {
					if (name && name !== "useCardToTarget") return false;
					if (!event.card || get.name(event.card) !== "sha") return false;
					if (player.countCards("he") === 0) return false;
					return game.hasPlayer((current) => {
						return (
							current !== player &&
							current !== event.player &&
							player.inRange(current) &&
							!!lib.filter.targetEnabled(event.card, event.player, current)
						);
					});
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseCardTarget({
							filterCard: lib.filter.cardDiscardable,
							position: "he",
							prompt: "折射：弃置一张牌，将此【杀】转移给你攻击范围内的一名其他角色",
							source: trigger.player,
							card: trigger.card,
							filterTarget(card, player2, target) {
								const trigger2 = typeof _status !== "undefined" ? _status.event : null;
								if (!trigger2) return player2.inRange(target);
								if (target === player2) return false;
								if (trigger2.source && target === trigger2.source) return false;
								if (!player2.inRange(target)) return false;
								return !!lib.filter.targetEnabled(trigger2.card, trigger2.source, target);
							},
							ai1(card) {
								return get.value(card) + 6;
							},
							ai2(target) {
								return -get.attitude(get.player(), target) - 1;
							},
						})
						.forResult();
				},
				async content(event, trigger, player) {
					const target = event.targets && event.targets[0];
					const evt = trigger && typeof trigger.getParent === "function" ? trigger.getParent() : null;
					if (!target || !evt) return;
					if (evt.triggeredTargets2 && typeof evt.triggeredTargets2.remove === "function") {
						evt.triggeredTargets2.remove(player);
					}
					if (evt.targets) {
						evt.targets.remove(player);
						evt.targets.push(target);
					}
					if (event.cards && event.cards.length) await player.discard({ cards: event.cards });
				},
				ai: { neg: true },
			},
					"聚光": {
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
				mod: {
					targetInRange(card, player) {
						if (card && get.name(card) === "sha") return true;
					},
				},
				ai: { neg: true },
			},
					"留影": {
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
						ai: {
							order: 8,
							result: {
								player: 1,
							},
						},
					},
					"存声": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageEnd") return false;
					if (!event.num || event.num <= 0) return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"余音": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseEnd") return false;
					return player.getHistory("sourceDamage", (evt) => evt.num > 0).length === 0;
				},
				content(event, trigger, player) {
					player.draw(2);
				},
			},
					"天蓬": {
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里；event 是 damage 事件本身（name 为 "damage"）
					if (name && name !== "damageBegin3") return false;
					return typeof event.hasNature === 'function' && !event.hasNature();
				},
				content(event, trigger, player) {
					// 伤害数值挂在 trigger（damage 事件）上
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				forced: true,
				ai: { neg: true },
			},
					"水甲": {
				mod: {
					globalTo(from, to, distance) {
						return distance + 1;
					},
				},
			},
					"蓬身": {
				mod: {
					maxHandcard(player, num) {
						
						return num + -1;
					},
				},
			},
					"七香": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") >= 1;
				},
				async content(event, trigger, player) {
					await player.chooseToDiscard("h", 1, true).forResult();
					player.draw(2);
				},
				ai: { order: 2, result: { player: 1 } },
			},
					"凝元": {
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
				forced: true,
			},
					"酒香": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseEnd") return false;
					return player.getHistory("sourceDamage", (evt) => evt.num > 0).length === 0;
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"力气": {
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
				forced: true,
			},
					"气散": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event) {
					return event.num > 0 && event.player.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					await player.discardPlayerCard({ target: trigger.player, position: "he", forced: true, filterOk: () => true });
				},
			},
					"借力": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") >= 2;
				},
				async content(event, trigger, player) {
					await player.chooseToDiscard("h", 2, true).forResult();
					player.draw(2);
				},
				ai: { order: 2, result: { player: 1 } },
			},
					"洞天": {
				mod: {
					globalTo(from, to, distance) {
						return distance + 1;
					},
				},
			},
					"三层": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") > 0 && player.countMark("gu_store") < 3;
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseCard("h", "可将手牌置于武将牌上，每张令手牌上限+1", [1, 3], false)
						.forResult();
					if (result.bool && result.cards && result.cards.length) {
						await player.discard(result.cards);
						player.addMark("gu_store", result.cards.length, true);
					}
				},
				mod: {
					maxHandcard(player, num) {
						return num + player.countMark("gu_store");
					},
				},
			},
					"屋窄": {
				mod: {
					maxHandcard(player, num) {
						
						return num + -1;
					},
				},
			},
					"蜥甲": {
				trigger: { player: "damageBegin3" },
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					let cut = 1;
					if (player.countCards("h") >= player.hp + 1) cut += 1;
					trigger.num = Math.max(0, trigger.num - cut);
				},
				ai: { neg: true },
			},
					"藏身": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 2;
					},
				},
			},
					"屋重": {
				mod: {
					globalTo(from, to, distance) {
						return distance + 1;
					},
				},
			},
					"剑影": {
				mod: {
					attackRange(player, num) {
						return num + 1;
					},
				},
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event) {
					return !!event.card && get.name(event.card) === "sha" && event.player.countCards("e") > 0;
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
			},
					"影击": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageEnd") return false;
					if (!event.num || event.num <= 0) return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"剑罡": {
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
				mod: {
					cardUsable(card, player, num) {
						if (get.name(card) === "sha") return Math.min(num, 1);
					},
				},
			},
					"飞书": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const card = await player.chooseCard("h", "纸鹤：将一张手牌交给一名其他角色，然后你摸一张牌", 1).forResult();
					if (!card.bool) return;
					const result = await player
						.chooseTarget("选择一名其他角色", (c, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await result.targets[0].gain(card.cards, player);
					player.draw();
				},
				ai: { order: 1, result: { player: 1 } },
			},
					"飞剑": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					
					return (
						player.countCards("h") > 0 &&
						game.hasPlayer((current) => current !== player && player.distanceTo(current) <= 2)
					);
				},
				async content(event, trigger, player) {
					const discard = await player.chooseToDiscard("h", "弃置一张手牌", 1).forResult();
					if (!discard.bool) return;
					const result = await player
						.chooseTarget("视为对一名距离2以内的角色使用【杀】", (card, player, target) => {
							return target !== player && player.distanceTo(target) <= 2;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						await player.useCard({ name: "sha" }, result.targets[0], false);
					}
				},
				ai: { order: 3, result: { player: 1 } },
			},
					"破空": {
				mod: {
					attackRange(player, range) {
						return range + 2;
					},
				},
			},
					"鹰翼": {
				mod: {
					globalFrom(from, to, distance) {
						if (from.countMark("gu_winghurt") > 0) return distance;
						return distance + -1;
					},
					globalTo(from, to, distance) {
						if (to.countMark("gu_winghurt") > 0) return distance;
						return distance + 0;
					},
				},
			},
					"俯冲": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					const pick = await player
						.chooseCard({
							position: "h",
							selectCard: 1,
							forced: true,
							prompt: "将一张手牌当【杀】使用（不计入出杀次数）",
						})
						.forResult();
					if (!pick.bool || !pick.cards || !pick.cards.length) return;
					const result = await player
						.chooseTarget({
							forced: true,
							prompt: "选择【杀】的目标",
							filterTarget(card, player, target) {
								return player !== target && player.inRange(target);
							},
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) return;
					await player.useCard({ name: "sha" }, pick.cards, result.targets[0]).set("addCount", false);
				},
				ai: { order: 3, result: { player: 1 } },
			},
					"乘风": {
				trigger: { player: ["damageBegin3", "damageEnd", "phaseBegin"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") {
						return player.countMark("gu_yingyi") > 0 || player.countMark("gu_winghurt") > 0;
					}
					if (name === "damageEnd") {
						return player.countMark("gu_winghurt") < 1;
					}
					if (name && name !== "damageBegin3") return false;
					return player.countMark("gu_yingyi") < 1;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_yingyi", 0, false);
						player.setMark("gu_winghurt", 0, false);
						return;
					}
					if (event.triggername === "damageEnd") {
						player.addMark("gu_winghurt", 1, false);
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					player.addMark("gu_yingyi", 1, false);
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"血肉": {
				trigger: { player: ["damageEnd", "phaseBegin"] },
				filter(event, player, name) {
					if (name === "phaseBegin") return true;
					// 减伤把 num 打到 0 时 damageEnd 照样触发，必须显式排除，否则等于白回一点
					return event.num > 0 && player.getStorage("gu_recover", 0) < 1 && player.isDamaged();
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setStorage("gu_recover", 0);
						return;
					}
					player.setStorage("gu_recover", player.getStorage("gu_recover", 0) + 1);
					player.recover(1);
				},
			},
					"团圆": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current.isDamaged());
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "饭袋：弃一张手牌，令一名已受伤角色回复1点体力", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("令一名已受伤角色回复1点体力", (card, player, target) => {
							return target.isDamaged();
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) result.targets[0].recover();
				},
				ai: { order: 1, result: { player: 1 } },
			},
					"骨肉": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				filter(event, player) {
					return true;
				},
				content(event, trigger, player) {
					player.awakenSkill("骨肉");
					player.gainMaxHp(1);
					player.recover(1);
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"金罡": {
				trigger: { player: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.player || !event.player.isAlive()) return false;
					if (!event.num || event.num <= 0) return false;
					return typeof event.hasNature === 'function' && !event.hasNature();
				},
				async content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					if (player.hasDiscardableCards(player, "he")) {
						const result = await player
							.chooseToDiscard({
								forced: true,
								position: "he",
								selectCard: () => [1, 1],
								// 这里是锁定技的**强制弃牌框**，不是"是否发动"的询问。
								// 用 get.prompt2 会生成"是否发动【花甲】？"当标题，看着像可选，改陈述句。
								prompt: "【" + get.translation(event.skill) + "】须弃置一张牌",
								prompt2: "锁定技：弃一张牌，令此伤害-1",
							})
							.forResult();
						if (!result.cards || !result.cards.length) return;
					}
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"罡气": {
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里；event 是 damage 事件本身（name 为 "damage"）
					if (name && name !== "damageBegin3") return false;
					return typeof event.hasNature === 'function' && event.hasNature("thunder");
				},
				content(event, trigger, player) {
					// 伤害数值挂在 trigger（damage 事件）上
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				forced: true,
				ai: { neg: true },
			},
					"锋锐": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseEnd") return false;
					return player.getHistory("sourceDamage", (evt) => evt.num > 0).length === 0;
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"钢筋": {
				trigger: { player: ["damageBegin3", "damageEnd", "phaseBegin"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") {
						return player.countMark("gu_gangjin") > 0;
					}
					if (name === "damageEnd") {
						return false;
					}
					if (name && name !== "damageBegin3") return false;
					return player.countMark("gu_gangjin") < 1;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_gangjin", 0, false);
						
						return;
					}
					if (event.triggername === "damageEnd") {
						
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					player.addMark("gu_gangjin", 1, false);
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"硬骨": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 1;
					},
				},
			},
					"僵直": {
				mod: {
					globalFrom(from, to, distance) {
						
						return distance + 1;
					},
					globalTo(from, to, distance) {
						
						return distance + 0;
					},
				},
			},
					"玉骨": {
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
					"玉碎": {
				trigger: { player: "damageEnd" },
				filter(event, player) {
					return event.source && event.source !== player && event.source.isAlive();
				},
				forced: true,
				content(event, trigger, player) {
					trigger.source.loseHp(1);
				},
			},
					"温养": {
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
					"飞盾": {
				trigger: { global: "damageBegin3" },
				usable: 1,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.player || event.player === player || !event.player.isAlive()) return false;
					if (event.source === player) return false;
					if (!event.num || event.num <= 0) return false;
					return player.hasDiscardableCards(player, "he");
				},
				check(event, player) {
					if (!event || !event.player) return false;
					if (event.source === player) return false;
					return player.isFriendOf(event.player);
				},
				async content(event, trigger, player) {
					if (!trigger || !trigger.player || trigger.player === player) return;
					if (trigger.source === player) return;
					if (!trigger.num || trigger.num <= 0) return;
					const result = await player
						.chooseToDiscard({
							position: "he",
							selectCard: () => [1, 1],
							prompt: get.prompt2(event.skill),
							prompt2: "弃置一张牌，令" + get.translation(trigger.player) + "受到的此伤害-1",
						})
						.forResult();
					if (!result.cards || !result.cards.length) return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"骨壁": {
				trigger: { player: ["damageBegin3", "damageEnd", "phaseBegin"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") {
						return player.countMark("gu_feigu") > 0;
					}
					if (name === "damageEnd") {
						return false;
					}
					if (name && name !== "damageBegin3") return false;
					return player.countMark("gu_feigu") < 1;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_feigu", 0, false);
						
						return;
					}
					if (event.triggername === "damageEnd") {
						
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					player.addMark("gu_feigu", 1, false);
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"悬盾": {
				mod: {
					globalFrom(from, to, distance) {
						
						return distance + 0;
					},
					globalTo(from, to, distance) {
						
						return distance + 1;
					},
				},
			},
					"寒霜": {
				trigger: { player: "damageEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageEnd") return false;
					if (!event.num || event.num <= 0) return false;
					if (!event.source || event.source === player || !event.source.isAlive()) return false;
					return player.distanceTo(event.source) <= 1;
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageEnd") return;
					trigger.source.damage(1, "nosource", "ice");
				},
			},
					"冰肌": {
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里；event 是 damage 事件本身（name 为 "damage"）
					if (name && name !== "damageBegin3") return false;
					return typeof event.hasNature === 'function' && event.hasNature("ice");
				},
				content(event, trigger, player) {
					// 伤害数值挂在 trigger（damage 事件）上
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				forced: true,
				ai: { neg: true },
			},
					"玉容": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 1;
					},
				},
			},
					"冰晶": {
				trigger: { player: "damageBegin3" },
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					let cut = 1;
					if (player.countCards("h") >= player.hp + 1) cut += 1;
					trigger.num = Math.max(0, trigger.num - cut);
				},
				ai: { neg: true },
			},
					"凝棱": {
				enable: "chooseToUse",
				usable: 1,
				position: "h",
				filterCard() {
					return true;
				},
				selectCard: 1,
				viewAs: { name: "sha", nature: "ice" },
				prompt: "将一张手牌当" + get.translation("ice") + "属性【杀】使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: {
					order: 3,
					result: { player: 1 },
					effect: { player: [1, 2] },
					threaten: 0.8,
				},
			},
					"霜刃": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					
					return (
						player.countCards("h") > 0 &&
						game.hasPlayer((current) => current !== player && player.distanceTo(current) <= 2)
					);
				},
				async content(event, trigger, player) {
					const discard = await player.chooseToDiscard("h", "弃置一张手牌", 1).forResult();
					if (!discard.bool) return;
					const result = await player
						.chooseTarget("视为对一名距离2以内的角色使用【杀】", (card, player, target) => {
							return target !== player && player.distanceTo(target) <= 2;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						await player.useCard({ name: "sha" }, result.targets[0], false);
					}
				},
				ai: { order: 3, result: { player: 1 } },
			},
					"储气": {
				trigger: { global: "gameStart", player: "phaseEnd" },
				forced: true,
				filter(event, player) {
					return player.countMark("gu_qi") < 3;
				},
				content(event, trigger, player) {
					if (event.triggername === "gameStart") {
						player.addMark("gu_qi", 1, false);
						return;
					}
					player.addMark("gu_qi", 1, false);
				},
			},
					"气爆": {
				enable: "phaseUse",
				usable: 1,
				group: ["气爆·力"],
				filter(event, player) {
					return player.countMark("gu_qi") >= 2;
				},
				async content(event, trigger, player) {
					player.removeMark("gu_qi", 2, false);
					player.addMark("gu_burst", 1, false);
					if (!player.hasSkill("气爆·力")) player.addSkill("气爆·力");
				},
				ai: { order: 3, result: { player: 1 } },
			},
					"浮空": {
				mod: {
					globalFrom(from, to, distance) {
						
						return distance + -1;
					},
					globalTo(from, to, distance) {
						
						return distance + 0;
					},
				},
			},
					"气爆·力": {
				trigger: { player: ["useCard", "phaseBegin"], source: "damageBegin3" },
				forced: true,
				silent: true,
				nopop: true,
				filter(event, player, name) {
					if (name === "phaseBegin") return player.countMark("gu_burst") > 0;
					if (name === "useCard") {
						return player.countMark("gu_burst") > 0 && !!event.card && get.name(event.card) === "sha";
					}
					return (
						!!player.getStorage("gu_burst_card") &&
						!!event.card &&
						event.card === player.getStorage("gu_burst_card")
					);
				},
				async content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_burst", 0, false);
						player.setStorage("gu_burst_card", null);
						return;
					}
					if (event.triggername === "useCard") {
						player.setMark("gu_burst", 0, false);
						player.setStorage("gu_burst_card", trigger.card);
						return;
					}
					player.setStorage("gu_burst_card", null);
					trigger.num += 2;
				},
			},
					"续寿": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				init(player) {
					player.addSkill("续寿" + "_mod");
				},
				filter(event, player) {
					return !player.awakenedSkills.includes("续寿");
				},
				content(event, trigger, player) {
					player.awakenSkill("续寿");
					player.gainMaxHp(3);
					player.recover(3);
					player.addMark("gu_life", 1, false);
					// 寿元层数直接决定手牌上限 -2 是否生效，必须可见
					// 标记伪技能叫"寿元层"：原名"寿元"会和本技能名撞，把技能整个覆盖（见 build.mjs markSkills）
					player.markSkill("寿元层");
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"龟息": {
				trigger: { player: ["damageEnd", "phaseBegin"] },
				filter(event, player, name) {
					if (name === "phaseBegin") return true;
					// 减伤把 num 打到 0 时 damageEnd 照样触发，必须显式排除，否则等于白回一点
					return event.num > 0 && player.getStorage("gu_recover", 0) < 1 && player.isDamaged();
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setStorage("gu_recover", 0);
						return;
					}
					player.setStorage("gu_recover", player.getStorage("gu_recover", 0) + 1);
					player.recover(1);
				},
			},
					"长眠": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseEnd") return false;
					return player.getHistory("sourceDamage", (evt) => evt.num > 0).length === 0;
				},
				content(event, trigger, player) {
					if (player.hp < player.maxHp) player.recover();
				},
			},
					"续寿_mod": {
				charlotte: true,
				mod: {
					maxHandcard(player, num) {
						return num - (player.awakenedSkills.includes("续寿") ? 2 : 0);
					},
				},
			},
					"银舍": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "metal",
				filter(event, player) {
					return !player.awakenedSkills.includes("银舍");
				},
				content(event, trigger, player) {
					player.awakenSkill("银舍");
					player.gainMaxHp(2);
					player.recover(2);
					player.addMark("gu_relic", 1, false);
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"银辉": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("he") > 0 && player.isDamaged();
				},
				async content(event, trigger, player) {
					const result = await player.chooseToDiscard("he", "弃置一张牌，然后回复1点体力", 1).forResult();
					if (result.bool) player.recover();
				},
				ai: { order: 4, result: { player: 1 } },
			},
					"净障": {
				trigger: { player: ["damageEnd", "phaseBegin"] },
				filter(event, player, name) {
					if (name === "phaseBegin") return true;
					// 减伤把 num 打到 0 时 damageEnd 照样触发，必须显式排除，否则等于白回一点
					return event.num > 0 && player.getStorage("gu_recover", 0) < 1 && player.isDamaged();
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setStorage("gu_recover", 0);
						return;
					}
					player.setStorage("gu_recover", player.getStorage("gu_recover", 0) + 1);
					player.recover(1);
				},
			},
					"花藏": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") > 0 && player.countMark("gu_store") < 2;
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseCard("h", "可将手牌置于武将牌上，每张令手牌上限+1", [1, 2], false)
						.forResult();
					if (result.bool && result.cards && result.cards.length) {
						await player.discard(result.cards);
						player.addMark("gu_store", result.cards.length, true);
					}
				},
				mod: {
					maxHandcard(player, num) {
						return num + player.countMark("gu_store");
					},
				},
			},
					"花甲": {
				trigger: { player: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.player || !event.player.isAlive()) return false;
					if (!event.num || event.num <= 0) return false;
					return typeof event.hasNature === 'function' && !event.hasNature();
				},
				async content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					if (player.hasDiscardableCards(player, "he")) {
						const result = await player
							.chooseToDiscard({
								forced: true,
								position: "he",
								selectCard: () => [1, 1],
								// 这里是锁定技的**强制弃牌框**，不是"是否发动"的询问。
								// 用 get.prompt2 会生成"是否发动【花甲】？"当标题，看着像可选，改陈述句。
								prompt: "【" + get.translation(event.skill) + "】须弃置一张牌",
								prompt2: "锁定技：弃一张牌，令此伤害-1",
							})
							.forResult();
						if (!result.cards || !result.cards.length) return;
					}
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"花开": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") < player.getHandcardLimit();
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"含苞": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player) {
					return player.countMark("gu_leaf") < 3;
				},
				content(event, trigger, player) {
					player.addMark("gu_leaf", 1, false);
				},
			},
					"绽放": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return (
						player.countMark("gu_leaf") > 0 && game.hasPlayer((current) => current.hp < current.maxHp)
					);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("移去一个「叶」，令一名角色回复1点体力", (card, player, target) => {
							return target.hp < target.maxHp;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					player.removeMark("gu_leaf", 1, false);
					result.targets[0].recover(1);
				},
				ai: { order: 4, result: { player: 2 } },
			},
					"花期": {
				trigger: { player: ["phaseUseBegin", "useCard"], source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseUseBegin") return true;
					if (name === "useCard") {
						return player.countMark("gu_burst") > 0 && !!event.card && get.name(event.card) === "sha";
					}
					return !!player.getStorage("gu_burst_card") && !!event.card && event.card === player.getStorage("gu_burst_card");
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseUseBegin") {
						player.setMark("gu_burst", 1, false);
						player.setStorage("gu_burst_card", null);
						return;
					}
					if (event.triggername === "useCard") {
						player.setMark("gu_burst", 0, false);
						player.setStorage("gu_burst_card", trigger.card);
						return;
					}
					player.setStorage("gu_burst_card", null);
					trigger.num += 2;
				},
			},
					"人药": {
				trigger: { source: "damageEnd", player: "phaseBegin" },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") return player.countMark("gu_stealhp") > 0;
					if (name && name !== "damageEnd") return false;
					return event.num > 0 && player.countMark("gu_stealhp") < 1 && player.hp < player.maxHp;
				},
				content(event, trigger, player) {
					// 阶段名在 event.triggername；trigger 是 damage / phaseBegin 事件
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_stealhp", 0, false);
						return;
					}
					if (event.triggername !== "damageEnd") return;
					player.addMark("gu_stealhp", 1, false);
					player.recover(1);
				},
			},
					"药引": {
				trigger: { source: "damageEnd" },
				filter(event, player) {
					return event.player && event.player.isAlive() && event.num > 0;
				},
				forced: true,
				content(event, trigger, player) {
					trigger.player.loseHp(1);
				},
			},
					"采药": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return (
						player.countCards("h") > 0 &&
						game.hasPlayer((current) => current !== player && current.countCards("h") > 0)
					);
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "弃置一张手牌，夺取一名角色的一张手牌", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("夺取一名其他角色的一张随机手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					const cards = target.getCards("h");
					if (!cards.length) return;
					const card = cards[Math.floor(Math.random() * cards.length)];
					await player.gain(card, target, "give");
				},
				ai: { order: 3, result: { player: 2 } },
			},
					"丹火": {
				enable: "chooseToUse",
				usable: 1,
				position: "h",
				filterCard() {
					return true;
				},
				selectCard: 1,
				viewAs: { name: "sha", nature: "fire" },
				prompt: "将一张手牌当" + get.translation("fire") + "属性【杀】使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: {
					order: 3,
					result: { player: 1 },
					effect: { player: [1, 2] },
					threaten: 0.8,
				},
			},
					"炼丹": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return true;
				},
				async content(event, trigger, player) {
					
					player.draw(2);
				},
				ai: { order: 2, result: { player: 1 } },
			},
					"火毒": {
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
				forced: true,
			},
					"骨刺": {
				mod: {
					attackRange(player, num) {
						return num + 1;
					},
				},
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event) {
					return !!event.card && get.name(event.card) === "sha" && event.player.countCards("e") > 0;
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 0;
				},
			},
					"穿刺": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					return !!event.card && get.name(event.card) === "sha" && event.num > 0 && event.player.countCards("h") > player.countCards("h");
				},
				async content(event, trigger, player) {
					// 必须带 filterOk：否则命中 content.js 的 directFilter 捷径，directh 为真时直接 randomGets(1)
					// 随机抽走一张，玩家看不到选择框（强制 but 可选，靠 filterOk 恒真保证不可取消）
					await player.discardPlayerCard({ target: trigger.player, position: "h", forced: true, filterOk: () => true });
				},
			},
					"骨脆": {
				trigger: { player: "damageBegin3" },
				forced: true,
				content(event, trigger, player) {
					// content 的 event 是技能事件（阶段名看 event.triggername），伤害数值在 trigger 上
					if (!trigger || event.triggername !== "damageBegin3") return;
					if (typeof trigger.hasNature !== "function" || trigger.hasNature()) trigger.num = Math.max(0, trigger.num - -1);
					else trigger.num += 0;
				},
			},
					"蝎钩": {
				trigger: { source: "damageEnd", global: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name === "damageEnd") return event.num > 0;
					if (name && name !== "phaseEnd") return false;
					return !!event.player && event.player.hasMark("gu_poison") && event.player.countMark("gu_poison") >= 2;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "damageEnd") {
						trigger.player.addMark("gu_poison", 1, false);
						// 毒是双方都要盯着的公开资源，不画图标玩家根本数不清层数
						trigger.player.markSkill("毒");
						return;
					}
					if (event.triggername !== "phaseEnd") return;
					const target = trigger.player;
					if (!target) return;
					target.setMark("gu_poison", 0, false);
					target.unmarkSkill("毒");
					// 免疫走官方技能标签：任何 ai.guPoisonImmune === true 的技能都能扛下这次结算
					// （实测 trigger: { player: "loseHp" } 收不到 player.loseHp() 造的事件，filter 一次都不会被调用）
					if (target.hasSkillTag("guPoisonImmune")) {
						game.log(target, "以毒抗抵下了「毒」");
						return;
					}
					target.loseHp(1);
				},
			},
					"尾刺": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const pay = await player.chooseToDiscard("h", "弃置一张手牌，令一名角色获得一个「毒」", 1).forResult();
					if (!pay.bool) return;
					const result = await player
						.chooseTarget("令一名角色获得一个「毒」标记", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						result.targets[0].addMark("gu_poison", 1, false);
					}
				},
				ai: { order: 4, result: { player: 1 } },
			},
					"毒抗": {
				locked: true,
				ai: { guPoisonImmune: true },
			},
					"雷翼": {
				mod: {
					attackRange(player, range) {
						return range + 9;
					},
				},
			},
					"雷鸣": {
				enable: "chooseToUse",
				usable: 2,
				position: "h",
				filterCard() {
					return true;
				},
				selectCard: 1,
				viewAs: { name: "sha", nature: "thunder" },
				prompt: "将一张手牌当" + get.translation("thunder") + "属性【杀】使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: {
					order: 3,
					result: { player: 1 },
					effect: { player: [1, 2] },
					threaten: 0.8,
				},
			},
					"翼脆": {
						trigger: {
							player: ["damageBegin3", "damageEnd"],
						},
						forced: true,
						filter: function filter(event, player, name) {
						if (name === "damageBegin3") {
							return typeof event.hasNature === "function" && event.hasNature("thunder");
						}
						if (name === "damageEnd") {
							return event.num > 0 && typeof event.hasNature === "function" && event.hasNature("thunder");
						}
						return false;
					},
						content: function content(event, trigger, player) {
						if (event.triggername === "damageBegin3") {
							trigger.num += 1;
							return;
						}
						player.draw(2);
					},
					},
					"火爪": {
				enable: "chooseToUse",
				usable: 1,
				position: "h",
				filterCard() {
					return true;
				},
				selectCard: 1,
				viewAs: { name: "sha", nature: "fire" },
				prompt: "将一张手牌当" + get.translation("fire") + "属性【杀】使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: {
					order: 3,
					result: { player: 1 },
					effect: { player: [1, 2] },
					threaten: 0.8,
				},
			},
					"灼烧": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					return !!event.card && get.name(event.card) === "sha" && event.num > 0 && event.player.countCards("h") > player.countCards("h");
				},
				async content(event, trigger, player) {
					// 必须带 filterOk：否则命中 content.js 的 directFilter 捷径，directh 为真时直接 randomGets(1)
					// 随机抽走一张，玩家看不到选择框（强制 but 可选，靠 filterOk 恒真保证不可取消）
					await player.discardPlayerCard({ target: trigger.player, position: "h", forced: true, filterOk: () => true });
				},
			},
					"爪钝": {
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					if (player.countCards("h") === 0) {
						trigger.num += -1;
						return;
					}
					trigger.num += 0;
				},
				forced: true,
			},
					"血月": {
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
				forced: true,
			},
					"流血": {
				trigger: { source: "damageEnd", global: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name === "damageEnd") return event.num > 0;
					if (name && name !== "phaseEnd") return false;
					return !!event.player && event.player.hasMark("gu_poison") && event.player.countMark("gu_poison") >= 2;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "damageEnd") {
						trigger.player.addMark("gu_poison", 1, false);
						// 毒是双方都要盯着的公开资源，不画图标玩家根本数不清层数
						trigger.player.markSkill("毒");
						return;
					}
					if (event.triggername !== "phaseEnd") return;
					const target = trigger.player;
					if (!target) return;
					target.setMark("gu_poison", 0, false);
					target.unmarkSkill("毒");
					// 免疫走官方技能标签：任何 ai.guPoisonImmune === true 的技能都能扛下这次结算
					// （实测 trigger: { player: "loseHp" } 收不到 player.loseHp() 造的事件，filter 一次都不会被调用）
					if (target.hasSkillTag("guPoisonImmune")) {
						game.log(target, "以毒抗抵下了「毒」");
						return;
					}
					target.loseHp(1);
				},
			},
					"渗血": {
				trigger: { player: "phaseBegin" },
				forced: true,
				filter(event, player) {
					return player.hp > 1;
				},
				async content(event, trigger, player) {
					await player.loseHp(1);
				},
			},
					"横冲": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.isAlive() && player.distanceTo(current) <= 1);
				},
				async content(event, trigger, player) {
					const targets = game.filterPlayer((current) => current !== player && current.isAlive() && player.distanceTo(current) <= 1);
					for (const target of targets) {
						await target.damage(1, undefined, player);
					}
					player.addMark("gu_chong", 1, false);
				},
				ai: { order: 3, result: { player: 1 } },
			},
					"侧击": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					return !!event.card && get.name(event.card) === "sha" && event.num > 0 && event.player.countCards("h") > player.countCards("h");
				},
				async content(event, trigger, player) {
					// 必须带 filterOk：否则命中 content.js 的 directFilter 捷径，directh 为真时直接 randomGets(1)
					// 随机抽走一张，玩家看不到选择框（强制 but 可选，靠 filterOk 恒真保证不可取消）
					await player.discardPlayerCard({ target: trigger.player, position: "h", forced: true, filterOk: () => true });
				},
			},
					"横尽": {
				mod: {
					maxHandcard(player, num) {
						return player.countMark("gu_chong") > 0 ? num + -1 : num;
					},
				},
				trigger: { player: "phaseAfter" },
				forced: true,
				silent: true,
				nopop: true,
				filter(event, player) {
					if (!event.player || event.player !== player) return false;
					return player.countMark("gu_chong") > 0;
				},
				content(event, trigger, player) {
					player.setMark("gu_chong", 0, false);
				},
			},
					"炸雷": {
				enable: "chooseToUse",
				usable: 1,
				position: "h",
				filterCard() {
					return true;
				},
				selectCard: 1,
				viewAs: { name: "sha", nature: "thunder" },
				prompt: "将一张手牌当" + get.translation("thunder") + "属性【杀】使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: {
					order: 3,
					result: { player: 1 },
					effect: { player: [1, 2] },
					threaten: 0.8,
				},
			},
					"爆裂": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					if (!event.card || get.name(event.card) !== "sha" || event.num <= 0) return false;
					return game.hasPlayer(
						(current) => current !== player && current !== event.player && current.isAlive() && event.player.distanceTo(current) <= 1
					);
				},
				async content(event, trigger, player) {
					const targets = game.filterPlayer(
						(current) => current !== player && current !== trigger.player && current.isAlive() && trigger.player.distanceTo(current) <= 1
					);
					for (const target of targets) {
						await target.damage(1, "thunder", player);
					}
				},
			},
					"余震": {
				trigger: { player: "useCard" },
				forced: true,
				filter(event, player) {
					return !!event.card && get.name(event.card) === "sha";
				},
				async content(event, trigger, player) {
					await player.loseHp(1);
				},
			},
					"血蝠": {
				trigger: { source: "damageEnd", player: "phaseBegin" },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") return player.countMark("gu_stealhp") > 0;
					if (name && name !== "damageEnd") return false;
					return event.num > 0 && player.countMark("gu_stealhp") < 1 && player.hp < player.maxHp;
				},
				content(event, trigger, player) {
					// 阶段名在 event.triggername；trigger 是 damage / phaseBegin 事件
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_stealhp", 0, false);
						return;
					}
					if (event.triggername !== "damageEnd") return;
					player.addMark("gu_stealhp", 1, false);
					player.recover(1);
				},
			},
					"蝠群": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.isAlive() && player.distanceTo(current) <= 1);
				},
				async content(event, trigger, player) {
					const targets = game.filterPlayer((current) => current !== player && current.isAlive() && player.distanceTo(current) <= 1);
					for (const target of targets) {
						await target.damage(1, undefined, player);
					}
					
				},
				ai: { order: 3, result: { player: 1 } },
			},
					"孤雄": {
				trigger: { player: "gameStart", source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name === "gameStart") return true;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "gameStart") {
						player.loseMaxHp(1);
						return;
					}
					trigger.num += 1;
				},
			},
					"直撞": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					if (player.getCardUsable("sha") <= 0) return false;
					return (
						player.countCards("h") > 0 &&
						game.hasPlayer((current) => current !== player && player.distanceTo(current) <= 2)
					);
				},
				async content(event, trigger, player) {
					const discard = await player.chooseToDiscard("h", "弃置一张手牌", 1).forResult();
					if (!discard.bool) return;
					const result = await player
						.chooseTarget("视为对一名距离2以内的角色使用【杀】", (card, player, target) => {
							return target !== player && player.distanceTo(target) <= 2;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						await player.useCard({ name: "sha" }, result.targets[0], false);
					}
				},
				ai: { order: 3, result: { player: 1 } },
			},
					"冲势": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					return (
						!!event.card &&
						get.name(event.card) === "sha" &&
						event.num > 0 &&
						event.player.isAlive() &&
						!event.player.isTurnedOver()
					);
				},
				async content(event, trigger, player) {
					await trigger.player.turnOver();
				},
			},
					"受阻": {
				mod: {
					attackRange(player, num) {
						return num + 0;
					},
				},
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event) {
					return !!event.card && get.name(event.card) === "sha" && event.player.countCards("e") > 0;
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += -1;
				},
			},
					"电眼": {
				trigger: { player: "phaseZhunbeiBegin" },
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("观看一名其他角色的一张随机手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					const cards = target.getCards("h");
					if (!cards.length) return;
					const card = cards[Math.floor(Math.random() * cards.length)];
					await player.viewCards("电眼：" + get.translation(target) + " 的一张随机手牌", [card]);
				},
			},
					"电光": {
				enable: "chooseToUse",
				usable: 1,
				position: "h",
				filterCard() {
					return true;
				},
				selectCard: 1,
				viewAs: { name: "sha", nature: "thunder" },
				prompt: "将一张手牌当" + get.translation("thunder") + "属性【杀】使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: {
					order: 3,
					result: { player: 1 },
					effect: { player: [1, 2] },
					threaten: 0.8,
				},
			},
					"目眩": {
				trigger: { source: "damageEnd" },
				filter(event, player, name) {
					if (name && name !== "damageEnd") return false;
					if (!event.num || event.num <= 0) return false;
					if (typeof event.hasNature !== "function" || !event.hasNature("thunder")) return false;
					return !!event.player && event.player !== player && event.player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					const target = trigger.player;
					if (!target || target.countCards("h") === 0) return;
					if (typeof game.log === "function") game.log(player, "观看了", target, "的一张手牌");
					const cards = target.getCards("h");
					const card = cards[Math.floor(Math.random() * cards.length)];
					if (player !== game.me) return;
					if (typeof game.addCardKnower === "function") game.addCardKnower([card], player);
					const dialog = ui.create.dialog(get.translation(target) + " 的一张随机手牌", [card]);
					await new Promise((resolve) => {
						setTimeout(resolve, typeof _status !== "undefined" && _status.auto ? 700 : 2400);
					});
					try {
						dialog.close();
					} catch (error) {}
				},
			},
					"目击": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("观看一名其他角色的手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						await player.viewHandcards(result.targets[0]);
						return;
					}
					// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
					const stat = player.stat && player.stat[player.stat.length - 1];
					const key2 = event.skill;
					if (stat && stat.skill && typeof stat.skill[key2] === "number") {
						if (stat.skill[key2] > 1) stat.skill[key2] -= 1;
						else delete stat.skill[key2];
					}
				},
				ai: { order: 1, result: { player: 0.5 } },
			},
					"洞悉": {
				trigger: { player: ["phaseBegin"], target: ["useCardToTargeted"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") return player.countMark("gu_trickview") > 0;
					if (name && name !== "useCardToTargeted") return false;
					if (!event.card || !event.player || event.player === player) return false;
					if (get.type(event.card) !== "trick") return false;
					if (player.countMark("gu_trickview") > 0) return false;
					return event.player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_trickview", 0, false);
						return;
					}
					const src = trigger.player;
					if (!src || src.countCards("h") === 0) return;
					player.addMark("gu_trickview", 1, false);
					if (typeof game.log === "function") game.log(player, "观看了", src, "的一张手牌");
					const cards = src.getCards("h");
					const card = cards[Math.floor(Math.random() * cards.length)];
					// 不走 player.viewCards：它内部靠 ui.create.confirm 等玩家点确定，
					// 在 useCardToTargeted 这种牌处理中途拿不到控制条，按钮不出现、事件还会挂住。
					// 这里自己开对话框，按固定时长停住，谁也顶不掉。
					if (player !== game.me) return;
					if (typeof game.addCardKnower === "function") game.addCardKnower([card], player);
					const dialog = ui.create.dialog(get.translation(src) + " 的一张随机手牌", [card]);
					await new Promise((resolve) => {
						setTimeout(resolve, typeof _status !== "undefined" && _status.auto ? 700 : 2400);
					});
					try {
						dialog.close();
					} catch (error) {}
				},
			},
					"明察": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseEnd") return false;
					return player.getHistory("sourceDamage", (evt) => evt.num > 0).length === 0;
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"鹤讯": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("令一名其他角色摸1张牌", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						result.targets[0].draw(1);
					}
				},
				ai: { order: 1, result: { player: 0.5 } },
			},
					"驿传": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const card = await player.chooseCard("h", "驿传：将一张手牌交给一名其他角色，然后你摸一张牌", 1).forResult();
					if (!card.bool) return;
					const result = await player
						.chooseTarget("选择一名其他角色", (c, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await result.targets[0].gain(card.cards, player);
					player.draw();
				},
				ai: { order: 1, result: { player: 1 } },
			},
					"纸薄": {
				mod: {
					maxHandcard(player, num) {
						
						return num + -1;
					},
				},
			},
					"元老": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const card = await player.chooseCard("h", "元老：交给一名其他角色一张手牌，然后其摸一张牌", 1).forResult();
					if (!card.bool || !card.cards || !card.cards.length) return;
					const result = await player
						.chooseTarget("选择一名其他角色", (c, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await result.targets[0].gain(card.cards, player);
					result.targets[0].draw(1);
				},
				ai: { order: 1, result: { player: 0.8 } },
			},
					"训诫": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("训诫：令一名角色本回合不能使用【杀】", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					target.addTempSkill("训诫·禁杀", { player: "phaseAfter" });
					
				},
				ai: { order: 2, result: { player: 0.5 } },
			},
					"倚老": {
						mod: {
							maxHandcard: function maxHandcard(player, num) {
							return num + 2;
						},
						},
						trigger: {
							source: "damageBegin3",
						},
						forced: true,
						filter: function filter(event, player, name) {
						if (name && name !== "damageBegin3") return false;
						return !!event.card && get.name(event.card) === "sha";
					},
						content: function content(event, trigger, player) {
						if (!trigger || event.triggername !== "damageBegin3") return;
						trigger.num -= 1;
					},
					},
					"训诫·禁杀": {
				mod: {
					cardEnabled2(card) {
						if (get.name(card) === "sha") return false;
					},
					cardUsable(card, player, num) {
						if (get.name(card) === "sha") return 0;
					},
				},
			},
					"琴音": {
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
					"乱心": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("乱心：令一名角色本回合不能使用锦囊牌", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					target.addTempSkill("乱心·禁锦", { player: "phaseAfter" });
					
				},
				ai: { order: 2, result: { player: 0.5 } },
			},
					"绕梁": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseEnd") return false;
					return player.getHistory("sourceDamage", (evt) => evt.num > 0).length === 0;
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"乱心·禁锦": {
				mod: {
					cardEnabled2(card) {
						if (get.type2(card) === "trick") return false;
					},
				},
			},
					"冰棺": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("冰棺：令一名角色翻面", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					await target.turnOver();
					target.draw(0);
				},
				ai: { order: 4, result: { player: 1 } },
			},
					"蓝鸟": {
				enable: "chooseToUse",
				usable: 1,
				position: "h",
				filterCard() {
					return true;
				},
				selectCard: 1,
				viewAs: { name: "sha", nature: "ice" },
				prompt: "将一张手牌当" + get.translation("ice") + "属性【杀】使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: {
					order: 3,
					result: { player: 1 },
					effect: { player: [1, 2] },
					threaten: 0.8,
				},
			},
					"棺封": {
				trigger: { source: "damageEnd", global: ["phaseBeforeStart", "phaseAfter"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBeforeStart") {
						const target = event.player;
						return !!target && target !== player && target.countMark("gu_freeze") > 0 && target.isTurnedOver();
					}
					if (name === "phaseAfter") {
						const target = event.player;
						return !!target && target !== player && target.countMark("gu_freeze") > 0;
					}
					if (name && name !== "damageEnd") return false;
					if (!event.num || event.num <= 0) return false;
					if (typeof event.hasNature !== "function" || !event.hasNature("ice")) return false;
					return !!event.player && event.player !== player && event.player.isAlive();
				},
				content(event, trigger, player) {
					if (event.triggername === "phaseBeforeStart") {
						const target = trigger.player;
						if (target.skipList && typeof target.skipList.includes === "function" && target.skipList.includes("phaseUse")) {
							target.skipList.remove("phaseUse");
						}
						target.setMark("gu_freeze", 0);
						return;
					}
					if (event.triggername === "phaseAfter") {
						trigger.player.setMark("gu_freeze", 0);
						return;
					}
					if (!trigger || event.triggername !== "damageEnd") return;
					trigger.player.setMark("gu_freeze", 1);
					trigger.player.skip("phaseUse");
				},
			},
					"壮魂": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return player.hp < player.maxHp;
				},
				async content(event, trigger, player) {
					player.recover(1);
					player.draw(1);
				},
				ai: { order: 3, result: { player: 1.5 } },
			},
					"胆魄": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return !player.hasSkill("胆魄·护");
				},
				async content(event, trigger, player) {
					player.addTempSkill("胆魄·护", { player: "phaseAfter" });
					game.log(player, "发动了", "#g" + "胆魄");
				},
				ai: { order: 3, result: { player: 1 } },
			},
					"一瞬": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				filter(event, player, name) {
					if (name) return false;
					return true;
				},
				async content(event, trigger, player) {
					player.awakenSkill("一瞬");
					player.addTempSkill("一瞬·胀", { player: "phaseAfter" });
				},
				ai: { order: 4, result: { player: 1 } },
			},
					"胆魄·护": {
				mod: {
					targetEnabled(card) {
						if (get.name(card) === "sha") return false;
					},
				},
			},
					"一瞬·胀": {
				mod: {
					maxHandcard(player, num) {
						return num + 3;
					},
				},
			},
					"无信": {
				trigger: { target: "useCardToTargeted" },
				filter(event, player, name) {
					if (name && name !== "useCardToTargeted") return false;
					if (!event.card) return false;
					if (event.player === player) return false;
					return get.type2(event.card) === "trick";
				},
				async content(event, trigger, player) {
					const result = await player.judge().forResult();
					if (!result.bool) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const c = result.color || (result.card ? get.color(result.card) : null);
					if (c !== "black") return;
					const evt = trigger && typeof trigger.getParent === "function" ? trigger.getParent() : null;
					if (evt && evt.excluded && typeof evt.excluded.add === "function") {
						evt.excluded.add(player);
						game.log(player, "以", "#g无信", "将", evt.card || trigger.card, "挡开");
					}
				},
				ai: { neg: true },
			},
					"食言": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("食言：令一名角色本回合不能使用锦囊牌", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					target.addTempSkill("食言·禁锦", { player: "phaseAfter" });
					player.addMark("gu_syan", 1, false);
				},
				ai: { order: 2, result: { player: 0.5 } },
			},
					"信尽": {
				trigger: { player: "phaseAfter" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseAfter") return false;
					return player.countMark("gu_syan") > 0;
				},
				async content(event, trigger, player) {
					player.setMark("gu_syan", 0, false);
					if (player.countCards("h") === 0) return;
					await player.chooseToDiscard("h", 1, true).forResult();
				},
			},
					"食言·禁锦": {
				mod: {
					cardEnabled2(card) {
						if (get.type2(card) === "trick") return false;
					},
				},
			},
					"草傀": {
				trigger: { player: "phaseBegin" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseBegin") return false;
					return player.countMark("gu_kui") < 1;
				},
				content(event, trigger, player) {
					player.addMark("gu_kui", 1, false);
					// 傀是核心资源，必须画图标：addMark 内部只调 markSkill(gu_kui)，
					// 而 lib.skill 里没有 gu_kui 这个键，图标永远画不出来（实机表现就是"看不到傀"）。
					player.markSkill("傀");
				},
			},
					"替死": {
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.num || event.num <= 0) return false;
					return player.countMark("gu_kui") > 0;
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseBool("替死：移去一个「傀」，令此伤害 -" + 2 + "？")
						.set("choice", trigger.num >= 2 || player.hp <= trigger.num)
						.forResult();
					if (!result.bool) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					player.removeMark("gu_kui", 1, false);
					// 层数归零要把图标撤掉，否则会一直挂着一个"傀2"的死图标
					player.countMark("gu_kui") > 0 ? player.markSkill("傀") : player.unmarkSkill("傀");
					trigger.num = Math.max(0, trigger.num - 2);
				},
				ai: { neg: true },
			},
					"枯草": {
				trigger: { player: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.num || event.num <= 0) return false;
					return player.countMark("gu_kui") === 0;
				},
				content(event, trigger, player) {
					trigger.num += 1;
				},
				ai: { neg: true },
			},
					"鬼叫": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event) {
					return event.num > 0 && event.player.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					await player.discardPlayerCard({ target: trigger.player, position: "he", forced: true, filterOk: () => true });
				},
			},
					"惊魂": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("惊魂：令一名角色本回合不能使用【杀】", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					target.addTempSkill("惊魂·禁杀", { player: "phaseAfter" });
					player.addMark("gu_hui", 1, false);
				},
				ai: { order: 2, result: { player: 0.5 } },
			},
					"回声": {
				trigger: { player: "phaseAfter" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseAfter") return false;
					return player.countMark("gu_hui") > 0;
				},
				async content(event, trigger, player) {
					player.setMark("gu_hui", 0, false);
					if (player.countCards("h") === 0) return;
					await player.chooseToDiscard("h", 1, true).forResult();
				},
			},
					"惊魂·禁杀": {
				mod: {
					cardEnabled2(card) {
						if (get.name(card) === "sha") return false;
					},
					cardUsable(card, player, num) {
						if (get.name(card) === "sha") return 0;
					},
				},
			},
					"人兽": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") >= 2;
				},
				async content(event, trigger, player) {
					await player.chooseToDiscard("h", 2, true).forResult();
					player.draw(3);
				},
				ai: { order: 2, result: { player: 1 } },
			},
					"葬生": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "fire",
				filter(event, player, name) {
					if (name) return false;
					return player.maxHp > 1;
				},
				async content(event, trigger, player) {
					player.awakenSkill("葬生");
					await player.loseMaxHp(1);
					player.addTempSkill("葬生·力", { player: "phaseAfter" });
					player.addMark("gu_zangsheng", 1, false);
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"反噬": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseEnd") return false;
					return player.countMark("gu_zangsheng") > 0;
				},
				content(event, trigger, player) {
					player.removeMark("gu_zangsheng", player.countMark("gu_zangsheng"));
					player.loseHp(1);
				},
				ai: { neg: true },
			},
					"葬生·力": {
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					trigger.num += 3;
				},
				ai: { neg: true },
			},
					"赴死": {
						enable: "phaseUse",
						usable: 1,
						filter: function filter(event, player) {
						return player.hp > 1;
					},
						content: async function content(event, trigger, player) {
						await player.loseHp(1);
						player.addTempSkill("赴死·力", { player: "phaseAfter" });
						game.log(player, "发动了", "#g赴死");
					},
						ai: {
							order: 6,
							result: {
								player: 2,
							},
						},
					},
					"一击": {
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 1;
				},
				forced: true,
			},
					"嗜血": {
				trigger: { source: "damageEnd", player: "phaseBegin" },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") return player.countMark("gu_stealhp") > 0;
					if (name && name !== "damageEnd") return false;
					return event.num > 0 && player.countMark("gu_stealhp") < 1 && player.hp < player.maxHp;
				},
				content(event, trigger, player) {
					// 阶段名在 event.triggername；trigger 是 damage / phaseBegin 事件
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_stealhp", 0, false);
						return;
					}
					if (event.triggername !== "damageEnd") return;
					player.addMark("gu_stealhp", 1, false);
					player.recover(1);
				},
			},
					"余勇": {
				trigger: { player: "phaseEnd" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "phaseEnd") return false;
					return player.getHistory("sourceDamage", (evt) => evt.num > 0).length === 0;
				},
				content(event, trigger, player) {
					player.draw(1);
				},
			},
					"赴死·力": {
				trigger: { source: "damageBegin3" },
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num += 3;
				},
				forced: true,
			},
					"苦力": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") < player.getHandcardLimit();
				},
				content(event, trigger, player) {
					player.draw(2);
				},
			},
					"绵长": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 2;
					},
				},
			},
					"耐战": {
				trigger: { player: ["damageEnd", "phaseBegin"] },
				filter(event, player, name) {
					if (name === "phaseBegin") return true;
					// 减伤把 num 打到 0 时 damageEnd 照样触发，必须显式排除，否则等于白回一点
					return event.num > 0 && player.getStorage("gu_recover", 0) < 1 && player.isDamaged();
				},
				forced: true,
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setStorage("gu_recover", 0);
						return;
					}
					player.setStorage("gu_recover", player.getStorage("gu_recover", 0) + 1);
					player.recover(1);
				},
			},
					"死磕": {
				trigger: { player: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name && name !== "damageBegin3") return false;
					if (!event.player || !event.player.isAlive()) return false;
					if (!event.num || event.num <= 0) return false;
					return typeof event.hasNature === 'function' && !event.hasNature();
				},
				async content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					if (player.hasDiscardableCards(player, "he")) {
						const result = await player
							.chooseToDiscard({
								forced: true,
								position: "he",
								selectCard: () => [1, 1],
								// 这里是锁定技的**强制弃牌框**，不是"是否发动"的询问。
								// 用 get.prompt2 会生成"是否发动【花甲】？"当标题，看着像可选，改陈述句。
								prompt: "【" + get.translation(event.skill) + "】须弃置一张牌",
								prompt2: "锁定技：弃一张牌，令此伤害-1",
							})
							.forResult();
						if (!result.cards || !result.cards.length) return;
					}
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"洗练": {
				trigger: { source: ["damageBegin3", "damageEnd"], player: "phaseBegin" },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") return player.countMark("gu_grow_turn") > 0;
					if (!event.card || get.name(event.card) !== "sha") return false;
					if (name === "damageEnd") return event.num > 0 && player.countMark("gu_grow") < 4 && player.countMark("gu_grow_turn") < 1;
					if (name && name !== "damageBegin3") return false;
					return true;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_grow_turn", 0, false);
						return;
					}
					if (event.triggername === "damageEnd") {
						player.addMark("gu_grow", 1, false);
						player.addMark("gu_grow_turn", 1, false);
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					trigger.num += 1 + player.countMark("gu_grow");
				},
			},
					"血颅": {
						enable: "phaseUse",
						usable: 1,
						filter: function filter(event, player) {
						return player.getFriends().some(function (friend) {
							return friend.countCards("hej") > 0;
						});
					},
						content: async function content(event, trigger, player) {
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
						ai: {
							order: 3,
							result: {
								player: 1,
							},
						},
					},
					"血亲": {
						trigger: {
							global: "die",
						},
						forced: true,
						filter: function filter(event, player) {
						if (event.player === player) return false;
						return player.getFriends(null, true).includes(event.player);
					},
						content: function content(event, trigger, player) {
						player.gainMaxHp(trigger.player.maxHp);
						game.log(player, "发动了", "#g血亲");
					},
					},
					"颅骨": {
				trigger: { player: ["damageBegin3", "damageEnd", "phaseBegin"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") {
						return player.countMark("gu_armor") > 0;
					}
					if (name === "damageEnd") {
						return false;
					}
					if (name && name !== "damageBegin3") return false;
					return player.countMark("gu_armor") < 1;
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_armor", 0, false);
						
						return;
					}
					if (event.triggername === "damageEnd") {
						
						return;
					}
					if (event.triggername !== "damageBegin3") return;
					player.addMark("gu_armor", 1, false);
					trigger.num = Math.max(0, trigger.num - 1);
				},
				ai: { neg: true },
			},
					"敛息": {
				mod: {
					globalTo(from, to, distance) {
						if (to.countMark("gu_hide") > 0) return distance;
						return distance + 2;
					},
				},
				trigger: { player: ["useCard", "phaseEnd"] },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseEnd") return player.countMark("gu_hide") > 0;
					if (name && name !== "useCard") return false;
					return !!event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseEnd") {
						player.setMark("gu_hide", 0, false);
						return;
					}
					if (event.triggername !== "useCard") return;
					player.setMark("gu_hide", 1, false);
				},
			},
					"扮常": {
						enable: "phaseUse",
						usable: 1,
						filter: function filter(event, player) {
						return player.countCards("he") > 0;
					},
						content: async function content(event, trigger, player) {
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
						ai: {
							order: 2,
							result: {
								player: 1,
							},
						},
					},
					"藏锋": {
				trigger: { player: ["phaseUseBegin", "useCard"], source: "damageBegin3" },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseUseBegin") return true;
					if (name === "useCard") {
						return player.countMark("gu_burst") > 0 && !!event.card && get.name(event.card) === "sha";
					}
					return !!player.getStorage("gu_burst_card") && !!event.card && event.card === player.getStorage("gu_burst_card");
				},
				content(event, trigger, player) {
					if (!trigger) return;
					if (event.triggername === "phaseUseBegin") {
						player.setMark("gu_burst", 1, false);
						player.setStorage("gu_burst_card", null);
						return;
					}
					if (event.triggername === "useCard") {
						player.setMark("gu_burst", 0, false);
						player.setStorage("gu_burst_card", trigger.card);
						return;
					}
					player.setStorage("gu_burst_card", null);
					trigger.num += 2;
				},
			},
					"观息": {
				trigger: { player: "phaseZhunbeiBegin" },
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("观看一名其他角色的一张随机手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					const cards = target.getCards("h");
					if (!cards.length) return;
					const card = cards[Math.floor(Math.random() * cards.length)];
					await player.viewCards("观息：" + get.translation(target) + " 的一张随机手牌", [card]);
				},
			},
					"扮常·隐": {
						mod: {
							targetEnabled: function targetEnabled(card, player) {
							const type = player.storage && player.storage.gu_banchang;
							if (!type) return;
							if (get.type(card) === type) return false;
						},
						},
					},
					"金舍": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "metal",
				filter(event, player) {
					return !player.awakenedSkills.includes("金舍");
				},
				content(event, trigger, player) {
					player.awakenSkill("金舍");
					player.gainMaxHp(3);
					player.recover(3);
					player.addMark("gu_relic", 1, false);
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"底蕴": {
				mod: {
					maxHandcard(player, num) {
						
						return num + 3;
					},
				},
			},
					"金光": {
				trigger: { player: "damageBegin3" },
				filter(event, player, name) {
					// 触发阶段名在第三个参数里；event 是 damage 事件本身（name 为 "damage"）
					if (name && name !== "damageBegin3") return false;
					return typeof event.hasNature === 'function' && ["fire", "ice", "thunder"].some((n) => event.hasNature(n));
				},
				content(event, trigger, player) {
					// 伤害数值挂在 trigger（damage 事件）上
					if (!trigger || event.triggername !== "damageBegin3") return;
					trigger.num = Math.max(0, trigger.num - 1);
				},
				forced: true,
				ai: { neg: true },
			},
					"舍利子": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				filter(event, player) {
					return true;
				},
				content(event, trigger, player) {
					player.awakenSkill("舍利子");
					player.gainMaxHp(1);
					player.recover(1);
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"东窗": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") > 0 && player.countMark("gu_store") < 3;
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseCard("h", "可将手牌置于武将牌上，每张令手牌上限+1", [1, 3], false)
						.forResult();
					if (result.bool && result.cards && result.cards.length) {
						await player.discard(result.cards);
						player.addMark("gu_store", result.cards.length, true);
					}
				},
				mod: {
					maxHandcard(player, num) {
						return num + player.countMark("gu_store");
					},
				},
			},
					"传讯": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const card = await player.chooseCard("h", "传讯：将一张手牌交给一名其他角色，然后你摸一张牌", 1).forResult();
					if (!card.bool) return;
					const result = await player
						.chooseTarget("选择一名其他角色", (c, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					await result.targets[0].gain(card.cards, player);
					player.draw();
				},
				ai: { order: 1, result: { player: 1 } },
			},
					"窃听": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("观看一名其他角色的手牌", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						await player.viewHandcards(result.targets[0]);
						return;
					}
					// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
					const stat = player.stat && player.stat[player.stat.length - 1];
					const key2 = event.skill;
					if (stat && stat.skill && typeof stat.skill[key2] === "number") {
						if (stat.skill[key2] > 1) stat.skill[key2] -= 1;
						else delete stat.skill[key2];
					}
				},
				ai: { order: 1, result: { player: 0.5 } },
			},
					"密报": {
				trigger: { player: "phaseZhunbeiBegin" },
				content(event, trigger, player) {
					player.chooseToGuanxing(2);
				},
			},
					"鹰扬": {
				mod: {
					globalFrom(from, to, distance) {
						
						return distance + -2;
					},
					globalTo(from, to, distance) {
						
						return distance + 0;
					},
				},
			},
					"六翼": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					const pick = await player
						.chooseCard({
							position: "h",
							selectCard: 1,
							forced: true,
							prompt: "将一张手牌当【杀】使用（不计入出杀次数）",
						})
						.forResult();
					if (!pick.bool || !pick.cards || !pick.cards.length) return;
					const result = await player
						.chooseTarget({
							forced: true,
							prompt: "选择【杀】的目标",
							filterTarget(card, player, target) {
								return player !== target && player.inRange(target);
							},
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) return;
					await player.useCard({ name: "sha" }, pick.cards, result.targets[0]).set("addCount", false);
				},
				ai: { order: 3, result: { player: 1 } },
			},
					"疾飞": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return true;
				},
				async content(event, trigger, player) {
					
					player.draw(1);
				},
				ai: { order: 2, result: { player: 1 } },
			},
					"掠空": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					
					return (
						player.countCards("h") > 0 &&
						game.hasPlayer((current) => current !== player && player.distanceTo(current) <= 3)
					);
				},
				async content(event, trigger, player) {
					const discard = await player.chooseToDiscard("h", "弃置一张手牌", 1).forResult();
					if (!discard.bool) return;
					const result = await player
						.chooseTarget("视为对一名距离3以内的角色使用【杀】", (card, player, target) => {
							return target !== player && player.distanceTo(target) <= 3;
						})
						.forResult();
					if (result.bool && result.targets && result.targets.length) {
						await player.useCard({ name: "sha" }, result.targets[0], false);
					}
				},
				ai: { order: 3, result: { player: 1 } },
			},
					"驭狼": {
						enable: "phaseUse",
						usable: 1,
						filter: function filter(event, player) {
						if (_status.connectMode) return false;
						if (player.countMark("gu_wolfmark") < 1) return false;
						const wolf = player.storage.gu_wolf;
						return !wolf || wolf.removed || !wolf.isAlive();
					},
						content: async function content(event, trigger, player) {
						player.removeMark("gu_wolfmark", 1, false);
						const wolf = await game.addPlayerOL(player, "狼", null, true, { source: player, animate: false });
						wolf.side = player.side;
						wolf.storage.gu_wolf_owner = player;
						player.storage.gu_wolf = wolf;
						game.log(player, "召唤了", "#g狼");
					},
						ai: {
							order: 4,
							result: {
								player: 1,
							},
						},
					},
					"蓄印": {
						trigger: {
							player: "phaseBegin",
						},
						forced: true,
						filter: function filter(event, player) {
						return player.countMark("gu_wolfmark") < 3;
					},
						content: function content(event, trigger, player) {
						player.addMark("gu_wolfmark", 1, false);
						game.log(player, "获得了一枚", "#g狼印");
					},
					},
					"狼殒": {
						trigger: {
							global: "dieBegin",
						},
						forced: true,
						filter: function filter(event, player) {
						const wolf = player.storage.gu_wolf;
						return !!wolf && event.player === wolf;
					},
						content: function content(event, trigger, player) {
						trigger.cancel();
						const wolf = trigger.player;
						const pos = parseInt(wolf.dataset.position);
						game.players.concat(game.dead).forEach((p) => {
							if (p !== wolf && parseInt(p.dataset.position) > pos) {
								p.dataset.position = parseInt(p.dataset.position) - 1;
							}
						});
						ui.arena.setNumber(parseInt(ui.arena.dataset.number) - 1);
						wolf.classList.add("dead");
						wolf.classList.add("out");
						wolf.style.display = "none";
						game.players.remove(wolf);
						game.dead.remove(wolf);
						wolf.removed = true;
						wolf.delete();
						game.arrangePlayers();
						player.storage.gu_wolf = null;
						player.draw(2);
						player.addMark("gu_wolfmark", 1, false);
						game.log(player, "发动了", "#g狼殒");
					},
					},
					"号令": {
						mod: {
							cardUsable: function cardUsable(card, player, num) {
							const wolf = player.storage && player.storage.gu_wolf;
							if (!wolf || wolf.removed) return;
							if (card.name === "sha") return num + 1;
						},
						},
					},
					"扑咬": {
						enable: "phaseUse",
						usable: 1,
						mod: {
							targetEnabled: function targetEnabled(card, player, target) {
							if (!card || get.name(card) !== "sha") return;
							const own = player.storage && player.storage.gu_wolf_owner;
							if (own && target === own) return false;
						},
						},
						filter: function filter(event, player) {
						const owner = player.storage && player.storage.gu_wolf_owner;
						return game.hasPlayer(function (target) {
							if (target === player) return false;
							if (owner && target === owner) return false;
							if (!player.inRange(target)) return false;
							const anyEnemy = game.hasPlayer(function (t) {
								return t !== player && t !== owner && player.inRange(t) && !player.isFriendOf(t);
							});
							if (anyEnemy && player.isFriendOf(target)) return false;
							return true;
						});
					},
						content: async function content(event, trigger, player) {
						const result = await player
							.chooseTarget({
								forced: true,
								prompt: "扑咬：选择攻击范围内的一名角色",
								filterTarget(card, player, target) {
									if (target === player) return false;
									const own = player.storage && player.storage.gu_wolf_owner;
									if (own && target === own) return false;
									if (!player.inRange(target)) return false;
									// side 有真有假的模式：只咬外人。全员 side 相同（部分对决图）时推不出敌我，
									// 这时不排友军，否则狼一个目标都选不出、整回合哑火。
									const anyEnemy = game.hasPlayer(function (t) {
										return t !== player && t !== own && player.inRange(t) && !player.isFriendOf(t);
									});
									if (anyEnemy && player.isFriendOf(target)) return false;
									return true;
								},
							})
							.forResult();
						if (!result.bool || !result.targets || !result.targets.length) return;
						await player.useCard({ name: "sha" }, [], result.targets[0]).set("addCount", false);
					},
						ai: {
							order: 3,
							result: {
								player: 1,
							},
						},
					},
					"血河": {
				trigger: { source: "damageEnd", player: "phaseBegin" },
				forced: true,
				filter(event, player, name) {
					if (name === "phaseBegin") return player.countMark("gu_stealhp") > 0;
					if (name && name !== "damageEnd") return false;
					return event.num > 0 && player.countMark("gu_stealhp") < 1 && player.hp < player.maxHp;
				},
				content(event, trigger, player) {
					// 阶段名在 event.triggername；trigger 是 damage / phaseBegin 事件
					if (!trigger) return;
					if (event.triggername === "phaseBegin") {
						player.setMark("gu_stealhp", 0, false);
						return;
					}
					if (event.triggername !== "damageEnd") return;
					player.addMark("gu_stealhp", 1, false);
					player.recover(2);
				},
			},
					"蟒缠": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player, name) {
					if (name) return false;
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("蟒缠：令一名角色本回合不能使用【杀】", (card, player, target) => {
							return target !== player;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) {
						// 取消就把 useSkill 已经记上的次数退回，否则 usable:1 直接封死
						const __st = player.stat && player.stat[player.stat.length - 1];
						const __k = event.skill;
						if (__st && __st.skill && typeof __st.skill[__k] === "number") {
							if (__st.skill[__k] > 1) __st.skill[__k] -= 1;
							else delete __st.skill[__k];
						}
						return;
					}
					const target = result.targets[0];
					target.addTempSkill("缠缚", { player: "phaseAfter" });
					
				},
				ai: { order: 2, result: { player: 0.5 } },
			},
					"血债": {
						trigger: {
							player: "recoverEnd",
							global: "phaseEnd",
						},
						forced: true,
						filter: function filter(event, player, name) {
						if (name === "phaseEnd") return player.countMark("gu_blooddebt") > 0;
						if (name && name !== "recoverEnd") return false;
						return event.num > 0 && player.countMark("gu_blooddebt") < 2;
					},
						content: function content(event, trigger, player) {
						if (event.triggername === "phaseEnd") {
							player.setMark("gu_blooddebt", 0, false);
							return;
						}
						if (!trigger) return;
						const rest = 2 - player.countMark("gu_blooddebt");
						const num = Math.min(trigger.num, rest);
						if (num <= 0) return;
						player.addMark("gu_blooddebt", num, false);
						player.draw(num);
					},
					},
					"血鳞": {
				trigger: { player: "damageBegin3" },
				forced: true,
				content(event, trigger, player) {
					if (!trigger || event.triggername !== "damageBegin3") return;
					let cut = 1;
					if (player.countCards("h") >= player.hp + 1) cut += 1;
					trigger.num = Math.max(0, trigger.num - cut);
				},
				ai: { neg: true },
			},
					"血噬": {
						trigger: {
							source: "damageEnd",
						},
						forced: true,
						filter: function filter(event, player) {
						return (
							event.num > 0 &&
							!!event.card &&
							get.name(event.card) === "sha" &&
							!!event.player &&
							event.player !== player
						);
					},
						content: function content(event, trigger, player) {
						if (!trigger || event.triggername !== "damageEnd") return;
						player.draw(trigger.player.isDamaged() ? 2 : 1);
					},
					},
					"傀": {
						mark: true,
						marktext: "傀",
						intro: {
							name: "傀",
							markcount: (storage, player) => player.countMark("gu_kui"),
						},
					},
					"毒": {
						mark: true,
						marktext: "毒",
						intro: {
							name: "毒",
							markcount: (storage, player) => player.countMark("gu_poison"),
						},
					},
					"寿元层": {
						mark: true,
						marktext: "寿",
						intro: {
							name: "寿元",
							markcount: (storage, player) => player.countMark("gu_life"),
						},
					},
				},
				translate: {
					"月刃": "月刃",
					"月刃_info": "锁定技，你使用【杀】无距离限制；你的【杀】造成伤害后，若目标与你距离大于1，你摸一张牌。",
					"水箭速射": "水箭速射",
					"水箭速射_info": "出牌阶段限两次，你可以将一张手牌当无距离限制的【杀】使用。",
					"石肤": "石肤",
					"石肤_info": "锁定技，当你受到普通【杀】造成的伤害时，此伤害-1（最低为0）。",
					"木愈": "木愈",
					"木愈_info": "锁定技，当你受到伤害后，你进行判定，若结果为红色，你回复1点体力。",
					"醇养": "醇养",
					"醇养_info": "锁定技，你的手牌上限+2；回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
					"添光": "添光",
					"添光_info": "每回合限一次，其他角色使用【杀】时，你可以弃置一张手牌，令此【杀】伤害+1。",
					"净毒": "净毒",
					"净毒_info": "锁定技，当你受到属性伤害时，此伤害-1（最低为0）。",
					"夜视": "夜视",
					"夜视_info": "每回合限一次，当你成为【杀】的目标后，你可以观看使用者的一张手牌。",
					"轻身": "轻身",
					"轻身_info": "锁定技，其他角色计算与你的距离+1，你计算与其他角色的距离-1。",
					"月痕": "月痕",
					"月痕_info": "锁定技，你使用【杀】无距离限制；你对距离2或更远的角色使用【杀】，此【杀】伤害+1。",
					"蚀月": "蚀月",
					"蚀月_info": "出牌阶段限一次，你可以弃置一张黑色牌，视为使用一张【杀】。",
					"旋刃": "旋刃",
					"旋刃_info": "锁定技，你使用【杀】指定目标后，你可以额外指定一名与原目标距离为1的角色为目标。",
					"回旋": "回旋",
					"回旋_info": "锁定技，你使用的【杀】被【闪】抵消后，你摸一张牌。",
					"藏蛊": "藏蛊",
					"藏蛊_info": "出牌阶段限一次，你可以将一张手牌置于武将牌上，称为「藏」。",
					"眠养": "眠养",
					"眠养_info": "锁定技，你的「藏」不计入手牌上限；当你受到伤害时，你可以弃置一张「藏」，令此伤害-1。",
					"铜皮": "铜皮",
					"铜皮_info": "锁定技，当你受到非属性伤害时，此伤害-1；你不能使用或打出【闪】。",
					"铁皮": "铁皮",
					"铁皮_info": "锁定技，你每回合受到的第一点伤害-1。",
					"青丝": "青丝",
					"青丝_info": "锁定技，当你受到非属性伤害时，此伤害-1；你的手牌上限-1。",
					"兽皮": "兽皮",
					"兽皮_info": "每当你受到伤害时，你可以弃置一张牌，令此伤害-1。",
					"玉肤": "玉肤",
					"玉肤_info": "每当你受到伤害时，你可以弃置一张牌，令此伤害-1。",
					"蜥屋": "蜥屋",
					"蜥屋_info": "锁定技，其他角色计算与你的距离+2，你计算与其他角色的距离+2。",
					"屋脊": "屋脊",
					"屋脊_info": "锁定技，你的手牌上限+2。",
					"铁骨": "铁骨",
					"铁骨_info": "锁定技，你受到的伤害-1；若你的手牌数比体力值多出至少2张，此伤害改为-2。",
					"淬骨": "淬骨",
					"淬骨_info": "锁定技，每回合你首次受到伤害时，此伤害-1。",
					"铁壁": "铁壁",
					"铁壁_info": "锁定技，你的手牌上限+1。",
					"蛮力": "蛮力",
					"蛮力_info": "锁定技，出牌阶段开始时，你获得「蛮力」；本阶段你使用的第一张【杀】伤害+2，然后失去「蛮力」。",
					"熊力": "熊力",
					"熊力_info": "锁定技，你使用【杀】造成的伤害+1；每回合你只能使用一张【杀】。",
					"熊本力": "熊本力",
					"熊本力_info": "出牌阶段限一次，你可以弃置一张手牌，令本回合你的【杀】伤害+2。",
					"熊皮": "熊皮",
					"熊皮_info": "锁定技，你受到的伤害-1。",
					"猪力": "猪力",
					"猪力_info": "出牌阶段限一次，你可以将一张手牌当【杀】使用；你使用的【杀】造成伤害后，你摸一张牌。",
					"豕力": "豕力",
					"豕力_info": "出牌阶段限一次，你可以弃置一张手牌，令本回合你的【杀】伤害+1。",
					"白豕": "白豕",
					"白豕_info": "锁定技，你的【杀】伤害+1；你不能使用或打出【闪】。",
					"鳄力": "鳄力",
					"鳄力_info": "锁定技，你使用【杀】造成的伤害+1；你每以【杀】造成一次伤害，此加成+1，至多+4。",
					"咬合": "咬合",
					"咬合_info": "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张手牌。",
					"骨枪": "骨枪",
					"骨枪_info": "锁定技，你的攻击范围+2。",
					"骨竹": "骨竹",
					"骨竹_info": "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张手牌。",
					"蛛毒": "蛛毒",
					"蛛毒_info": "锁定技，你造成伤害后，令受伤角色获得1枚「毒」；其回合结束时若「毒」达到2枚，其失去1点体力并移去所有「毒」。",
					"蝎毒": "蝎毒",
					"蝎毒_info": "锁定技，你造成伤害后，你弃置受伤角色一张牌。",
					"犬噬": "犬噬",
					"犬噬_info": "出牌阶段限一次，你可以弃置一张手牌，视为对一名距离1以内的角色使用【杀】。",
					"生息": "生息",
					"生息_info": "锁定技，每回合限一次，当你受到伤害后，你回复1点体力。",
					"生机": "生机",
					"生机_info": "出牌阶段限一次，你可以弃置一张牌，然后回复1点体力。",
					"草人": "草人",
					"草人_info": "当你受到伤害后，你可以弃置一张手牌，然后进行判定，若结果为红色，你回复1点体力。",
					"净水": "净水",
					"净水_info": "出牌阶段限一次，你可以观看一名其他角色的手牌，并弃置其中一张黑色牌。",
					"花蜜": "花蜜",
					"花蜜_info": "出牌阶段限一次，你可以摸一张牌。",
					"饭袋": "饭袋",
					"饭袋_info": "出牌阶段限一次，你可以弃置一张手牌，令一名已受伤的角色回复1点体力。",
					"催肥": "催肥",
					"催肥_info": "锁定技，你的手牌上限+2；你不能使用【杀】。",
					"耐久": "耐久",
					"耐久_info": "锁定技，回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
					"封蛊": "封蛊",
					"封蛊_info": "锁定技，回合结束时，若你没有手牌，你摸两张牌。",
					"珠藏": "珠藏",
					"珠藏_info": "回合结束时，你可以将至多一张手牌置于武将牌上；每有一张，你的手牌上限+1。",
					"聚珠": "聚珠",
					"聚珠_info": "锁定技，你的手牌上限+1。",
					"珠光": "珠光",
					"珠光_info": "锁定技，你受到的伤害-1。",
					"鱼肚": "鱼肚",
					"鱼肚_info": "锁定技，你的手牌上限+3；你不能使用【桃】。",
					"藏粮": "藏粮",
					"藏粮_info": "回合结束时，你可以将至多两张手牌置于武将牌上；每有一张，你的手牌上限+1。",
					"饱食": "饱食",
					"饱食_info": "锁定技，你的手牌上限+2。",
					"反刍": "反刍",
					"反刍_info": "出牌阶段限一次，你可以弃置一张牌，然后摸两张牌。",
					"地听": "地听",
					"地听_info": "准备阶段，你可以观看一名其他角色的手牌。",
					"听风": "听风",
					"听风_info": "锁定技，其他角色计算与你的距离+1。",
					"记诵": "记诵",
					"记诵_info": "出牌阶段限一次，你可以观看牌堆顶的三张牌，并以任意顺序放回。",
					"蛐蛐": "蛐蛐",
					"蛐蛐_info": "锁定技，你计算与其他角色的距离-1。",
					"闪光": "闪光",
					"闪光_info": "出牌阶段限一次，你可以弃置一张手牌，令一名其他角色弃置一张牌。",
					"溪流": "溪流",
					"溪流_info": "出牌阶段限一次，你可以弃置一张手牌，然后摸两张牌。",
					"隐石": "隐石",
					"隐石_info": "锁定技，其他角色计算与你的距离+1；你使用【杀】后，本回合此技能失效。",
					"舍利": "舍利",
					"舍利_info": "限定技，出牌阶段，你可以加1点体力上限并回复1点体力。",
					"寿元": "寿元",
					"寿元_info": "限定技，出牌阶段，你可以加2点体力上限并回复2点体力；然后你的手牌上限-2。",
					"寿元_mod": "寿元_mod",
					"寿元_mod_info": "",
					"跳僵": "跳僵",
					"跳僵_info": "限定技，当你进入濒死状态时，你可以弃置所有手牌，将体力回复至1点，然后摸一张牌。",
					"尸行": "尸行",
					"尸行_info": "锁定技，你计算与其他角色的距离-1。",
					"僵壳": "僵壳",
					"僵壳_info": "锁定技，你受到的伤害-1；若你的手牌数大于你的体力值，此伤害改为-2。",
					"尸毒": "尸毒",
					"尸毒_info": "锁定技，你造成伤害后，令受伤角色弃置一张牌。",
					"火衣": "火衣",
					"火衣_info": "锁定技，当你受到火属性伤害时，此伤害-1。",
					"灵涎": "灵涎",
					"灵涎_info": "锁定技，当你进入濒死状态时，你回复1点体力（每回合限一次）。",
					"黑鬃": "黑鬃",
					"黑鬃_info": "锁定技，你的【杀】伤害+2；你不能使用或打出【闪】。",
					"鬃撞": "鬃撞",
					"鬃撞_info": "出牌阶段限两次，你可以将一张【闪】当【杀】使用。",
					"芒刺": "芒刺",
					"芒刺_info": "锁定技，你的【杀】无距离限制；你使用【杀】对有装备牌的角色伤害+1。",
					"月华": "月华",
					"月华_info": "出牌阶段限一次，你可以弃置一张手牌，然后摸两张牌；若你本回合已使用过【杀】，改为摸一张牌。",
					"旋枪": "旋枪",
					"旋枪_info": "锁定技，你的攻击范围+4；你使用【杀】对有装备牌的角色伤害+1。",
					"穿骨": "穿骨",
					"穿骨_info": "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张手牌。",
					"旋水": "旋水",
					"旋水_info": "锁定技，你使用【杀】无距离限制；你使用【杀】对有装备牌的角色伤害+1。",
					"贯流": "贯流",
					"贯流_info": "锁定技，你的【杀】造成伤害后，你摸一张牌。",
					"玉身": "玉身",
					"玉身_info": "锁定技，当你受到非属性伤害时，此伤害-1；然后你须弃置一张牌（无牌则不弃）。",
					"玉力": "玉力",
					"玉力_info": "锁定技，你的【杀】伤害+1；你的手牌上限-1。",
					"霓裳": "霓裳",
					"霓裳_info": "锁定技，每回合你受到的第一点伤害-1。",
					"月衣": "月衣",
					"月衣_info": "每回合限一次，其他角色受到伤害时，你可弃置一张牌，令此伤害-1。",
					"水幕": "水幕",
					"水幕_info": "锁定技，当你受到伤害时，此伤害-1；你的手牌上限-1。",
					"回流": "回流",
					"回流_info": "当你受到伤害后，你可以弃置一张手牌，然后进行判定，若结果为红色，你回复1点体力。",
					"藏鳞": "藏鳞",
					"藏鳞_info": "锁定技，其他角色计算与你的距离+1；你使用【杀】后，本回合此技能失效。",
					"鳞甲": "鳞甲",
					"鳞甲_info": "每当你受到伤害时，你可以弃置一张牌，令此伤害-1。",
					"情毒": "情毒",
					"情毒_info": "锁定技，你造成伤害后，令受伤角色获得1枚「毒」；其回合结束时若「毒」达到3枚，其失去2点体力并移去所有「毒」。",
					"施毒": "施毒",
					"施毒_info": "出牌阶段限一次，你可以弃置一张黑色牌，令一名角色获得1枚「毒」。",
					"清热": "清热",
					"清热_info": "锁定技，当你受到属性伤害时，此伤害-1；当你受到非属性伤害时，此伤害+1。",
					"解毒": "解毒",
					"解毒_info": "出牌阶段限一次，你可以弃置一张手牌，令一名已受伤的角色回复1点体力。",
					"吐信": "吐信",
					"吐信_info": "准备阶段，你可以观看一名其他角色的一张随机手牌。",
					"蛇行": "蛇行",
					"蛇行_info": "锁定技，你计算与其他角色的距离-1。",
					"豪夺": "豪夺",
					"豪夺_info": "出牌阶段限一次，你可以弃置一张手牌，获得一名其他角色的一张手牌。",
					"贪欲": "贪欲",
					"贪欲_info": "锁定技，回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
					"纸鹤": "纸鹤",
					"纸鹤_info": "出牌阶段限一次，你可以将一张手牌交给一名其他角色（无距离限制），然后摸一张牌。",
					"传书": "传书",
					"传书_info": "锁定技，回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
					"生叶": "生叶",
					"生叶_info": "锁定技，回合结束时，若你的「叶」少于3枚，你获得1枚「叶」。",
					"叶疗": "叶疗",
					"叶疗_info": "出牌阶段限一次，你可以移去1枚「叶」，令一名角色回复1点体力。",
					"醇酿": "醇酿",
					"醇酿_info": "锁定技，你的手牌上限+3。",
					"温酒": "温酒",
					"温酒_info": "出牌阶段限一次，你可以弃置一张手牌，然后摸两张牌。",
					"蛙腹": "蛙腹",
					"蛙腹_info": "回合结束时，你可以将至多三张手牌置于武将牌上；每有一张，你的手牌上限+1。",
					"蛙鸣": "蛙鸣",
					"蛙鸣_info": "出牌阶段限一次，你可以弃置一张手牌，令一名其他角色弃置一张牌。",
					"石窍": "石窍",
					"石窍_info": "限定技，出牌阶段，你可以加2点体力上限并回复2点体力；然后你每个回合结束时须弃置一张牌，若无牌可弃则失去1点体力。",
					"窍壁": "窍壁",
					"窍壁_info": "锁定技，你的手牌上限+1。",
					"石窍_awaken": "石窍_awaken",
					"石窍_awaken_info": "",
					"赤铁": "赤铁",
					"赤铁_info": "限定技，出牌阶段，你可以加2点体力上限并回复2点体力。",
					"铁壳": "铁壳",
					"铁壳_info": "锁定技，每回合你受到的第一点非属性伤害-1；你不能使用或打出【闪】。",
					"增寿": "增寿",
					"增寿_info": "限定技，出牌阶段，你可以加3点体力上限并回复3点体力；然后你的手牌上限-2。",
					"养生": "养生",
					"养生_info": "锁定技，你的手牌上限+1。",
					"增寿_mod": "增寿_mod",
					"增寿_mod_info": "",
					"游僵": "游僵",
					"游僵_info": "限定技，当你进入濒死状态时，你可以弃置所有手牌，将体力回复至2点；然后你的手牌上限-1。",
					"吸血": "吸血",
					"吸血_info": "锁定技，每回合限一次，你造成伤害后，回复1点体力。",
					"游僵_mod": "游僵_mod",
					"游僵_mod_info": "",
					"影殇": "影殇",
					"影殇_info": "锁定技，当你受到伤害后，伤害来源弃置一张牌。",
					"影遁": "影遁",
					"影遁_info": "锁定技，你计算与其他角色的距离-1。",
					"雪球": "雪球",
					"雪球_info": "出牌阶段限一次，你可以将一张手牌当冰属性【杀】使用。",
					"冰封": "冰封",
					"冰封_info": "锁定技，你造成冰属性伤害后，受伤角色跳过其下个出牌阶段。",
					"凝霜": "凝霜",
					"凝霜_info": "锁定技，当你受到冰属性伤害时，此伤害-1。",
					"化魅": "化魅",
					"化魅_info": "当你受到伤害后，你可以弃置伤害来源一张牌。",
					"魅息": "魅息",
					"魅息_info": "锁定技，回合结束时，若你本回合未造成伤害，你回复1点体力。",
					"缠绕": "缠绕",
					"缠绕_info": "出牌阶段限一次，你可以令一名角色本回合不能使用【杀】。",
					"缠缚": "缠缚",
					"缠缚_info": "锁定技，本回合你不能使用【杀】。",
					"光牢": "光牢",
					"光牢_info": "出牌阶段限一次，你可以令一名角色翻面，然后其摸两张牌。",
					"折射": "折射",
					"折射_info": "当你成为【杀】的目标时，你可以弃置一张牌，将此【杀】转移给你攻击范围内的一名其他角色。",
					"聚光": "聚光",
					"聚光_info": "锁定技，你使用【杀】无距离限制，且你的【杀】伤害+1。",
					"留影": "留影",
					"留影_info": "出牌阶段限一次，你可以观看弃牌堆，获得其中一张本回合进入弃牌堆的牌。",
					"存声": "存声",
					"存声_info": "锁定技，你的【杀】造成伤害后，你摸一张牌。",
					"余音": "余音",
					"余音_info": "锁定技，回合结束时，若你本回合未造成伤害，你摸两张牌。",
					"天蓬": "天蓬",
					"天蓬_info": "锁定技，当你受到非属性伤害时，此伤害-1。",
					"水甲": "水甲",
					"水甲_info": "锁定技，其他角色计算与你的距离+1。",
					"蓬身": "蓬身",
					"蓬身_info": "锁定技，你的手牌上限-1。",
					"七香": "七香",
					"七香_info": "出牌阶段限一次，你可以弃置一张手牌，然后摸两张牌。",
					"凝元": "凝元",
					"凝元_info": "锁定技，你使用【杀】造成的伤害+1。",
					"酒香": "酒香",
					"酒香_info": "锁定技，回合结束时，若你本回合未造成伤害，你摸一张牌。",
					"力气": "力气",
					"力气_info": "锁定技，你使用【杀】造成的伤害+1。",
					"气散": "气散",
					"气散_info": "锁定技，你造成伤害后，弃置受伤角色一张牌。",
					"借力": "借力",
					"借力_info": "出牌阶段限一次，你可以弃置两张手牌，然后摸两张牌。",
					"洞天": "洞天",
					"洞天_info": "锁定技，其他角色计算与你的距离+1。",
					"三层": "三层",
					"三层_info": "回合结束时，你可以将至多三张手牌置于武将牌上，每张令你的手牌上限+1。",
					"屋窄": "屋窄",
					"屋窄_info": "锁定技，你的手牌上限-1。",
					"蜥甲": "蜥甲",
					"蜥甲_info": "锁定技，你受到的伤害-1；若你的手牌数大于体力值，此伤害再-1。",
					"藏身": "藏身",
					"藏身_info": "锁定技，你的手牌上限+2。",
					"屋重": "屋重",
					"屋重_info": "锁定技，其他角色计算与你的距离+1。",
					"剑影": "剑影",
					"剑影_info": "锁定技，你的攻击范围+1；你对装备区有牌的角色使用【杀】造成伤害时，此伤害+1。",
					"影击": "影击",
					"影击_info": "锁定技，你的【杀】造成伤害后，你摸一张牌。",
					"剑罡": "剑罡",
					"剑罡_info": "锁定技，你每回合使用的第一张【杀】伤害+1，且不计入使用次数。",
					"飞书": "飞书",
					"飞书_info": "出牌阶段限一次，你可以将一张手牌交给一名其他角色，然后摸一张牌。",
					"飞剑": "飞剑",
					"飞剑_info": "出牌阶段限一次，你可以弃置一张手牌，视为对攻击范围内一名角色使用【杀】。",
					"破空": "破空",
					"破空_info": "锁定技，你的攻击范围+2。",
					"鹰翼": "鹰翼",
					"鹰翼_info": "锁定技，你计算与其他角色的距离-1；若你本回合已受伤，此效果失效。",
					"俯冲": "俯冲",
					"俯冲_info": "出牌阶段限一次，你可以将一张手牌当【杀】使用（不计入出杀次数）。",
					"乘风": "乘风",
					"乘风_info": "锁定技，每回合你受到的第一点伤害-1；当你受到伤害后，本回合〖鹰翼〗失效。",
					"血肉": "血肉",
					"血肉_info": "锁定技，你每回合第一次受到伤害后，回复1点体力。",
					"团圆": "团圆",
					"团圆_info": "出牌阶段限一次，你可以弃置一张手牌，令一名已受伤角色回复1点体力。",
					"骨肉": "骨肉",
					"骨肉_info": "限定技，出牌阶段，你可以加1点体力上限并回复1点体力。",
					"金罡": "金罡",
					"金罡_info": "锁定技，当你受到非属性伤害时，此伤害-1；然后你须弃置一张牌（无牌则不弃）。",
					"罡气": "罡气",
					"罡气_info": "锁定技，当你受到雷属性伤害时，此伤害-1。",
					"锋锐": "锋锐",
					"锋锐_info": "锁定技，回合结束时，若你本回合未造成伤害，你摸一张牌。",
					"钢筋": "钢筋",
					"钢筋_info": "锁定技，每回合你受到的第一点伤害-1。",
					"硬骨": "硬骨",
					"硬骨_info": "锁定技，你的手牌上限+1。",
					"僵直": "僵直",
					"僵直_info": "锁定技，你计算与其他角色的距离+1。",
					"玉骨": "玉骨",
					"玉骨_info": "锁定技，当你受到伤害时，防止此伤害，然后你失去〖玉骨〗。",
					"玉碎": "玉碎",
					"玉碎_info": "锁定技，当你受到伤害后，伤害来源失去1点体力。",
					"温养": "温养",
					"温养_info": "回合结束时，若〖玉骨〗已失效，你可以弃置一张牌，令〖玉骨〗复原并回复1点体力。",
					"飞盾": "飞盾",
					"飞盾_info": "每回合限一次，其他角色受到伤害时，你可以弃置一张牌，令此伤害-1。",
					"骨壁": "骨壁",
					"骨壁_info": "锁定技，每回合你受到的第一点伤害-1。",
					"悬盾": "悬盾",
					"悬盾_info": "锁定技，其他角色计算与你的距离+1。",
					"寒霜": "寒霜",
					"寒霜_info": "锁定技，当你受到距离1以内的角色造成的伤害后，该角色受到1点冰属性伤害。",
					"冰肌": "冰肌",
					"冰肌_info": "锁定技，当你受到冰属性伤害时，此伤害-1。",
					"玉容": "玉容",
					"玉容_info": "锁定技，你的手牌上限+1。",
					"冰晶": "冰晶",
					"冰晶_info": "锁定技，你受到的伤害-1；若你的手牌数大于体力值，改为-2。",
					"凝棱": "凝棱",
					"凝棱_info": "出牌阶段限一次，你可以将一张手牌当冰属性【杀】使用。",
					"霜刃": "霜刃",
					"霜刃_info": "出牌阶段限一次，你可以弃置一张手牌，视为对一名距离2以内的角色使用【杀】。",
					"储气": "储气",
					"储气_info": "锁定技，游戏开始时，你获得1枚「气」；此后回合结束时，你获得1枚「气」，至多3枚。",
					"气爆": "气爆",
					"气爆_info": "出牌阶段限一次，你可以移去两个「气」，本回合你使用的下一张【杀】伤害+2。",
					"浮空": "浮空",
					"浮空_info": "锁定技，你计算与其他角色的距离-1。",
					"气爆·力": "气爆·力",
					"气爆·力_info": "",
					"续寿": "续寿",
					"续寿_info": "限定技，出牌阶段，你可以加3点体力上限并回复3点体力；然后你的手牌上限-2。",
					"龟息": "龟息",
					"龟息_info": "锁定技，每回合你第一次受到伤害后，回复1点体力。",
					"长眠": "长眠",
					"长眠_info": "锁定技，回合结束时，若你本回合未造成伤害，你回复1点体力。",
					"续寿_mod": "续寿_mod",
					"续寿_mod_info": "",
					"银舍": "银舍",
					"银舍_info": "限定技，出牌阶段，你可以加2点体力上限并回复2点体力。",
					"银辉": "银辉",
					"银辉_info": "出牌阶段限一次，你可以弃置一张牌，然后回复1点体力。",
					"净障": "净障",
					"净障_info": "锁定技，每回合你第一次受到伤害后，回复1点体力。",
					"花藏": "花藏",
					"花藏_info": "回合结束时，你可以将至多两张手牌置于武将牌上，每张令你的手牌上限+1。",
					"花甲": "花甲",
					"花甲_info": "锁定技，当你受到非属性伤害时，此伤害-1；然后你须弃置一张牌（无牌则不弃）。",
					"花开": "花开",
					"花开_info": "锁定技，回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
					"含苞": "含苞",
					"含苞_info": "锁定技，回合结束时，若你的「苞」不足3枚，你获得1枚「苞」。",
					"绽放": "绽放",
					"绽放_info": "出牌阶段限一次，你可以移去一枚「苞」，令一名角色回复1点体力。",
					"花期": "花期",
					"花期_info": "锁定技，出牌阶段开始时，你蓄力；本阶段你使用的第一张【杀】伤害+2。",
					"人药": "人药",
					"人药_info": "锁定技，每回合你第一次造成伤害后，回复1点体力。",
					"药引": "药引",
					"药引_info": "锁定技，你造成伤害后，受伤角色失去1点体力。",
					"采药": "采药",
					"采药_info": "出牌阶段限一次，你可以弃置一张手牌，获得一名其他角色的一张随机手牌。",
					"丹火": "丹火",
					"丹火_info": "出牌阶段限一次，你可以将一张手牌当火属性【杀】使用。",
					"炼丹": "炼丹",
					"炼丹_info": "出牌阶段限一次，你可以摸两张牌。",
					"火毒": "火毒",
					"火毒_info": "锁定技，你使用【杀】造成的伤害+1。",
					"骨刺": "骨刺",
					"骨刺_info": "锁定技，你的攻击范围+1。",
					"穿刺": "穿刺",
					"穿刺_info": "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张牌。",
					"骨脆": "骨脆",
					"骨脆_info": "锁定技，当你受到属性伤害时，此伤害+1。",
					"蝎钩": "蝎钩",
					"蝎钩_info": "锁定技，你造成伤害后，受伤角色获得1个「毒」；其回合结束时若「毒」达到2个，失去1点体力并清空。",
					"尾刺": "尾刺",
					"尾刺_info": "出牌阶段限一次，你可以弃置一张手牌，令一名其他角色获得1个「毒」。",
					"毒抗": "毒抗",
					"毒抗_info": "锁定技，你因「毒」失去体力时，防止之。",
					"雷翼": "雷翼",
					"雷翼_info": "锁定技，你的攻击范围+9。",
					"雷鸣": "雷鸣",
					"雷鸣_info": "出牌阶段限两次，你可以将一张手牌当雷属性【杀】使用。",
					"翼脆": "翼脆",
					"翼脆_info": "锁定技，当你受到雷属性伤害时，此伤害+1；当你受到雷属性伤害后，你摸两张牌。",
					"火爪": "火爪",
					"火爪_info": "出牌阶段限一次，你可以将一张手牌当火属性【杀】使用。",
					"灼烧": "灼烧",
					"灼烧_info": "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张牌。",
					"爪钝": "爪钝",
					"爪钝_info": "锁定技，若你没有手牌，你使用【杀】造成的伤害-1。",
					"血月": "血月",
					"血月_info": "锁定技，你使用【杀】造成的伤害+1。",
					"流血": "流血",
					"流血_info": "锁定技，你造成伤害后，受伤角色获得1个「毒」；其回合结束时若「毒」达到2个，失去1点体力并清空。",
					"渗血": "渗血",
					"渗血_info": "锁定技，回合开始时，若你的体力大于1，你失去1点体力。",
					"横冲": "横冲",
					"横冲_info": "出牌阶段限一次，你可以对距离1以内的所有其他角色各造成1点伤害。",
					"侧击": "侧击",
					"侧击_info": "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张牌。",
					"横尽": "横尽",
					"横尽_info": "锁定技，本回合你发动过〖横冲〗后，你的手牌上限-1，回合结束后恢复。",
					"炸雷": "炸雷",
					"炸雷_info": "出牌阶段限一次，你可以将一张手牌当雷属性【杀】使用。",
					"爆裂": "爆裂",
					"爆裂_info": "锁定技，你的【杀】造成伤害后，对距离受伤角色1以内、除受伤角色外的其他角色各造成1点雷属性伤害。",
					"余震": "余震",
					"余震_info": "锁定技，你每使用一张【杀】，失去1点体力。",
					"血蝠": "血蝠",
					"血蝠_info": "锁定技，每回合你第一次造成伤害后，回复1点体力。",
					"蝠群": "蝠群",
					"蝠群_info": "出牌阶段限一次，你可以对距离1以内的所有其他角色各造成1点伤害。",
					"孤雄": "孤雄",
					"孤雄_info": "锁定技，游戏开始时，你减1点体力上限；你使用【杀】造成的伤害+1。",
					"直撞": "直撞",
					"直撞_info": "出牌阶段限一次，你可以弃置一张手牌，视为对距离2以内的一名角色使用【杀】；此【杀】计入本回合使用【杀】的次数。",
					"冲势": "冲势",
					"冲势_info": "锁定技，你的【杀】造成伤害后，受伤角色翻面。",
					"受阻": "受阻",
					"受阻_info": "锁定技，你的【杀】对装备区有牌的角色造成的伤害-1。",
					"电眼": "电眼",
					"电眼_info": "准备阶段，你可以观看一名其他角色的一张随机手牌。",
					"电光": "电光",
					"电光_info": "出牌阶段限一次，你可以将一张手牌当雷属性【杀】使用。",
					"目眩": "目眩",
					"目眩_info": "锁定技，你造成雷属性伤害后，观看受伤角色的一张随机手牌。",
					"目击": "目击",
					"目击_info": "出牌阶段限一次，你可以观看一名其他角色的手牌。",
					"洞悉": "洞悉",
					"洞悉_info": "锁定技，每回合限一次，你成为普通锦囊牌的目标时，观看该牌使用者的一张随机手牌。",
					"明察": "明察",
					"明察_info": "锁定技，回合结束时，若你本回合未造成伤害，你摸一张牌。",
					"鹤讯": "鹤讯",
					"鹤讯_info": "出牌阶段限一次，你可以令一名其他角色摸一张牌。",
					"驿传": "驿传",
					"驿传_info": "出牌阶段限一次，你可以将一张手牌交给一名其他角色，然后你摸一张牌。",
					"纸薄": "纸薄",
					"纸薄_info": "锁定技，你的手牌上限-1。",
					"元老": "元老",
					"元老_info": "出牌阶段限一次，你可以交给一名其他角色一张手牌，然后其摸一张牌。",
					"训诫": "训诫",
					"训诫_info": "出牌阶段限一次，你可以令一名角色本回合不能使用【杀】。",
					"倚老": "倚老",
					"倚老_info": "锁定技，你的手牌上限+2；你使用【杀】造成的伤害-1。",
					"训诫·禁杀": "训诫·禁杀",
					"训诫·禁杀_info": "锁定技，本回合你不能使用【杀】。",
					"琴音": "琴音",
					"琴音_info": "出牌阶段限一次，你可以弃置一名其他角色的一张牌。",
					"乱心": "乱心",
					"乱心_info": "出牌阶段限一次，你可以令一名角色本回合不能使用锦囊牌。",
					"绕梁": "绕梁",
					"绕梁_info": "锁定技，回合结束时，若你本回合未造成伤害，你摸一张牌。",
					"乱心·禁锦": "乱心·禁锦",
					"乱心·禁锦_info": "锁定技，本回合你不能使用锦囊牌。",
					"冰棺": "冰棺",
					"冰棺_info": "出牌阶段限一次，你可以令一名角色翻面。",
					"蓝鸟": "蓝鸟",
					"蓝鸟_info": "出牌阶段限一次，你可以将一张手牌当冰属性【杀】使用。",
					"棺封": "棺封",
					"棺封_info": "锁定技，你的冰属性伤害造成后，受伤角色跳过其下一个出牌阶段。",
					"壮魂": "壮魂",
					"壮魂_info": "出牌阶段限一次，若你已受伤，你可以回复1点体力并摸一张牌。",
					"胆魄": "胆魄",
					"胆魄_info": "出牌阶段限一次，你可以令本回合【杀】不能以你为目标。",
					"一瞬": "一瞬",
					"一瞬_info": "限定技，出牌阶段，你可以令本回合你的手牌上限+3。",
					"胆魄·护": "胆魄·护",
					"胆魄·护_info": "锁定技，本回合【杀】不能以你为目标。",
					"一瞬·胀": "一瞬·胀",
					"一瞬·胀_info": "锁定技，本回合你的手牌上限+3。",
					"无信": "无信",
					"无信_info": "当你成为其他角色锦囊牌的目标时，你可以判定，若结果为黑色，此牌对你无效。",
					"食言": "食言",
					"食言_info": "出牌阶段限一次，你可以令一名角色本回合不能使用锦囊牌。",
					"信尽": "信尽",
					"信尽_info": "锁定技，回合结束时，若你本回合发动过〖食言〗，你弃置一张手牌。",
					"食言·禁锦": "食言·禁锦",
					"食言·禁锦_info": "锁定技，本回合你不能使用锦囊牌。",
					"草傀": "草傀",
					"草傀_info": "锁定技，回合开始时，你获得1枚「傀」，至多1枚。",
					"替死": "替死",
					"替死_info": "当你受到伤害时，你可以移去1枚「傀」，令此伤害-2。",
					"枯草": "枯草",
					"枯草_info": "锁定技，你没有「傀」时，受到的伤害+1。",
					"鬼叫": "鬼叫",
					"鬼叫_info": "锁定技，你造成伤害后，弃置受伤角色一张牌。",
					"惊魂": "惊魂",
					"惊魂_info": "出牌阶段限一次，你可以令一名角色本回合不能使用【杀】。",
					"回声": "回声",
					"回声_info": "锁定技，回合结束时，若你本回合发动过〖惊魂〗，你弃置一张手牌。",
					"惊魂·禁杀": "惊魂·禁杀",
					"惊魂·禁杀_info": "锁定技，本回合你不能使用【杀】。",
					"人兽": "人兽",
					"人兽_info": "出牌阶段限一次，你可以弃两张手牌，然后摸三张牌。",
					"葬生": "葬生",
					"葬生_info": "限定技，出牌阶段，你可以减1点体力上限，本回合你使用【杀】的伤害+3。",
					"反噬": "反噬",
					"反噬_info": "锁定技，你发动〖葬生〗的回合结束时，你失去1点体力，然后此技能不再生效。",
					"葬生·力": "葬生·力",
					"葬生·力_info": "锁定技，本回合你的【杀】伤害+3。",
					"赴死": "赴死",
					"赴死_info": "出牌阶段限一次，你可以失去1点体力，然后直到回合结束，你使用【杀】造成的伤害+3。",
					"一击": "一击",
					"一击_info": "锁定技，你使用【杀】造成的伤害+1。",
					"嗜血": "嗜血",
					"嗜血_info": "锁定技，你造成伤害后，若你已受伤，你回复1点体力（每回合限一次）。",
					"余勇": "余勇",
					"余勇_info": "锁定技，回合结束时，若你本回合未造成过伤害，你摸一张牌。",
					"赴死·力": "赴死·力",
					"赴死·力_info": "锁定技，你使用【杀】造成的伤害+3。",
					"苦力": "苦力",
					"苦力_info": "锁定技，回合结束时，若你的手牌数小于你的手牌上限，你摸两张牌。",
					"绵长": "绵长",
					"绵长_info": "锁定技，你的手牌上限+2。",
					"耐战": "耐战",
					"耐战_info": "锁定技，当你受到伤害后，若你已受伤，你回复1点体力（每回合限一次）。",
					"死磕": "死磕",
					"死磕_info": "锁定技，当你受到非属性伤害时，此伤害-1；若你有牌，你须弃置一张牌。",
					"洗练": "洗练",
					"洗练_info": "锁定技，你使用【杀】造成的伤害+1；你每用【杀】造成一次伤害，此加成+1，至多+5。每回合你至多以此法获得一次加成。",
					"血颅": "血颅",
					"血颅_info": "出牌阶段限一次，你可以弃置一名队友至多三张牌（手牌区、装备区、判定区各至多一张），然后你摸等量+2张牌。",
					"血亲": "血亲",
					"血亲_info": "锁定技，当你的队友死亡后，你的体力上限增加其体力上限的点数。",
					"颅骨": "颅骨",
					"颅骨_info": "锁定技，每回合你首次受到伤害时，此伤害-1。",
					"敛息": "敛息",
					"敛息_info": "锁定技，其他角色计算与你的距离+2；你使用【杀】后，直到回合结束此效果失效。",
					"扮常": "扮常",
					"扮常_info": "出牌阶段限一次，你可以弃置一张基本牌或锦囊牌，然后直到你的下个回合开始，你不能成为与此牌类别相同的牌的目标。",
					"藏锋": "藏锋",
					"藏锋_info": "锁定技，出牌阶段开始时，你进入蓄力；你本回合使用的第一张【杀】造成伤害时，此伤害+2。",
					"观息": "观息",
					"观息_info": "准备阶段，你可以观看一名其他角色的一张随机手牌。",
					"扮常·隐": "扮常·隐",
					"扮常·隐_info": "锁定技，你不能成为与「扮常」弃置牌类别相同的牌的目标。",
					"金舍": "金舍",
					"金舍_info": "限定技，出牌阶段，你可以加3点体力上限并回复3点体力。",
					"底蕴": "底蕴",
					"底蕴_info": "锁定技，你的手牌上限+3。",
					"金光": "金光",
					"金光_info": "锁定技，当你受到属性伤害时，此伤害-1。",
					"舍利子": "舍利子",
					"舍利子_info": "限定技，出牌阶段，你可以加1点体力上限并回复1点体力。",
					"东窗": "东窗",
					"东窗_info": "回合结束时，你可以将至多三张手牌置于武将牌上，每以此法置一张牌，你的手牌上限+1。",
					"传讯": "传讯",
					"传讯_info": "出牌阶段限一次，你可以交给一名其他角色一张手牌，然后你摸一张牌。",
					"窃听": "窃听",
					"窃听_info": "出牌阶段限一次，你可以观看一名其他角色的手牌。",
					"密报": "密报",
					"密报_info": "准备阶段，你可以观看牌堆顶两张牌并调整顺序。",
					"鹰扬": "鹰扬",
					"鹰扬_info": "锁定技，你计算与其他角色的距离-2。",
					"六翼": "六翼",
					"六翼_info": "出牌阶段限一次，你可以将一张手牌当【杀】使用（不计入出杀次数）。",
					"疾飞": "疾飞",
					"疾飞_info": "出牌阶段限一次，你可以摸一张牌。",
					"掠空": "掠空",
					"掠空_info": "出牌阶段限一次，你可以弃置一张手牌，视为对一名距离3以内的角色使用【杀】（不计入本回合出杀次数）。",
					"驭狼": "驭狼",
					"驭狼_info": "出牌阶段限一次，你可以弃一枚「狼印」，召唤一匹「狼」到你的下家，狼视为你的队友（联机不可用）。",
					"蓄印": "蓄印",
					"蓄印_info": "锁定技，回合开始时，你获得一枚「狼印」（至多三枚）。",
					"狼殒": "狼殒",
					"狼殒_info": "锁定技，当「狼」被打倒时，它退回狼印中（不计入死亡），你摸两张牌并获得一枚「狼印」。",
					"号令": "号令",
					"号令_info": "锁定技，当「狼」在场时，你每回合可以多使用一张【杀】。",
					"扑咬": "扑咬",
					"扑咬_info": "出牌阶段限一次，你可以视为对攻击范围内一名其他角色使用一张【杀】（不计入出杀次数）。",
					"血河": "血河",
					"血河_info": "锁定技，你造成伤害后，若你已受伤，你回复2点体力（每回合限一次）。",
					"蟒缠": "蟒缠",
					"蟒缠_info": "出牌阶段限一次，你可以令一名其他角色本回合不能使用【杀】。",
					"血债": "血债",
					"血债_info": "锁定技，你每回复1点体力，摸一张牌（每回合限两张）。",
					"血鳞": "血鳞",
					"血鳞_info": "锁定技，当你受到伤害时，此伤害-1；若你的手牌数大于你的体力值，此伤害改为-2。",
					"血噬": "血噬",
					"血噬_info": "锁定技，你的【杀】造成伤害后，你摸一张牌；若受伤角色已受伤，改为摸两张牌。",
					"傀": "傀",
					"傀_info": "",
					"毒": "毒",
					"毒_info": "",
					"寿元层": "寿元层",
					"寿元层_info": "",
				},
			},
			card: {
				card: {},
				translate: {},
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
				"甲.png",
				"甲.png",
				"甲.png",
				"兽.png",
				"甲.png",
				"甲.png",
				"骨.png",
				"力.png",
				"兽.png",
				"兽.png",
				"力.png",
				"力.png",
				"力.png",
				"力.png",
				"骨.png",
				"骨.png",
				"毒.png",
				"毒.png",
				"兽.png",
				"草.png",
				"草.png",
				"草.png",
				"水.png",
				"酒食.png",
				"酒食.png",
				"酒食.png",
				"酒食.png",
				"酒食.png",
				"酒食.png",
				"草.png",
				"虫.png",
				"虫.png",
				"虫.png",
				"水.png",
				"影.png",
				"丹.png",
				"丹.png",
				"丹.png",
				"甲.png",
				"水.png",
				"力.png",
				"虫.png",
				"骨.png",
				"水.png",
				"甲.png",
				"影.png",
				"水.png",
				"影.png",
				"毒.png",
				"毒.png",
				"虫.png",
				"影.png",
				"虫.png",
				"草.png",
				"酒食.png",
				"酒食.png",
				"丹.png",
				"丹.png",
				"丹.png",
				"丹.png",
				"影.png",
				"水.png",
				"草.png",
				"丹.png",
				"留影存声蛊.jpg",
				"水.png",
				"酒食.png",
				"力.png",
				"甲.png",
				"甲.png",
				"影.png",
				"丹.png",
				"虫.png",
				"骨.png",
				"甲.png",
				"骨.png",
				"骨.png",
				"骨.png",
				"水.png",
				"水.png",
				"虫.png",
				"丹.png",
				"甲.png",
				"草.png",
				"草.png",
				"毒.png",
				"丹.png",
				"骨.png",
				"毒.png",
				"影.png",
				"丹.png",
				"毒.png",
				"力.png",
				"力.png",
				"虫.png",
				"力.png",
				"虫.png",
				"虫.png",
				"丹.png",
				"甲.png",
				"影.png",
				"水.png",
				"甲.png",
				"毒.png",
				"草.png",
				"影.png",
				"力.png",
				"力.png",
				"力.png",
				"骨.png",
				"影.png",
				"丹.png",
				"虫.png",
				"兽.png",
				"兽.png",
				"兽.png",
				"蟒.png",
			],
			card: [],
			skill: [],
			audio: [],
		},
	};
	lib.character["狼"] = {"sex":"none","group":"qun","hp":3,"maxHp":3,"hujia":0,"skills":["扑咬"],"img":"extension/蛊真人/狼.jpg","trashBin":["des:驭狼蛊召来的狼兽，只会扑咬"]};
	if (!lib.characterFilter) lib.characterFilter = {};
	lib.characterFilter["狼"] = () => false; // 召唤物永不出现在选将池
	return pack;
}
