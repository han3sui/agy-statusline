import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const args = new Set(process.argv.slice(2));
const uninstall = args.has("--uninstall");
const disable = args.has("--disable");
const stackWithDefault = args.has("--stack");

const settingsDir = path.join(os.homedir(), ".gemini", "antigravity-cli");
const settingsPath = path.join(settingsDir, "settings.json");
const scriptPath = path.join(__dirname, "statusline.mjs");

// Use forward slashes and quote if path contains spaces (safe in both cmd /c and sh -c)
const normalizedScript = scriptPath.replace(/\\/g, "/");
const commandStr = /\s/.test(normalizedScript)
  ? `node "${normalizedScript}"`
  : `node ${normalizedScript}`;

let settings = {};
if (fs.existsSync(settingsPath)) {
  const raw = fs.readFileSync(settingsPath, "utf8").trim();
  if (raw) {
    settings = JSON.parse(raw);
  }
} else {
  fs.mkdirSync(settingsDir, { recursive: true });
}

if (uninstall) {
  delete settings.statusLine;
  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n", "utf8");
  console.log(`Removed statusLine from ${settingsPath}`);
  process.exit(0);
}

settings.statusLine = {
  type: "command",
  command: commandStr,
  enabled: !disable,
  padding: 0,
  stack_with_default: stackWithDefault,
};

fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n", "utf8");
console.log(`Updated ${settingsPath}`);
console.log(`statusLine.command = ${commandStr}`);
console.log(`statusLine.enabled = ${!disable}, stack_with_default = ${stackWithDefault}`);
