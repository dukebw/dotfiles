import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const STORE_PATH =
  process.env.OPENCODE_PR_SESSIONS_FILE ||
  join(homedir(), ".local", "share", "pr-cockpit", "pr-sessions.json");

// Only record ownership on commands that create or update PRs (never read-only `gh pr view`).
const PR_WRITE_COMMAND =
  /\b(?:stack-pr\s+export|gh\s+pr\s+create|gh\s+stack\s+(?:submit|push|create))\b/;

const PR_URL_RE =
  /https:\/\/github\.com\/([a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+)\/pull\/(\d+)\b/g;

function extractText(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  if (Array.isArray(value)) return value.map(extractText).join("\n");
  const parts = [];
  for (const key of ["content", "output", "text", "stdout", "stderr"]) {
    if (key in value) parts.push(extractText(value[key]));
  }
  return parts.join("\n");
}

function readStore() {
  try {
    const raw = readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
}

function writeStore(entries) {
  mkdirSync(dirname(STORE_PATH), { recursive: true });
  const tmp = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(entries, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, STORE_PATH);
}

async function resolveRootSession(ctx, sessionID) {
  let currentID = sessionID;
  let info = null;
  for (let depth = 0; depth < 6 && currentID; depth++) {
    try {
      const response = await ctx.session.get({ sessionID: currentID });
      const data = response?.data ?? response;
      if (!data?.id) break;
      info = data;
      if (!data.parentID) break;
      currentID = data.parentID;
    } catch {
      break;
    }
  }
  return {
    sessionID: info?.id ?? sessionID,
    title: typeof info?.title === "string" ? info.title : null,
    directory:
      typeof info?.location?.directory === "string"
        ? info.location.directory
        : typeof info?.directory === "string"
          ? info.directory
          : ctx.location?.directory ?? null,
  };
}

export default {
  id: "brendanduke.pr-session-link",
  async setup(ctx) {
    await ctx.tool.hook("execute.after", async (event) => {
      try {
        if (!event || event.status !== "completed") return;
        if (event.tool !== "shell" && event.tool !== "bash") return;
        const command =
          typeof event.input?.command === "string" ? event.input.command : "";
        if (!PR_WRITE_COMMAND.test(command)) return;

        const output = extractText(event.result);
        if (!output.includes("github.com/")) return;

        const prKeys = new Set();
        for (const match of output.matchAll(PR_URL_RE)) {
          prKeys.add(`${match[1].toLowerCase()}#${match[2]}`);
        }
        if (prKeys.size === 0) return;

        const rawSessionID = event.sessionID;
        if (typeof rawSessionID !== "string" || !rawSessionID) return;

        const resolved = await resolveRootSession(ctx, rawSessionID);
        const now = new Date().toISOString();
        const store = readStore();
        for (const key of prKeys) {
          store[key] = {
            sessionID: resolved.sessionID,
            title: resolved.title,
            directory: resolved.directory,
            updatedAt: now,
          };
        }
        writeStore(store);
      } catch {
        // Never fail a shell tool call if linking fails.
      }
    });
  },
};
