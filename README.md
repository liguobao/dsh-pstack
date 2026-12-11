# dsh-pstack

**English** · [中文](README.zh.md)

pstack for DeepSeek Harness: an installable bundle that adds the `/pstack` skill, eight configurable roles, a settings card, and a 土豆姐姐 (Poteto) mark that sits at the left of the composer once you type the command.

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

- **`/pstack`** — the only entry point. Type it and the mode is declared: the provider appends your role choices to the body, and the animated 土豆姐姐 mark appears at the left of the composer as soon as the command is in the box, still until a turn runs. `/pstack-off` waits for idle and exits without a model turn, compacting long history once and skipping short conversations. Subsequent requests stay in the same agent. The exit command takes no arguments.
- **Settings** — the plugin's row in Settings → Plugins opens a card: eight roles: five single-route roles with provider → model → reasoning-effort selectors and three roles with route lists; local CLIs as role owners; a verification CLI; a multi-model review panel; and the gate that keeps collaboration off until `/pstack` is declared.

## Verify

```sh
node scripts/check-assets.mjs
node scripts/check-links.mjs
node scripts/check-decisions.mjs
```

## Docs

- [Guide](docs/GUIDE.md) — roles, CLI detection, review panel, why the port is shaped this way
- [Design notes](docs/DETAIL.md) — the provider, the preset, the constraints
- [Fidelity](docs/FIDELITY.md) — file-by-file comparison with upstream

## Credit

pstack is MIT, copyright Lauren Tan. See `NOTICE` and `LICENSES`.
