# dotfiles

My macOS development environment configuration.

## Quick Start

```bash
# Clone the repo
git clone git@github.com:dukebw/dotfiles.git ~/dotfiles

# Run the installer
cd ~/dotfiles && ./install.sh
```

## What's Included

### CLI Tools (via Homebrew)
- fd, ripgrep, fzf - fast search tools
- neovim - editor
- zellij - terminal multiplexer
- git-delta - beautiful git diffs
- tmux, pyenv, and more

### GUI Apps
- Amethyst - tiling window manager
- Discord, Slack, Linear
- XQuartz - X11 for SSH clipboard
- Hack Nerd Font Mono

### Development Environment
- oh-my-zsh with vi-mode
- pyenv + Python 3.12
- nvm + Node.js
- pnpm
- Rust + cargo tools (tokei, tree-sitter-cli)
- Kubernetes pod remote execution with Mutagen sync

### Config Files
- `zsh/.zshrc` - shell configuration
- `git/.gitconfig` - git with delta integration
- `zellij/config.kdl` - zellij terminal multiplexer
- `opencode/opencode.json` - OpenCode config (`~/.config/opencode/opencode.jsonc` is written by `baseten grid setup`, holds an API key, and is not tracked)
- `opencode/commands/` - global OpenCode slash commands
- `.claude/skills/opencode-remote/SKILL.md` - private remote OpenCode runbook
- `launchd/ai.opencode.web.plist` - OpenCode 2 managed-service availability monitor
- `launchd/ai.opencode.update.plist` - daily OpenCode 2 stable updater
- `launchd/ai.gh-stack.upstream-sync.plist` - daily upstream sync for `dukebw/gh-stack`
- `ssh/config.template` - X11 forwarding for Coder

### Remote Helpers
- `bin/rexec` - run commands in a configured Kubernetes pod over an SSH shim
- `bin/r` - flush local changes with Mutagen, run remote command, and capture local logs
- `bin/rlog` - run remote command and mirror logs from `/home/ubuntu/shared/logs`
- `bin/b10-gpu` - list the GPU containers you own (the query behind `gpu-fleet`)
- `bin/setup-b200-shared-sync` - setup Mutagen one-way sync from remote shared dir
- `bin/opencode` - OpenCode 2 shim backed by the versioned local installation
- `bin/opencode-mcp-remote` - compatibility bridge for older remote MCP servers
- `bin/opencode-update` - install official OpenCode stable releases and verify server health
- `bin/opencode-web-server` - keep the native OpenCode 2 service available for Tailscale Serve
- `bin/gh-stack-upstream-sync` - validate and synchronize `github/gh-stack` into the fork
- `bin/review-pr` - prepare a PR worktree and open GitHub review plus full-PR Diffview in Zellij
- `bin/here-now-publish` - publish and version internal artifacts through here-now

## PR review

Run `gh dash` and press `R` on a PR, or run `review-pr 28978` directly.
The launcher uses `~/work/baseten-pr28978/` for the Baseten worktree and opens a
Zellij tab with `gh pr-review` and Neovim Diffview focused on the full PR diff,
including patch files, Dockerfiles, tests, and deployment configuration. Other
repositories use `~/work/<repo>-pr<number>/`.

For SGLang patch or source-pin changes, the launcher reconstructs both the PR's
merge-base stack and proposed stack using `bin/sglang_dev.py` from the main
`~/work/baseten/` checkout. The proposed SGLang checkout lives under the PR's
`mp/baseten_dynamo/cache_aware_routing_trtllm/sglang/`. Upstream source pins are
cached in `~/work/sglang-review.git`; reopening the same revision reuses the
applied trees. Local edits or unexpected commits stop refresh rather than being
overwritten. Preparation state and the Zellij layout live in the worktree's Git
metadata directory.

Historical numbered patch stacks are converted to `series` order only in temporary
snapshots, so reviews also work across the manifest migration.

FlashInfer patch changes add an **Applied FlashInfer source** pane. Each side
uses the published wheel version asserted in `gpu.sglang.Dockerfile` and replays
the direct FlashInfer patch commands in Dockerfile order, including the NVFP4
adapter. Downloads are SHA-256 checked and cached in `~/work/flashinfer-review/`.
The reconstructed package lives in the review's Git metadata, leaving the PR
worktree clean. Docker builds and install scripts are never executed.

Applied-source panes sit collapsed in the same stack as **Full PR diff**; a PR
can have both SGLang and FlashInfer views. Use `Alt-j` / `Alt-k` to switch, then
press Enter to launch the applied view at its expanded size. These views compare
the reconstructed source trees, including upstream changes when a pin changes.
GitHub comments attach to the original PR paths, including the patch files. In
`gh pr-review`, `S` opens review submission, `Tab` switches between review type
and body, and `Ctrl-S` submits.

Requirements: `gh`, the `yukikotani231/gh-pr-review` extension, Python 3.12+,
Zellij, and Neovim with Diffview. Use `review-pr 28978 --prepare-only` to prepare
the workspace without opening views.

For pasted text or multiple PRs, run `rp` (or `review-pr --clipboard`) to parse
the clipboard, or pass text directly:

```sh
rp
review-pr 'https://github.com/basetenlabs/baseten/pull/28978 and org/repo#42'
pbpaste | review-pr
```

To review an entire GitHub stack, use `rp-stack`:

```sh
rp-stack 49975
rp-stack https://github.com/basetenlabs/baseten/pull/49975
rp-stack
```

`rp-stack` is deterministic and does not use LLM extraction; pass explicit PR
numbers, URLs, or `owner/repo#number` refs (or put them on the clipboard). It
reads the PR's GitHub stack (`stack` on the REST pull request API and
`/repos/{owner}/{repo}/stacks/{number}`), expands it bottom-to-top, and opens
one review tab per PR. A PR outside a stack just reviews that PR.

Supported references are GitHub `/pull/<number>` URLs, `owner/repo#number`, and
bare `#number` (using `--repo`, defaulting to `basetenlabs/baseten`). References
are deduplicated case-insensitively in first-seen order, shown for one
confirmation, and opened as one review tab per PR. Text containing only explicit
references is parsed locally. If no explicit reference is found, or prose
contains additional `PR 123` mentions, `review-pr` asks
`deepseek-ai/DeepSeek-V4.1-Flash-1214` on Baseten Model APIs for strict JSON
extraction and accepts only candidates whose verbatim evidence contains the PR
number. Configure with
`REVIEW_PR_LLM_BASE_URL`, `REVIEW_PR_LLM_MODEL`, `REVIEW_PR_LLM_API_KEY`
(falling back to `BASETEN_API_KEY`, including from `~/.env`), and
`REVIEW_PR_LLM_REASONING_EFFORT`; use `--llm`/`--no-llm` to force or disable,
and `--yes` to skip confirmation.

### Agent review

Press `A` in gh-dash or run `review-pr 28978 --ai` to open both the normal manual
review tab and an interactive OpenCode review tab. The manual diff stays focused
while the AI reviews in the other tab. Preparation and refresh use the same safety
checks as `R`: local edits or unexpected commits stop refresh rather than being
overwritten. OpenCode starts with your normal settings and the prompt:
`Review PR basetenlabs/baseten#28978 in this git worktree.`

To return later, run `opencode session list` from the worktree, then open the
desired session with `opencode ~/work/baseten-pr28978 --session <session-id>`.

## Remote OpenCode

The remote OpenCode setup uses one native OpenCode 2 background service on
localhost. Laptop `oc`, ordinary CLI commands, and the browser share that
service; a LaunchAgent keeps it available and the Mac awake. The browser
reaches it through private Tailscale Serve HTTPS. Tailscale is the remote
access boundary; native service credentials stay in owner-only local files.
No credentials, tailnet identity, or URL are committed.
Generated static reports are published to centrally hosted here-now rather
than served from this Mac.

See [the remote OpenCode skill](.claude/skills/opencode-remote/SKILL.md) for the
architecture, secure installation, daily workflow, and troubleshooting.

### Automatic updates

The daily updater checks `@opencode/cli@latest` at 04:00, installs the official release,
atomically activates it, and restarts the native service. It verifies the authenticated
`/api/info` response and restores the previous installation if health checks fail.
The current and previous installations are retained; older versions are removed.
Details are written to `~/Library/Logs/opencode-update.log`.

`opencode-update --no-restart` still activates the selected binary on disk, so it is
not a dry run. Reopen terminal clients after an update so their versions match the
shared service.

## Kubernetes Pod Remote Execution

The main remote loop is local editing plus remote execution in a Kubernetes pod:

```text
Local editor/Git/kubeconfig
  |
  | Mutagen one-way sync over SSH
  v
Kubernetes pod workdir
  |
  | command runs through ssh -> kubectl port-forward -> pod sshd
  v
stdout/stderr mirrored to local logs
```

Quick commands:

```bash
rexec --setup -p <key>   # install/start pod SSH shim and Mutagen session
r nvidia-smi             # sync then run in the default pod
r -p 21ca docker ps      # target another pod by registry key
rexec --pods             # list the pod registry
rexec --tty bash         # interactive shell in the remote workdir
```

Config is local-only because it is machine- and pod-specific, and splits in
two (ADR 0002): a global pod registry (`~/.config/rexec/pods.yaml`: pod key →
k8s pod name, ssh alias, tunnel port) and a per-worktree `.rexec.yaml` with
sync facts only. Pod selection: `-p/--pod`, then `$REXEC_POD`, then the
registry default. Tooling can provide both `REXEC_LOCAL_ROOT` and
`REXEC_WORKDIR` for a config-free one-off invocation. See
[`docs/rexec-kubernetes-pod.md`](docs/rexec-kubernetes-pod.md) for architecture
diagrams, setup, security model, config shape, and troubleshooting.
For MP dev pods, which `intertubin` creates and manages, that guide uses
`/node-storage/rexec/<repo>` for the disposable Mutagen replica.

## Baseten GPU Dev Helpers

`b10-gpu fleet` lists the GPU containers you own; `gpu-fleet` builds on it. For
node, GPU, and dev-pod management, use `intertubin`.

It uses the current `kubectl` context selected by `rcli select` and the matching
rcli-generated kubeconfig under `~/.rcli/kubeconfig/`. See
[`docs/b10-gpu.md`](docs/b10-gpu.md) for details.

## Remote Log Sync

One-time setup:

```bash
setup-b200-shared-sync
```

Run remote commands with auto-mirrored logs:

```bash
rlog --label deepseek -- ./bazelw run --config=disable-lint //max/tests/integration/tools:generate_llm_logits -- \
  --framework max --pipeline deepseek-ai/DeepSeek-R1 --device gpu:0,1,2,3,4,5,6,7 \
  --encoding float8_e4m3fn --output /home/ubuntu/shared/logs/deepseek/output.json
```

Logs appear locally under `~/shared/b200-hydra/logs/<label>/<run-id>/`.

## Manual Steps After Install

1. Copy SSH keys from another machine
2. Create `~/.config/rexec/pods.yaml` (pod registry) and a `.rexec.yaml` in
   each synced worktree
3. Run `rexec --setup -p <key>` from the local repo you want synced
4. iTerm2: Set font to "Hack Nerd Font Mono", style "No Title Bar"
5. System Settings -> Keyboard -> Shortcuts: Set Ctrl+N for Desktop N

## Neovim

Neovim config is managed separately at [dukebw/kickstart.nvim](https://github.com/dukebw/kickstart.nvim).
