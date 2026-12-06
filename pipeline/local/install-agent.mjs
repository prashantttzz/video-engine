// Installs and starts the build agent as a systemd user service (starts with your login, restarts on crash).
//   node pipeline/local/install-agent.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { PIPE } from "./lib.mjs";

const dir = path.join(process.env.HOME, ".config/systemd/user");
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(path.join(PIPE, "logs"), { recursive: true });
fs.copyFileSync(path.join(PIPE, "local/tlf-agent.service"), path.join(dir, "tlf-agent.service"));
execFileSync("systemctl", ["--user", "daemon-reload"]);
execFileSync("systemctl", ["--user", "enable", "--now", "tlf-agent.service"]);
console.log(execFileSync("systemctl", ["--user", "status", "tlf-agent.service", "--no-pager"], { encoding: "utf8" }).split("\n").slice(0, 4).join("\n"));
