import fs from "node:fs";
import path from "node:path";

// Standard 16-color ANSI codes (safe across light/dark terminal themes)
const R = "\x1b[0m";
const B = "\x1b[1m";
const FG = {
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
  gray: "\x1b[90m",
  brightRed: "\x1b[91m",
  brightGreen: "\x1b[92m",
  brightYellow: "\x1b[93m",
  brightBlue: "\x1b[94m",
  brightMagenta: "\x1b[95m",
  brightCyan: "\x1b[96m",
  brightWhite: "\x1b[97m",
};

const SEP = `${FG.gray} │ ${R}`;
const DOT = `${FG.gray} · ${R}`;

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function readGitBranchFast(dir) {
  if (!dir) return "";
  try {
    let cur = path.resolve(dir);
    for (let i = 0; i < 8; i++) {
      const dotGit = path.join(cur, ".git");
      if (fs.existsSync(dotGit)) {
        const stat = fs.statSync(dotGit);
        let headPath = "";
        if (stat.isDirectory()) {
          headPath = path.join(dotGit, "HEAD");
        } else if (stat.isFile()) {
          // Worktree / submodule: "gitdir: <path>"
          const raw = fs.readFileSync(dotGit, "utf8").trim();
          const m = raw.match(/^gitdir:\s*(.+)$/i);
          if (m) {
            const gitDir = path.resolve(cur, m[1].trim());
            headPath = path.join(gitDir, "HEAD");
          }
        }
        if (headPath && fs.existsSync(headPath)) {
          const head = fs.readFileSync(headPath, "utf8").trim();
          const refMatch = head.match(/^ref:\s*refs\/heads\/(.+)$/);
          if (refMatch) return refMatch[1];
          if (/^[0-9a-f]{7,40}$/i.test(head)) return head.slice(0, 7);
        }
        return "";
      }
      const parent = path.dirname(cur);
      if (parent === cur) break;
      cur = parent;
    }
  } catch {
    // Ignore fs errors
  }
  return "";
}

function formatState(state) {
  const s = String(state || "idle").toLowerCase();
  switch (s) {
    case "idle":
      return `${FG.brightGreen}${B}● READY${R}`;
    case "working":
      return `${FG.brightCyan}${B}◐ WORKING${R}`;
    case "tool_use":
      return `${FG.brightMagenta}${B}⚙ TOOL${R}`;
    case "reviewing":
      return `${FG.brightYellow}${B}◉ REVIEW${R}`;
    case "thinking":
      return `${FG.brightYellow}${B}◆ THINKING${R}`;
    case "initializing":
      return `${FG.gray}${B}○ INIT${R}`;
    case "authenticating":
      return `${FG.brightYellow}${B}◈ AUTH${R}`;
    case "error":
      return `${FG.brightRed}${B}✖ ERROR${R}`;
    default:
      return `${FG.brightWhite}${B}● ${s.toUpperCase()}${R}`;
  }
}

function formatMode(cycleMode) {
  if (!cycleMode) return "";
  const m = String(cycleMode).toLowerCase();
  if (m === "auto") return `${FG.brightGreen}auto${R}`;
  if (m === "plan") return `${FG.brightYellow}plan${R}`;
  if (m === "accept-edits") return `${FG.brightCyan}accept-edits${R}`;
  return `${FG.white}${cycleMode}${R}`;
}

function formatModel(model) {
  if (!model || typeof model !== "object") return `${FG.gray}no-model${R}`;
  let name = model.display_name || model.id || "unknown";
  if (model.effort && !/\([^)]+\)\s*$/.test(name)) {
    const eff = String(model.effort);
    name += ` (${eff.charAt(0).toUpperCase()}${eff.slice(1)})`;
  }
  return `${FG.brightMagenta}${B}${name}${R}`;
}

function formatTokens(n) {
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return "";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(Math.round(n));
}

function renderBar(pct, len = 10, invertColor = false) {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  let color;
  if (invertColor) {
    // Remaining quota: high=green, mid=yellow, low=red
    color =
      clamped <= 20
        ? FG.brightRed
        : clamped <= 50
          ? FG.brightYellow
          : FG.brightGreen;
  } else {
    // Context usage: low=cyan, mid=yellow, high=red
    color =
      clamped >= 85
        ? FG.brightRed
        : clamped >= 60
          ? FG.brightYellow
          : FG.brightCyan;
  }

  const exact = (clamped / 100) * len;
  const full = Math.floor(exact);
  const rem = exact - full;

  let bar = "";
  for (let i = 0; i < len; i++) {
    if (i < full) {
      bar += "█";
    } else if (i === full && full < len) {
      if (rem >= 0.75) bar += "▓";
      else if (rem >= 0.5) bar += "▒";
      else if (rem >= 0.25) bar += "░";
      else bar += "·";
    } else {
      bar += "·";
    }
  }
  return { bar: `${color}${bar}${R}`, color };
}

function formatDuration(seconds) {
  if (typeof seconds !== "number" || !Number.isFinite(seconds)) return "";
  if (seconds <= 0) return "now";
  if (seconds < 60) return "<1m";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return h > 0 ? `${d}d${h}h` : `${d}d`;
  if (h > 0) return m > 0 ? `${h}h${m}m` : `${h}h`;
  return `${m}m`;
}

function shortenBucketName(key) {
  const k = String(key || "").toLowerCase();
  const known = {
    "gemini-weekly": "Gem-W",
    "gemini-daily": "Gem-D",
    "gemini-5h": "Gem-5h",
    "gemini-pro": "GemPro",
    "gemini-flash": "Flash",
    "3p-weekly": "3p-W",
    "3p-5h": "3p-5h",
    "claude-weekly": "Claude-W",
    "claude-5h": "Claude-5h",
    claude: "Claude",
    gpt: "GPT",
  };
  if (known[k]) return known[k];

  return key
    .replace(/^antigravity[-_]/i, "")
    .replace(/[-_]?quota$/i, "")
    .replace(/weekly/i, "W")
    .replace(/daily/i, "D")
    .replace(/hourly/i, "H")
    .slice(0, 12);
}

function getBucketGroup(key) {
  const k = String(key || "").toLowerCase();
  if (k.includes("gemini")) return "gemini";
  if (
    k.startsWith("3p") ||
    k.includes("3p-") ||
    k.includes("3p_") ||
    k.includes("claude") ||
    k.includes("gpt") ||
    k.includes("openai") ||
    k.includes("anthropic")
  ) {
    return "3p";
  }
  return "other";
}

function getBucketWindowRank(key) {
  const k = String(key || "").toLowerCase();
  if (/(?:^|[-_])(5h|\d+h|hour|hourly|short|session)(?:$|[-_])/.test(k)) return 0;
  if (/(?:^|[-_])(1d|daily|day)(?:$|[-_])/.test(k)) return 1;
  if (/(?:^|[-_])(7d|weekly|week)(?:$|[-_])/.test(k)) return 2;
  return 3;
}

function filterEntriesByModel(entries, model) {
  const text = `${model?.id || ""} ${model?.display_name || ""}`.toLowerCase().trim();
  if (!text) return entries;

  if (text.includes("gemini")) {
    const matched = entries.filter((e) => getBucketGroup(e.key) === "gemini");
    return matched.length > 0 ? matched : entries;
  }

  if (text.includes("claude")) {
    const exact = entries.filter((e) => e.key.toLowerCase().includes("claude"));
    if (exact.length > 0) return exact;
  } else if (text.includes("gpt") || text.includes("openai")) {
    const exact = entries.filter((e) => {
      const k = e.key.toLowerCase();
      return k.includes("gpt") || k.includes("openai");
    });
    if (exact.length > 0) return exact;
  }

  const thirdParty = entries.filter((e) => getBucketGroup(e.key) === "3p");
  return thirdParty.length > 0 ? thirdParty : entries;
}

function formatQuota(quotaObj, maxBuckets = 2, compact = false, model = null) {
  if (!quotaObj || typeof quotaObj !== "object") return "";
  const allEntries = Object.entries(quotaObj)
    .filter(([, v]) => v && typeof v === "object" && !v.disabled)
    .map(([key, v]) => {
      const hasFrac =
        typeof v.remaining_fraction === "number" &&
        Number.isFinite(v.remaining_fraction);
      const frac = hasFrac
        ? Math.max(0, Math.min(1, v.remaining_fraction))
        : null;
      const amount =
        typeof v.remaining_amount === "number" &&
        Number.isFinite(v.remaining_amount)
          ? v.remaining_amount
          : null;

      let resetSec =
        typeof v.reset_in_seconds === "number" &&
        Number.isFinite(v.reset_in_seconds)
          ? v.reset_in_seconds
          : null;
      if (resetSec === null && v.reset_time) {
        const ts = Date.parse(v.reset_time);
        if (Number.isFinite(ts)) {
          resetSec = Math.max(0, Math.floor((ts - Date.now()) / 1000));
        }
      }

      return { key, frac, amount, resetSec };
    });

  if (allEntries.length === 0) return "";

  const entries = filterEntriesByModel(allEntries, model);

  entries.sort((a, b) => {
    const rankDiff = getBucketWindowRank(a.key) - getBucketWindowRank(b.key);
    if (rankDiff !== 0) return rankDiff;
    return (a.frac ?? 1) - (b.frac ?? 1);
  });

  const shown = entries.slice(0, maxBuckets);
  const hiddenCount = entries.length - shown.length;

  const parts = shown.map((item) => {
    const label = entries.length === 1 ? "Quota" : shortenBucketName(item.key);
    let valStr = "";
    let color = FG.brightGreen;

    if (item.frac !== null) {
      const pct = item.frac * 100;
      color =
        pct <= 20
          ? FG.brightRed
          : pct <= 50
            ? FG.brightYellow
            : FG.brightGreen;
      const pctText = pct < 10 && pct > 0 ? pct.toFixed(1) : Math.round(pct);
      valStr = `${color}${B}${pctText}%${R}`;
    } else if (item.amount !== null) {
      color = item.amount <= 0 ? FG.brightRed : FG.brightGreen;
      valStr = `${color}${B}${item.amount}${R}`;
    } else {
      valStr = `${FG.gray}--${R}`;
    }

    const dur = formatDuration(item.resetSec);
    const resetStr = dur ? ` ${FG.gray}(↻${dur})${R}` : "";

    if (entries.length === 1 && !compact && item.frac !== null) {
      const { bar } = renderBar(item.frac * 100, 6, true);
      return `${FG.gray}${label} ${R}${bar} ${valStr}${resetStr}`;
    }
    return `${FG.gray}${label} ${R}${valStr}${resetStr}`;
  });

  if (hiddenCount > 0) {
    parts.push(`${FG.gray}+${hiddenCount}${R}`);
  }
  return parts.join(DOT);
}

function formatContext(ctx, compact = false) {
  if (!ctx || typeof ctx !== "object") {
    return `${FG.gray}Ctx --${R}`;
  }
  const windowSize =
    typeof ctx.context_window_size === "number" && ctx.context_window_size > 0
      ? ctx.context_window_size
      : 0;
  const hasCurrentUsage =
    ctx.current_usage && typeof ctx.current_usage.input_tokens === "number";
  const usedTokens = hasCurrentUsage
    ? ctx.current_usage.input_tokens +
      (ctx.current_usage.cache_read_input_tokens || 0) +
      (ctx.current_usage.cache_creation_input_tokens || 0)
    : null;

  let pct = 0;
  if (usedTokens !== null && windowSize > 0) {
    pct = (usedTokens / windowSize) * 100;
  } else if (
    typeof ctx.used_percentage === "number" &&
    Number.isFinite(ctx.used_percentage)
  ) {
    pct = ctx.used_percentage;
  }
  pct = Math.max(0, Math.min(100, pct));

  const pctStr = pct < 10 && pct > 0 ? pct.toFixed(1) : Math.round(pct);
  const { bar, color } = renderBar(pct, compact ? 6 : 10, false);

  let detail = "";
  if (!compact && windowSize > 0) {
    const displayUsed =
      usedTokens !== null ? usedTokens : Math.round((pct / 100) * windowSize);
    detail = ` ${FG.gray}(${formatTokens(displayUsed)}/${formatTokens(windowSize)})${R}`;
  }

  return `${FG.gray}Ctx ${R}${bar} ${color}${B}${pctStr}%${R}${detail}`;
}

function main() {
  const raw = readStdin().trim();
  let data = {};
  if (raw) {
    try {
      data = JSON.parse(raw) || {};
    } catch {
      data = {};
    }
  }

  const cols =
    typeof data.terminal_width === "number" && data.terminal_width > 0
      ? data.terminal_width
      : 100;
  const isNarrow = cols < 76;

  // Line 1: State | Model | Mode | Dir (Git) | Tier
  const line1Parts = [formatState(data.agent_state), formatModel(data.model)];

  const modeStr = formatMode(data.cycle_mode);
  if (modeStr) line1Parts.push(modeStr);

  if (data.vim && data.vim.mode) {
    line1Parts.push(`${FG.brightYellow}${B}[${data.vim.mode}]${R}`);
  }

  if (!isNarrow) {
    const dirPath = data.workspace?.current_dir || data.cwd || "";
    const dirName = dirPath ? path.basename(dirPath) || dirPath : "";
    let branch = data.vcs?.branch || "";
    if (!branch && dirPath && (!data.vcs || data.vcs.type === "git")) {
      branch = readGitBranchFast(dirPath);
    }
    const dirty = data.vcs?.dirty ? `${FG.brightYellow}*${R}` : "";
    if (dirName || branch) {
      let loc = dirName ? `${FG.brightBlue}${dirName}${R}` : "";
      if (branch) {
        const bColor = data.vcs?.dirty ? FG.brightRed : FG.cyan;
        loc += `${loc ? " " : ""}${FG.gray}(${R}${bColor}${branch}${dirty}${FG.gray})${R}`;
      }
      line1Parts.push(loc);
    }

    if (data.plan_tier) {
      line1Parts.push(`${FG.gray}${data.plan_tier}${R}`);
    }
  }

  // Line 2: Context | Quota | Optional Cost / Tasks / Subagents / Sandbox
  const line2Parts = [formatContext(data.context_window, isNarrow)];

  const quotaStr = formatQuota(data.quota, isNarrow ? 1 : 2, isNarrow, data.model);
  if (quotaStr) line2Parts.push(quotaStr);

  const extras = [];
  if (
    !isNarrow &&
    data.cost &&
    typeof data.cost.total_usd === "number" &&
    data.cost.total_usd > 0
  ) {
    const prefix = data.cost.estimated ? "~$" : "$";
    extras.push(`${FG.gray}${prefix}${FG.white}${data.cost.total_usd.toFixed(2)}${R}`);
  }

  if (Array.isArray(data.subagents) && data.subagents.length > 0) {
    const running = data.subagents.filter((s) => s?.status === "running").length;
    extras.push(
      `${FG.gray}sub:${FG.brightCyan}${running > 0 ? `${running}/${data.subagents.length}` : data.subagents.length}${R}`
    );
  }
  if (typeof data.task_count === "number" && data.task_count > 0) {
    extras.push(`${FG.gray}bg:${FG.brightYellow}${data.task_count}${R}`);
  }
  if (!isNarrow && typeof data.artifact_count === "number" && data.artifact_count > 0) {
    extras.push(`${FG.gray}art:${FG.white}${data.artifact_count}${R}`);
  }
  if (data.sandbox?.enabled) {
    extras.push(`${FG.green}sandbox${R}`);
  }
  if (extras.length > 0) {
    line2Parts.push(extras.join(DOT));
  }

  const l1 = line1Parts.join(SEP);
  const l2 = line2Parts.join(SEP);

  if (isNarrow) {
    process.stdout.write(`${l1}\n${l2}\n`);
  } else {
    process.stdout.write(`${FG.gray}╭─${R} ${l1}\n${FG.gray}╰─${R} ${l2}\n`);
  }
}

try {
  main();
} catch {
  // Never fail with non-zero exit code so agy never disables the status line
  process.stdout.write(`${FG.gray}● agy${R}\n`);
}
