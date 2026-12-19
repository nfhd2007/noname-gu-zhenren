import fs from "node:fs";
let expr = process.argv[2];
if (expr === "-f") expr = fs.readFileSync(process.argv[3], "utf8");
const timeoutMs = Number(process.env.CDP_TIMEOUT || 60000);
const targets = await fetch("http://127.0.0.1:9222/json").then((r) => r.json());
const page = targets.find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
const result = await new Promise((resolve, reject) => {
	const timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
	ws.onopen = () =>
		ws.send(
			JSON.stringify({
				id: 1,
				method: "Runtime.evaluate",
				params: { expression: expr, returnByValue: true, awaitPromise: true },
			})
		);
	ws.onmessage = (ev) => {
		const d = JSON.parse(ev.data);
		if (d.id === 1) {
			clearTimeout(timer);
			resolve(d);
			ws.close();
		}
	};
	ws.onerror = (e) => {
		clearTimeout(timer);
		reject(new Error(String(e.message || e)));
	};
});
console.log(JSON.stringify(result.result, null, 2));
