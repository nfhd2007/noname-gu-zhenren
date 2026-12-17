import { lib, game, ui, get, ai, _status } from "noname";

// 本文件由 src/build.mjs 生成，请勿手改；要改技能请改 src/data/*.mjs
export const type = "extension";

export default function () {
	return {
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
		precontent: function precontent() {},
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
					"蜥屋蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["蜥屋"],
						img: "extension/蛊真人/蜥屋蛊.jpg",
						trashBin: ["des:屋蛊的一种，催动后周身浮现蜥蜴皮般的厚重屋壁"],
					},
					"铁骨蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["铁骨"],
						img: "extension/蛊真人/铁骨蛊.jpg",
						trashBin: ["des:催动后全身骨骼转成铁骨，硬抗刀兵"],
					},
					"清热蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["清热"],
						img: "extension/蛊真人/清热蛊.jpg",
						trashBin: ["des:治疗类蛊虫，专去火毒之症"],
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
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["熊本力"],
						img: "extension/蛊真人/棕熊本力蛊.jpg",
						trashBin: ["des:号称一熊之力，比蛮力天牛蛊更猛，也更吃真元"],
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
					"鳄力蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["鳄力"],
						img: "extension/蛊真人/鳄力蛊.jpg",
						trashBin: ["des:永久性增加一鳄之力，用得越久，力气越沉"],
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
					"大肚蛙": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["蛙腹"],
						img: "extension/蛊真人/大肚蛙.jpg",
						trashBin: ["des:肚子里另有宽敞空间，能存下大量杂物，缺点是每次吐东西都要叫一声"],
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
					"地听肉耳草": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["地听"],
						img: "extension/蛊真人/地听肉耳草.jpg",
						trashBin: ["des:需切掉一只耳朵，把肉耳草黏在伤口上长成新耳，侦察距离堪比三转蛊虫"],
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
					"纸鹤蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["纸鹤"],
						img: "extension/蛊真人/纸鹤蛊.jpg",
						trashBin: ["des:后勤类蛊虫，专门用来传信，也是进入三王传承中信王传承的钥匙"],
					},
					"留影存声蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["留影"],
						img: "extension/蛊真人/留影存声蛊.jpg",
						trashBin: ["des:靠吸食光芒和声音为生，只能记录一次，记下的画面却历久弥新"],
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
					"影殇蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["影殇"],
						img: "extension/蛊真人/影殇蛊.jpg",
						trashBin: ["des:持蛊者受多少伤，攻击者也要承受其中十分之一"],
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
					"石窍蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["石窍"],
						img: "extension/蛊真人/石窍蛊.jpg",
						trashBin: ["des:用一次就消失，把蛊师窍壁转成石壁，榨干空窍底蕴以换取瞬间巅峰"],
					},
					"游僵蛊": {
						sex: "none",
						group: "qun",
						hp: 1,
						maxHp: 1,
						hujia: 0,
						skills: ["游僵"],
						img: "extension/蛊真人/游僵蛊.jpg",
						trashBin: ["des:僵尸类蛊虫中最经典的一种，化身僵尸后只要定时吸血，就能苟且长存"],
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
					"蜥屋蛊": "蜥屋蛊",
					"铁骨蛊": "铁骨蛊",
					"清热蛊": "清热蛊",
					"蛮力天牛蛊": "蛮力天牛蛊",
					"熊力蛊": "熊力蛊",
					"棕熊本力蛊": "棕熊本力蛊",
					"花豕蛊": "花豕蛊",
					"鳄力蛊": "鳄力蛊",
					"骨枪蛊": "骨枪蛊",
					"骨竹蛊": "骨竹蛊",
					"寡妇蛛": "寡妇蛛",
					"红针蝎": "红针蝎",
					"生息草": "生息草",
					"生机叶": "生机叶",
					"草人蛊": "草人蛊",
					"净水蛊": "净水蛊",
					"酒囊花蛊": "酒囊花蛊",
					"饭袋草蛊": "饭袋草蛊",
					"大肚蛙": "大肚蛙",
					"黄骆天牛蛊": "黄骆天牛蛊",
					"地听肉耳草": "地听肉耳草",
					"龙丸蛐蛐蛊": "龙丸蛐蛐蛊",
					"纸鹤蛊": "纸鹤蛊",
					"留影存声蛊": "留影存声蛊",
					"闪光蛊": "闪光蛊",
					"溪流蛊": "溪流蛊",
					"隐石蛊": "隐石蛊",
					"影殇蛊": "影殇蛊",
					"青铜舍利蛊": "青铜舍利蛊",
					"十年寿蛊": "十年寿蛊",
					"石窍蛊": "石窍蛊",
					"游僵蛊": "游僵蛊",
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
							return event.card && get.name(event.card) == "sha" && event.num > 0 && event.player.countCards("he") > 0;
						},
						content: async function content(event, trigger, player) {
							await player.discardPlayerCard(trigger.player, "he", true);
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
							return event.card && get.name(event.card) == "sha" && !event.hasNature();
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
					"照明": {
						enable: "phaseUse",
						usable: 1,
						filter: function filter(event, player) {
							return game.hasPlayer((current) => current != player && current.countCards("h") > 0);
						},
						filterTarget: function filterTarget(card, player, target) {
							return target && target != player && target.countCards("h") > 0;
						},
						content: async function content(event, trigger, player) {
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
						filter: function filter(event) {
							return event.hasNature();
						},
						content: async function content(event, trigger) {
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
						content: async function content(event, trigger, player) {
							await player.chooseToGuanxing(2).set("prompt", "夜视：观看牌堆顶的两张牌，可调整其顺序").forResult();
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
							return get.name(event.card) == "sha";
						},
						content: async function content(event, trigger, player) {
							trigger.baseDamage = (trigger.baseDamage || 1) + 1;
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
						content: async function content(event, trigger, player) {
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
				trigger: { player: "damageBegin3" },
				filter(event) {
					return !event.hasNature();
				},
				forced: true,
				content(event) {
					event.num = Math.max(0, event.num - 1);
				},
				mod: {
					cardEnabled2(card) {
						if (get.name(card) === "shan") return false;
					},
				},
				ai: { neg: true },
			},
					"铁皮": {
				trigger: { player: ["damageBegin3", "phaseBegin"] },
				forced: true,
				filter(event, player) {
					if (event.name === "phaseBegin") return player.countMark("gu_armor") > 0;
					return player.countMark("gu_armor") < 1;
				},
				content(event, trigger, player) {
					if (trigger.name === "phaseBegin") {
						player.setMark("gu_armor", 0, false);
						return;
					}
					player.addMark("gu_armor", 1, false);
					event.num = Math.max(0, event.num - 1);
				},
				ai: { neg: true },
			},
					"青丝": {
				trigger: { player: "damageBegin3" },
				filter(event) {
					return !event.hasNature();
				},
				forced: true,
				content(event) {
					event.num = Math.max(0, event.num - 1);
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
					const result = await player.chooseToDiscard("he", "兽皮：弃置一张牌，令此伤害-1", 1).forResult();
					if (result.bool) event.num = Math.max(0, event.num - 1);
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
					"铁骨": {
				trigger: { player: "damageBegin3" },
				forced: true,
				content(event, trigger, player) {
					let cut = 1;
					if (player.countCards("h") > player.hp) cut += 1;
					event.num = Math.max(0, event.num - cut);
				},
				ai: { neg: true },
			},
					"清热": {
				trigger: { player: "damageBegin3" },
				forced: true,
				content(event) {
					if (event.hasNature()) event.num = Math.max(0, event.num - 1);
					else event.num += 1;
				},
			},
					"蛮力": {
				trigger: { player: ["phaseUseBegin", "damageBegin3"] },
				forced: true,
				filter(event) {
					if (event.name === "phaseUseBegin") return true;
					return event.card && get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (trigger.name === "phaseUseBegin") {
						player.setMark("gu_burst", 1, false);
						return;
					}
					if (player.countMark("gu_burst") > 0) {
						player.setMark("gu_burst", 0, false);
						event.num += 2;
					}
				},
			},
					"熊力": {
				trigger: { source: "damageBegin3" },
				forced: true,
				filter(event) {
					return event.card && get.name(event.card) === "sha";
				},
				content(event) {
					event.num += 1;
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
				filter(event, player) {
					if (event.name === "damageBegin3") {
						return !!event.card && get.name(event.card) === "sha" && player.countMark("gu_pay") > 0;
					}
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					if (event.name === "damageBegin3") {
						player.setMark("gu_pay", 0, false);
						event.num += 2;
						return;
					}
					const result = await player.chooseToDiscard("h", "棕熊本力：弃一张手牌，令本回合你的【杀】伤害+2", 1, true).forResult();
					if (result.bool) player.addMark("gu_pay", 1, false);
				},
				trigger: { source: "damageBegin3" },
				forced: true,
				ai: { order: 3, result: { player: 1 } },
			},
					"猪力": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					if (event.name === "damageEnd") {
						return !!event.card && get.name(event.card) === "sha" && event.num > 0;
					}
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					if (event.name === "damageEnd") {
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
					"鳄力": {
				trigger: { source: ["damageBegin3", "damageEnd"] },
				forced: true,
				filter(event, player) {
					if (!event.card || get.name(event.card) !== "sha") return false;
					if (event.name === "damageEnd") return event.num > 0 && player.countMark("gu_grow") < 3;
					return true;
				},
				content(event, trigger, player) {
					if (trigger.name === "damageEnd") {
						player.addMark("gu_grow", 1, false);
						return;
					}
					event.num += 1 + player.countMark("gu_grow");
				},
			},
					"骨枪": {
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
				content(event) {
					event.num += 1;
				},
			},
					"骨竹": {
				trigger: { source: "damageEnd" },
				forced: true,
				filter(event, player) {
					return !!event.card && get.name(event.card) === "sha" && event.num > 0 && event.player.countCards("h") > player.countCards("h");
				},
				async content(event, trigger, player) {
					await player.discardPlayerCard(trigger.player, "h", true);
				},
			},
					"蛛毒": {
				trigger: { source: "damageEnd", global: "phaseEnd" },
				forced: true,
				filter(event) {
					if (event.name === "damageEnd") return event.num > 0;
					return !!event.player && event.player.hasMark("gu_poison") && event.player.countMark("gu_poison") >= 2;
				},
				content(event, trigger, player) {
					if (trigger.name === "damageEnd") {
						trigger.player.addMark("gu_poison", 1, false);
						return;
					}
					const target = trigger.player;
					target.setMark("gu_poison", 0, false);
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
					await player.discardPlayerCard(trigger.player, "he", true);
				},
			},
					"生息": {
				trigger: { player: "damageEnd" },
				filter(event, player) {
					return player.getStorage("gu_recover", 0) < 1 && player.isDamaged();
				},
				forced: true,
				content(event, trigger, player) {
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
					if (!result.bool || !result.targets || !result.targets.length) return;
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
					"蛙腹": {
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
					"耐久": {
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return player.countCards("h") < player.getHandcardLimit();
				},
				content(event, trigger, player) {
					player.draw(1);
				},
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
					if (!result.bool || !result.targets || !result.targets.length) return;
					await result.targets[0].gain(card.cards, player);
					player.draw();
				},
				ai: { order: 1, result: { player: 1 } },
			},
					"留影": {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					if (event.name === "phaseEnd") return player.countMark("gu_view") > 0;
					return !player.hasMark("gu_view") && game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
				},
				async content(event, trigger, player) {
					if (event.name === "phaseEnd") {
						player.setMark("gu_view", 0, false);
						return;
					}
					const result = await player
						.chooseTarget("留影存声：观看一名其他角色的手牌，本回合你不能使用【杀】", (card, player, target) => {
							return target !== player && target.countCards("h") > 0;
						})
						.forResult();
					if (!result.bool || !result.targets || !result.targets.length) return;
					await player.viewHandcards(result.targets[0]);
					player.addMark("gu_view", 1, false);
				},
				trigger: { player: "phaseEnd" },
				forced: true,
				mod: {
					cardEnabled2(card, player) {
						if (get.name(card) === "sha" && player.countMark("gu_view") > 0) return false;
					},
				},
				ai: { order: 1, result: { player: 0.5 } },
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
					if (!result.bool || !result.targets || !result.targets.length) return;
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
				filter(event, player) {
					if (event.name === "phaseEnd") return player.countMark("gu_hide") > 0;
					return get.name(event.card) === "sha";
				},
				content(event, trigger, player) {
					if (trigger.name === "phaseEnd") {
						player.setMark("gu_hide", 0, false);
						return;
					}
					player.setMark("gu_hide", 1, false);
				},
			},
					"影殇": {
				trigger: { player: "damageEnd" },
				forced: true,
				filter(event, player) {
					return event.num > 0 && !!event.source && event.source !== player && event.source.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					await player.discardPlayerCard(trigger.source, "he", true);
				},
			},
					"舍利": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "metal",
				filter(event, player) {
					return true;
				},
				content(event, trigger, player) {
					player.awakenSkill("舍利");
					player.gainMaxHp(1);
					player.recover(1);
					player.addMark("gu_relic", 1, false);
				},
				mod: {
					cardEnabled2(card, player) {
						if (get.name(card) === "tao" && player.countMark("gu_relic") > 0) return false;
					},
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"寿元": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				filter(event, player) {
					return true;
				},
				content(event, trigger, player) {
					player.awakenSkill("寿元");
					player.gainMaxHp(2);
					player.recover(2);
					player.addMark("gu_life", 1, false);
				},
				mod: {
					maxHandcard(player, num) {
						return num - (player.countMark("gu_life") > 0 ? 2 : 0);
					},
				},
				ai: { order: 5, result: { player: 2 } },
			},
					"石窍": {
				enable: "phaseUse",
				usable: 1,
				limited: true,
				skillAnimation: true,
				animationColor: "orange",
				filter(event, player) {
					if (event.name === "phaseEnd") return player.hasMark("gu_desperate");
					return true;
				},
				content(event, trigger, player) {
					if (event.name === "phaseEnd") {
						if (player.countCards("he") > 0) player.chooseToDiscard("he", true);
						else player.loseHp(1);
						return;
					}
					player.awakenSkill("石窍");
					player.addMark("gu_desperate", 1, false);
					player.gainMaxHp(2);
					player.recover(2);
				},
				trigger: { player: "phaseEnd" },
				forced: true,
				ai: { order: 5, result: { player: 2 } },
			},
					"游僵": {
				trigger: { player: "dying" },
				forced: true,
				limited: true,
				skillAnimation: true,
				animationColor: "metal",
				filter(event, player) {
					return true;
				},
				async content(event, trigger, player) {
					player.awakenSkill("游僵");
					if (player.countCards("h") > 0) await player.discard(player.getCards("h"));
					player.recover(2 - player.hp);
					player.addMark("gu_zombie", 1, false);
				},
				mod: {
					maxHandcard(player, num) {
						return num - (player.countMark("gu_zombie") > 0 ? 1 : 0);
					},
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
					"铜皮": "铜皮",
					"铜皮_info": "锁定技，你受到的非属性伤害-1；你不能使用或打出【闪】。",
					"铁皮": "铁皮",
					"铁皮_info": "锁定技，你每回合受到的第一点伤害-1。",
					"青丝": "青丝",
					"青丝_info": "锁定技，你受到的非属性伤害-1；你的手牌上限-1。",
					"兽皮": "兽皮",
					"兽皮_info": "每当你受到伤害时，你可以弃置一张牌，令此伤害-1。",
					"蜥屋": "蜥屋",
					"蜥屋_info": "锁定技，其他角色计算与你的距离+2，你计算与其他角色的距离+2。",
					"铁骨": "铁骨",
					"铁骨_info": "锁定技，你受到的伤害-1；若你的手牌数大于体力值，改为-2。",
					"清热": "清热",
					"清热_info": "锁定技，你受到的属性伤害-1，受到的非属性伤害+1。",
					"蛮力": "蛮力",
					"蛮力_info": "锁定技，你的出牌阶段开始时，你获得「蛮力」；你本回合使用的第一张【杀】伤害+2，然后失去「蛮力」。",
					"熊力": "熊力",
					"熊力_info": "锁定技，你的【杀】伤害+1；你每回合只能使用一张【杀】。",
					"熊本力": "熊本力",
					"熊本力_info": "出牌阶段限一次，你可以弃置一张手牌，令本回合你的【杀】伤害+2。",
					"猪力": "猪力",
					"猪力_info": "出牌阶段限一次，你可以将一张手牌当【杀】使用；你使用的【杀】造成伤害后，你摸一张牌。",
					"鳄力": "鳄力",
					"鳄力_info": "锁定技，你的【杀】伤害+1；你每以【杀】造成一次伤害，此加成+1（最多+3）。",
					"骨枪": "骨枪",
					"骨枪_info": "锁定技，你使用【杀】无距离限制；你使用【杀】对有装备牌的角色伤害+1。",
					"骨竹": "骨竹",
					"骨竹_info": "锁定技，你的【杀】造成伤害后，若目标手牌数大于你，你弃置其一张手牌。",
					"蛛毒": "蛛毒",
					"蛛毒_info": "锁定技，你造成伤害后，令受伤角色获得一个「毒」标记；其回合结束时若「毒」达到2个，其失去1点体力并移去所有「毒」。",
					"蝎毒": "蝎毒",
					"蝎毒_info": "锁定技，你造成伤害后，你弃置受伤角色一张牌。",
					"生息": "生息",
					"生息_info": "锁定技，你受到伤害后，回复1点体力（每回合限一次）。",
					"生机": "生机",
					"生机_info": "出牌阶段限一次，你可以弃置一张牌，然后回复1点体力。",
					"草人": "草人",
					"草人_info": "你受到伤害后，可弃置一张手牌，进行一次判定，若结果为红色，你回复1点体力。",
					"净水": "净水",
					"净水_info": "出牌阶段限一次，你可以观看一名其他角色的手牌，并弃置其中一张黑色牌。",
					"花蜜": "花蜜",
					"花蜜_info": "出牌阶段限一次，你可以摸一张牌。",
					"饭袋": "饭袋",
					"饭袋_info": "出牌阶段限一次，你可以弃置一张手牌，令一名已受伤的角色回复1点体力。",
					"蛙腹": "蛙腹",
					"蛙腹_info": "回合结束时，你可以将至多两张手牌置于武将牌上；每有一张，你的手牌上限+1。",
					"耐久": "耐久",
					"耐久_info": "锁定技，回合结束时，若你的手牌数小于手牌上限，你摸一张牌。",
					"地听": "地听",
					"地听_info": "准备阶段，你可以观看一名其他角色的手牌。",
					"蛐蛐": "蛐蛐",
					"蛐蛐_info": "锁定技，你计算与其他角色的距离-1。",
					"纸鹤": "纸鹤",
					"纸鹤_info": "出牌阶段限一次，你可以将一张手牌交给一名其他角色（无距离限制），然后摸一张牌。",
					"留影": "留影",
					"留影_info": "出牌阶段限一次，你可以观看一名其他角色的手牌，若如此做，本回合你不能使用【杀】。",
					"闪光": "闪光",
					"闪光_info": "出牌阶段限一次，你可以弃置一张手牌，令一名其他角色弃置一张牌。",
					"溪流": "溪流",
					"溪流_info": "出牌阶段限一次，你可以弃置一张手牌，然后摸两张牌。",
					"隐石": "隐石",
					"隐石_info": "锁定技，其他角色计算与你的距离+1；你使用【杀】后，本回合此技能失效。",
					"影殇": "影殇",
					"影殇_info": "锁定技，你受到伤害后，伤害来源弃置一张牌。",
					"舍利": "舍利",
					"舍利_info": "限定技，出牌阶段，你可以令自己的体力上限+1并回复1点体力；之后你不能再使用【桃】。",
					"寿元": "寿元",
					"寿元_info": "限定技，出牌阶段，你可以令自己的体力上限+2并回复2点体力；之后你的手牌上限-2。",
					"石窍": "石窍",
					"石窍_info": "限定技，出牌阶段，你可以令自己的体力上限+2并回复2点体力；之后你每个回合结束时须弃置一张牌，若无牌可弃则失去1点体力。",
					"游僵": "游僵",
					"游僵_info": "限定技，当你进入濒死状态时，你可以弃置所有手牌，将体力回复至2点；之后你的手牌上限-1。",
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
				"骨.png",
				"毒.png",
				"力.png",
				"兽.png",
				"兽.png",
				"力.png",
				"力.png",
				"骨.png",
				"骨.png",
				"毒.png",
				"毒.png",
				"草.png",
				"草.png",
				"草.png",
				"水.png",
				"酒食.png",
				"酒食.png",
				"酒食.png",
				"酒食.png",
				"草.png",
				"虫.png",
				"虫.png",
				"虫.png",
				"虫.png",
				"水.png",
				"影.png",
				"影.png",
				"丹.png",
				"丹.png",
				"丹.png",
				"丹.png",
			],
			card: [],
			skill: [],
			audio: [],
		},
	};
}
