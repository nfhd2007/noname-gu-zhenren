// tests/open.js —— 全自动开一局「单挑」（选将用双击确认），供 tests/auto.mjs 使用
// 用法：node tests\cdp.mjs -f tests\open.js
// 已在对局中会直接返回当前状态，可重复运行。
(async () => {
	const { game } = await import("/noname/game/index.js");
	const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
	const ready = () => game.players.length >= 2 && game.players.every((p) => p && p.name && p.hp > 0);
	if (ready()) return "已在对局中：" + game.players.map((p) => p.name + " " + p.hp + "/" + p.maxHp).join(" vs ");

	const click = (pred) => {
		const el = [...document.querySelectorAll(pred.sel)].find(pred.test);
		if (el) {
			el.click();
			return true;
		}
		return false;
	};

	if (!click({ sel: "div.splashtext", test: (e) => e.textContent.trim() === "单挑" })) return "找不到主菜单「单挑」";
	await sleep(4000);
	click({ sel: ".control div", test: (e) => e.textContent.trim() === "先手" });
	await sleep(5000);
	const gu = [...document.querySelectorAll(".dialog .button")].filter((b) => /蛊/.test(b.textContent));
	if (!gu.length) return "选将框里没有蛊真人武将";
	gu[0].click();
	await sleep(1500);
	gu[0].click(); // 第二次点击 = 确认
	await sleep(4000);
	return ready()
		? "开局成功：" + game.players.map((p) => p.name + " " + p.hp + "/" + p.maxHp).join(" vs ")
		: "开局失败：players=" + game.players.length + " 当前事件=" + (globalThis._status && _status.event && _status.event.name);
})();
