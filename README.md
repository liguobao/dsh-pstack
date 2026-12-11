# dsh-pstack

**English** · [中文](README.zh.md) · [Documentation](docs/README.md)

A port of Lauren Tan's pstack workflow for DeepSeek Harness, with task-specific models, multi-agent discussion and delivery verification.

- Five task roles and strong, medium and weak model pools, with reasoning-effort and local CLI configuration.
- 1–5 agents per discussion, public progress and conclusions, and optional user selection before continuing.
- Session route preflight and independent Codex CLI review; missing or stale evidence is marked `NOT_VERIFIED`.

## Install

Open **Plugins → Add plugin** in Harness and enter this GitHub source:

```text
github:liguobao/dsh-pstack#main
```

Confirm installation, enable the plugin and restart if prompted. Configure it on the **Plugins → dsh-pstack** detail page.

The npm package with the same name does not identify this fork; use the repository above. See [installation](docs/GUIDE.md#install) for CLI, local installation and updates.

## Use

```text
/pstack Fix this project's export bug. Reproduce it, implement the fix and verify it.
```

Configure roles and pools as needed; `inherit` follows the session model. Role settings guide delegation and do not automatically launch workers.

When you commit `/pstack`, the plugin authorizes configured, catalogue-verified native child routes if the top-level session has no policy. Existing policies are not expanded. Enter `/pstack-off` to exit and continue in the same conversation.

## Documentation and development

- [User guide](docs/GUIDE.md): settings, authorization, discussion and verification.
- [Compatibility](docs/COMPATIBILITY.md): existing native integration verification uses DSH 0.2.2-rc.5; see the document for its scope.
- [Development](docs/DEVELOPMENT.md): `npm run check` runs checks; `npm run check:pack` creates and validates an archive in `artifacts/`. CI checks and uploads artifacts without publishing to npm.

## License

[MIT](LICENSE). Upstream pstack is copyright Lauren Tan; see [NOTICE](NOTICE) for attribution.
