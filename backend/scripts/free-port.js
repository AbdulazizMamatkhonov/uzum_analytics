/**
 * Kills whatever is LISTENING on PORT (default 4000).
 * Stops "EADDRINUSE" when an old node.exe survives a crashed nodemon / closed terminal.
 */
const { execSync } = require("child_process");

const port = String(process.env.PORT || 4000);

function freePortWindows() {
  let out;
  try {
    out = execSync("netstat -ano", { encoding: "utf8", maxBuffer: 1024 * 1024 });
  } catch {
    return;
  }
  const pids = new Set();
  for (const line of out.split("\n")) {
    const t = line.trim();
    if (!t.startsWith("TCP")) continue;
    if (!t.includes("LISTENING")) continue;
    if (!t.includes(`:${port}`)) continue;
    const parts = t.split(/\s+/).filter(Boolean);
    const pid = parts[parts.length - 1];
    if (/^\d+$/.test(pid)) pids.add(pid);
  }
  for (const pid of pids) {
    try {
      execSync(`taskkill /F /PID ${pid}`, { stdio: "ignore" });
      console.log(`[free-port] Stopped PID ${pid} (was using port ${port})`);
    } catch {
      /* ignore */
    }
  }
}

function freePortUnix() {
  try {
    const out = execSync(`lsof -ti:${port}`, { encoding: "utf8" });
    for (const pid of out.split(/\s+/).filter(Boolean)) {
      try {
        execSync(`kill -9 ${pid}`, { stdio: "ignore" });
        console.log(`[free-port] Stopped PID ${pid} (was using port ${port})`);
      } catch {
        /* ignore */
      }
    }
  } catch {
    /* no listener */
  }
}

if (process.platform === "win32") {
  freePortWindows();
} else {
  freePortUnix();
}
