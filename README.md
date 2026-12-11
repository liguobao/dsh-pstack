# dsh-pstack

**English** · [中文](README.zh.md)

pstack for DeepSeek Harness: an installable bundle that adds the `/pstack` skill, five configurable roles and three model pools, a settings card, and a 土豆姐姐 (Poteto) mark that sits at the left of the composer once you type the command.

## Install

```sh
# from the profile that should own it
plugin_manager install_bundle target=/absolute/path/to/this/checkout
```

Or add the row yourself in the profile's `cordis.patch.yml`:

```yaml
- id: skill-pstack
  name: dsh-pstack
```

From npm, once published: `plugin_manager install_bundle target=dsh-pstack`.

After editing a linked checkout, reinstall: `remove_bundle` then `install_bundle`. Linked packages do not hot-reload.

## Use

- **`/pstack`** — a skill entry point. Write `/pstack <task>` to load the workflow and active settings into this conversation. Typing previews the mark; a committed skill load confirms entry.
- **Entry consent** — committing `/pstack` also authorizes catalogue-verified configured native child routes when this top-level session has no policy. Existing policies stay unchanged; CLI and unavailable routes are excluded. The entry reply reports the actual outcome. No second command is needed.
- **`/pstack-off`** — a native command, without arguments. It waits for idle and exits without a model turn, compacting long history once and skipping short conversations. Subsequent requests stay in the same agent.
- **Parallel collaboration** — a dedicated collapsible discussion title sits in the transcript outside the tool-call group. Real agents appear side by side with public progress, model, tool activity and conclusion; the main-agent summary stays below. Narrow windows scroll horizontally. Older hosts retain the tool-panel fallback.
- **Discussion settings** — choose 1–5 concurrent agents (default 3), and optionally require a user preference before continuation. Eligible proposals show “我更倾向这个方案” buttons at the bottom of their columns.
- **Session preflight and delivery** — `pstack_preflight` separates global model metadata from session authorization and exposes blocked/fallback routing. The configured Codex CLI runs through `pstack_verify`; `pstack_closeout` checks the reviewer, decision row and current source fingerprint. Missing, failed or stale evidence is `NOT_VERIFIED`. Other CLI adapters report unsupported rather than inventing a verdict.
- **Settings** — the plugin's row in Settings → Plugins opens a card: five roles with provider → model → reasoning-effort selectors and three capability pools; local CLIs as role owners; a verification CLI; a multi-model review panel; and the gate that keeps collaboration off until `/pstack` is declared.

## Verify

```sh
node scripts/check-assets.mjs
node scripts/check-links.mjs
node scripts/check-decisions.mjs
```

## Docs

- [Documentation](docs/README.md) — current guides and maintenance references
- [Guide](docs/GUIDE.md) — roles, authorization, collaboration and delivery
- [Development](docs/DEVELOPMENT.md) — implementation boundaries and checks
- [Compatibility](docs/COMPATIBILITY.md) — tested host contracts and limitations

## Credit

pstack is MIT, copyright Lauren Tan. See `NOTICE` and `LICENSES`.
