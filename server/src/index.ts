import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve, normalize } from "node:path";
import { parseCookies } from "./auth.ts";
import { handleApi, type ApiRequest } from "./routes.ts";
import { getDb } from "./db.ts";
import { seedAll } from "./seed.ts";

const PORT = Number(process.env.PORT ?? 8788);
const WEB_DIST = resolve(import.meta.dirname, "..", "..", "web", "dist");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function readBody(req: any): Promise<any> {
  return new Promise((resolveBody) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > 2 * 1024 * 1024) {
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      if (chunks.length === 0) return resolveBody(null);
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        resolveBody(null);
      }
    });
    req.on("error", () => resolveBody(null));
  });
}

function safeJoin(root: string, pathname: string): string | null {
  const clean = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "");
  const target = join(root, clean);
  if (!target.startsWith(root)) return null;
  return target;
}

// 首次启动自动建表并写入种子内容（幂等）
getDb();
seedAll();

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const pathname = url.pathname;

  if (pathname.startsWith("/api/")) {
    const apiReq: ApiRequest = {
      method: req.method ?? "GET",
      path: pathname,
      query: url.searchParams,
      body: req.method === "GET" || req.method === "DELETE" ? null : await readBody(req),
      cookies: parseCookies(req.headers.cookie),
      ip: (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.socket.remoteAddress || "local",
    };
    const result = await handleApi(apiReq);
    const headers: Record<string, string> = { "Cache-Control": "no-store", ...(result.headers ?? {}) };
    if (typeof result.body === "string") {
      res.writeHead(result.status, { "Content-Type": "text/plain; charset=utf-8", ...headers });
      res.end(result.body);
      return;
    }
    res.writeHead(result.status, { "Content-Type": "application/json; charset=utf-8", ...headers });
    res.end(JSON.stringify(result.body));
    return;
  }

  // 静态资源与 SPA 回退
  if (existsSync(WEB_DIST)) {
    let target = safeJoin(WEB_DIST, pathname === "/" ? "/index.html" : pathname);
    if (!target || !existsSync(target) || statSync(target).isDirectory()) target = join(WEB_DIST, "index.html");
    if (existsSync(target)) {
      const ext = extname(target).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] ?? "application/octet-stream", "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600" });
      res.end(readFileSync(target));
      return;
    }
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(
    `<!doctype html><meta charset="utf-8"><title>启明舱 Vesper Pod</title><body style="font-family:'Microsoft YaHei',sans-serif;padding:40px;line-height:1.8"><h1>启明舱 Vesper Pod API 已启动</h1><p>前端尚未构建，请运行 <code>npm run build</code> 后刷新，或运行 <code>npm run dev</code> 打开 <code>http://localhost:5173</code>。</p><p>健康检查：<a href="/api/health">/api/health</a></p></body>`,
  );
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`启明舱 Vesper Pod 服务已启动： http://127.0.0.1:${PORT}`);
});
