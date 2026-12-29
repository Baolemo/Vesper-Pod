// 开发模式：同时启动 API（8788）与 Vite 前端（5173）
// 运行：node scripts/dev.mjs
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const isWin = process.platform === "win32";

if (!existsSync(resolve(root, "node_modules"))) {
  console.error("请先运行 npm install");
  process.exit(1);
}

const api = spawn(process.execPath, ["server/src/index.ts"], { cwd: root, stdio: "inherit", env: { ...process.env, PORT: process.env.PORT ?? "8788" } });
const web = spawn(isWin ? "npx.cmd" : "npx", ["vite", "--config", "web/vite.config.ts"], { cwd: root, stdio: "inherit", shell: isWin });

const stop = () => {
  api.kill();
  web.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
api.on("exit", () => console.log("API 已退出"));
web.on("exit", () => console.log("前端开发服务器已退出"));
console.log("\n开发模式已启动：\n  API  : http://127.0.0.1:8788\n  前端 : http://127.0.0.1:5173\n");
