# dsh-pstack

**English** · [中文](README.zh.md) · [Documentation](docs/README.md)

Bring Lauren Tan's pstack engineering workflow to DeepSeek Harness. Enter `/pstack <task>` in an existing conversation to load skills on demand, assign models to development, debugging, optimization and review, and check execution and verification evidence before delivery.

## Features

- **On-demand workflow**: enter with `/pstack`, exit with `/pstack-off`, and keep the same conversation. A mode mark appears beside the composer while typing the command.
- **Roles and model pools**: five task roles and strong, medium and weak pools, with provider, model and reasoning-effort selection plus local CLI configuration.
- **Multi-agent discussion**: side-by-side columns show real participants, public progress, models, tool activity and conclusions. Collapse the discussion while keeping the main-agent summary visible.
- **Discussion controls**: choose 1–5 participants per round (default 3), with an optional user preference before continuation.
- **Preflight and delivery**: check session authorization and route availability, record explicit fallbacks, and run independent Codex CLI review. Missing, failed or stale evidence is `NOT_VERIFIED`.

## Install

In a conversation using the target DSH profile, call the host's `plugin_manager` tool to install a local checkout:

```text
plugin_manager install_bundle target=/absolute/path/to/this/checkout
```

This is a Harness tool call, not a shell command. See [installation](docs/GUIDE.md#install) for alternatives and linked-checkout updates. Installation does not configure model credentials.

## Quick start

1. Install the plugin and open **Settings → Plugins → dsh-pstack**.
2. Configure roles and pools as needed; `inherit` follows the current session model.
3. Enter a task in the conversation, for example:

   ```text
   /pstack Fix this project's export bug. Reproduce it, implement the fix and verify it.
   ```

4. Check the entry authorization result and actual participants. If user confirmation is enabled, choose a proposal after the discussion finishes.
5. Read the delivery result and verification evidence. Enter `/pstack-off` to return to ordinary conversation.

Committing `/pstack` also consents to writing catalogue-verified native child routes into the host policy when this top-level session has no policy. Existing policies remain unchanged; CLI and unavailable routes are excluded. See [entry, consent and exit](docs/GUIDE.md#entry-consent-and-exit).

## Roles and workflow

| Role | Purpose |
| --- | --- |
| Development and refactoring | Implement features and improve code structure |
| Bug fixing | Reproduce, locate and fix defects |
| Performance | Measure before optimizing |
| Hillclimbing | Improve a metric iteratively |
| Review and writing | Reviews, decisions and documentation |

Role settings guide delegation; configuring a role does not automatically launch a worker. See [settings](docs/GUIDE.md#settings) for pools, CLI paths and health checks, and [delivery and verification](docs/GUIDE.md#delivery-and-verification) for participation evidence and independent review.

## FAQ

**Which Harness versions are tested?**

Existing native integration verification uses DSH **0.2.2-rc.5**. See [compatibility](docs/COMPATIBILITY.md) for scope, optional services and fallback behavior; this is not a claim that every host version has been tested.

**Why can a listed model still be blocked?**

Catalogue metadata, credentials, session authorization and child-model selection support are separate checks. Editing settings does not expand an existing session policy. Read the reason reported by preflight.

**Does a successful health check verify the task?**

No. Health checks make small model requests and check CLI startup. Independent review also checks the report against the current source. The current review adapter supports Codex.

**Will discussion panels return after a restart?**

Panel and audit state are memory-only and clear on plugin reload. Original assistant messages remain in host history.

## Documentation and development

| Document | Contents |
| --- | --- |
| [Documentation index](docs/README.md) | User guides, development references and historical reports |
| [User guide](docs/GUIDE.md) | Installation, settings, authorization, discussion and verification |
| [Compatibility](docs/COMPATIBILITY.md) | Host dependencies, tested scope and limitations |
| [Development](docs/DEVELOPMENT.md) | Repository structure, checks and implementation contracts |

Run `npm run check` from the repository root for development checks. The source version is recorded in [package.json](package.json).

Packaging: `npm run check:pack` creates and validates an installable archive in `artifacts/`. [CI and release steps](docs/DEVELOPMENT.md#npm-packaging-and-ci).

## License and credits

This project uses the [MIT license](LICENSE). Upstream pstack is copyright Lauren Tan; see [NOTICE](NOTICE) and [LICENSES](LICENSES/) for attribution.
