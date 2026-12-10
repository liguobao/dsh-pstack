/**
 * Browser half: a configuration card inside the Plugins settings page.
 *
 * Registered twice, matching how the Plugins page resolves configuration: per
 * row (`plugins.row.config`, keyed `<package>#<row id>`) and per bundle
 * (`plugins.bundle.config`, keyed by package name). Both render this component.
 *
 * Data comes from the Host half over `/dsh-pstack/config`, an `auth: 'required'`
 * route, so the browser's existing session authorizes it.
 *
 * Layout: one twelve-column grid for the whole card, so every row shares the
 * same vertical rules. Column map:
 *
 *   role row   label 1-3   provider 4-6   model 7-10   effort 11-12
 *   cli row    label 1-3   path     4-10   action 11-12
 *   add row    name  1-3   path     4-8    button 11-12
 *   verdict    label 1-3   select   4-12
 */

window.__ModuleLoader__.load({
  id: 'dsh-pstack',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const ROUTE = '/dsh-pstack/config'

    const ROLES = [
      ['code', '写代码', '改代码与结构'],
      ['judgment', '判断评审', '评审与文档'],
      ['verification', '验证复核', '复核他人代码'],
      ['requirements', '需求评审', '拆解需求并评审'],
      ['fanout', '任务分配', '并行分给子代理'],
    ]

    const S = {
      grid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
        columnGap: 12,
        rowGap: 10,
        alignItems: 'center',
        maxWidth: 1040,
        color: 'var(--dsw-alias-label-primary)',
        fontSize: 13,
        boxSizing: 'border-box',
      },
      title: { gridColumn: '1 / -1', fontSize: 15, fontWeight: 600, marginTop: 2 },
      intro: { gridColumn: '1 / -1', color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.6, marginBottom: 2 },
      divider: { gridColumn: '1 / -1', height: 1, background: 'var(--dsw-alias-border-l1)', margin: '6px 0 2px' },
      sectionTitle: {
        gridColumn: '1 / -1',
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: 0.6,
        textTransform: 'uppercase',
        color: 'var(--dsw-alias-label-secondary)',
      },
      name: { gridColumn: '1 / span 3', lineHeight: 1.25 },
      nameSmall: { display: 'block', fontSize: 11, color: 'var(--dsw-alias-label-secondary)', marginTop: 2 },
      muted: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12 },
      field: {
        boxSizing: 'border-box',
        width: '100%',
        height: 32,
        padding: '0 9px',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'var(--dsw-alias-label-primary)',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: 8,
        font: 'inherit',
      },
      provider: { gridColumn: '4 / span 3' },
      model: { gridColumn: '7 / span 4' },
      effort: { gridColumn: '11 / span 2' },
      filter: { gridColumn: '4 / span 4' },
      cliName: { gridColumn: '1 / span 3', display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 },
      cliPath: { gridColumn: '4 / span 7' },
      cliAction: { gridColumn: '11 / span 2', display: 'flex', justifyContent: 'flex-end' },
      addName: { gridColumn: '1 / span 3' },
      addPath: { gridColumn: '4 / span 5' },
      verdict: { gridColumn: '4 / span 9' },
      status: { gridColumn: '1 / -1', color: 'var(--dsw-alias-label-secondary)', fontSize: 12, marginTop: 2 },
      actions: { gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 },
      dot: (ok) => ({
        width: 7, height: 7, borderRadius: 4, flexShrink: 0,
        background: ok ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-idle-primary)',
      }),
      badge: {
        fontSize: 10, lineHeight: '14px', color: 'var(--dsw-alias-label-secondary)',
        border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 4, padding: '0 4px', flexShrink: 0,
      },
      primary: {
        background: 'var(--dsw-alias-brand-primary)', color: 'var(--dsw-alias-bg-base)',
        border: 0, borderRadius: 8, height: 32, padding: '0 18px', font: 'inherit', fontWeight: 500, cursor: 'pointer',
      },
      ghost: {
        whiteSpace: 'nowrap', background: 'transparent', color: 'var(--dsw-alias-label-secondary)',
        border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, height: 32, padding: '0 12px',
        font: 'inherit', cursor: 'pointer',
      },
      check: { gridColumn: '4 / span 5', display: 'flex', alignItems: 'center', gap: 6 },
    }

    const AVATAR = '/dsh-pstack/avatar.png'

    /** The preset id this bundle ships; the mode selector shows it as 土豆姐模式. */
    const PRESET = 'poteto'

    /**
     * Reads the current session's agent preset, tolerating the shapes the client
     * snapshot may use. Anything unknown reads as empty, so the mark never
     * appears on a session this plugin cannot identify.
     */
    function readPreset(props) {
      try {
        const snapshot = typeof props?.useSession === 'function' ? props.useSession((value) => value) : undefined
        const candidate = snapshot?.agentPreset ?? snapshot?.preset ?? snapshot?.agentPresetId ??
          snapshot?.meta?.agentPreset ?? snapshot?.session?.agentPreset
        const id = typeof candidate === 'string' ? candidate : candidate?.id
        return typeof id === 'string' ? id : ''
      } catch {
        return ''
      }
    }

    /**
     * 土豆姐 beside the composer, only in a 土豆姐模式 session.
     *
     * This is a mode marker, not a spinner: it says which of the two behaviours
     * this conversation runs under, and disappears without a word when the
     * session is an ordinary single-model one.
     */
    // The attachment is a still, so the breathing is done in CSS: a slow scale
    // that reads as alive without pretending to be an animation that is not there.
    const MOTION = `
@keyframes dsh-pstack-breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.09); }
}
.dsh-pstack-mark { animation: dsh-pstack-breathe 2.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .dsh-pstack-mark { animation: none; }
}
`

    function split(route) {
      const cut = (route ?? '').indexOf('/')
      return cut === -1 ? ['', route] : [route.slice(0, cut), route.slice(cut + 1)]
    }

    function SettingsCard(props) {
      const view = props?.view === 'summary' ? 'summary' : 'page'
      const [state, setState] = React.useState({ status: 'loading' })
      const [draft, setDraft] = React.useState({ models: {}, efforts: {}, cliPaths: {}, verificationCli: '', extraClis: '', reviewPanel: '', collaboration: 'gated' })
      const [effortCache, setEffortCache] = React.useState({})
      const [filter, setFilter] = React.useState('')
      const [save, setSave] = React.useState('idle')
      const [adding, setAdding] = React.useState({ id: '', path: '' })
      const [panelPick, setPanelPick] = React.useState({ provider: '', model: '' })

      React.useEffect(() => {
        let alive = true
        fetch(ROUTE, { credentials: 'same-origin' })
          .then((r) => r.json())
          .then((data) => {
            if (!alive) return
            setState({ status: 'ready', ...data })
            setDraft({
              models: { ...(data.config?.models ?? {}) },
              efforts: { ...(data.config?.efforts ?? {}) },
              cliPaths: { ...(data.config?.cliPaths ?? {}) },
              verificationCli: data.config?.verificationCli ?? '',
              extraClis: data.config?.extraClis ?? '',
              reviewPanel: data.config?.reviewPanel ?? '',
              collaboration: data.config?.collaboration ?? 'gated',
            })
          })
          .catch((error) => alive && setState({ status: 'error', error: String(error) }))
        return () => { alive = false }
      }, [])

      if (view === 'summary') {
        const mapped = Object.entries(draft.models).filter(([, value]) => value && value !== 'inherit')
        return h('span', { style: S.muted }, mapped.length === 0
          ? 'pstack 模型：全部跟随会话'
          : `pstack 模型：${mapped.map(([role, value]) => `${role}=${value}`).join('、')}`)
      }
      if (state.status === 'loading') return h('div', { style: S.muted }, '读取中…')
      if (state.status === 'error') return h('div', { style: { ...S.muted, color: 'var(--dsw-alias-state-error-primary)' } }, state.error)

      const routes = state.routes ?? []
      const providers = [...new Set(routes.map((route) => split(route)[0]))].sort()
      const needle = filter.trim().toLowerCase()
      const modelsOf = (provider) => routes
        .filter((route) => split(route)[0] === provider)
        .map((route) => split(route)[1])
        .filter((model) => needle === '' || model.toLowerCase().includes(needle))

      const effortsFor = (route) => {
        if (route === null || route === '') return []
        if (effortCache[route] !== undefined) return effortCache[route]
        setEffortCache((cache) => ({ ...cache, [route]: [] }))
        fetch(`${ROUTE}/efforts?route=${encodeURIComponent(route)}`, { credentials: 'same-origin' })
          .then((r) => r.json())
          .then((data) => setEffortCache((cache) => ({ ...cache, [route]: data.efforts ?? [] })))
          .catch(() => setEffortCache((cache) => ({ ...cache, [route]: [] })))
        return []
      }

      const setRole = (role, provider, model) => {
        const value = provider === '' || model === '' ? 'inherit' : `${provider}/${model}`
        setDraft({ ...draft, models: { ...draft.models, [role]: value } })
      }

      const cliLines = draft.extraClis.split('\n').map((line) => line.trim()).filter(Boolean)
      // The Host already omits anything that is not on this machine.
      const visibleClis = state.acp ?? []

      const commit = () => {
        setSave('saving')
        fetch(ROUTE, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            models: draft.models,
            efforts: draft.efforts,
            cliPaths: draft.cliPaths,
            verificationCli: draft.verificationCli,
            extraClis: cliLines.join('\n'),
            reviewPanel: draft.reviewPanel,
            collaboration: draft.collaboration,
          }),
        })
          .then((r) => r.json())
          .then((data) => setSave(data.ok === true ? 'saved' : `error:${data.reason ?? JSON.stringify(data)}`))
          .catch((error) => setSave(`error:${String(error)}`))
      }

      const roleRows = ROLES.map(([role, name, why]) => {
        const current = draft.models[role] ?? 'inherit'
        const isCli = current.startsWith('cli:')
        const [provider, model] = current === 'inherit' ? ['', ''] : isCli ? [current, ''] : split(current)
        return [
          h('div', { key: `${role}-label`, style: S.name },
            h('div', null, name),
            h('span', { style: S.nameSmall }, why),
          ),
          h('select', {
            key: `${role}-provider`,
            style: { ...S.field, ...S.provider },
            value: provider,
            onChange: (event) => {
              const next = event.target.value
              if (next.startsWith('cli:')) {
                setDraft({ ...draft, models: { ...draft.models, [role]: next } })
                return
              }
              setRole(role, next, modelsOf(next)[0] ?? '')
            },
          }, [
            h('option', { key: '', value: '' }, '跟随会话'),
            ...providers.map((p) => h('option', { key: p, value: p }, p)),
            ...visibleClis.length === 0
              ? []
              : [h('optgroup', { key: 'cli', label: '本地 CLI' },
                visibleClis.map((cli) => h('option', { key: `cli:${cli.id}`, value: `cli:${cli.id}` }, cli.id)))],
          ]),
          h('select', {
            key: `${role}-model`,
            style: { ...S.field, ...S.model },
            value: model,
            disabled: provider === '',
            onChange: (event) => setRole(role, provider, event.target.value),
          }, provider === ''
            ? [h('option', { key: '', value: '' }, '—')]
            : modelsOf(provider).map((m) => h('option', { key: m, value: m }, m))),
          h('select', {
            key: `${role}-effort`,
            style: { ...S.field, ...S.effort },
            value: draft.efforts?.[role] ?? '',
            disabled: provider === '' || isCli,
            title: '推理等级',
            onChange: (event) => setDraft({ ...draft, efforts: { ...draft.efforts, [role]: event.target.value } }),
          }, [
            h('option', { key: '', value: '' }, provider === '' || isCli ? '—' : '默认等级'),
            ...(provider === '' || isCli ? [] : effortsFor(`${provider}/${model}`).map((id) => h('option', { key: id, value: id }, id))),
          ]),
        ]
      })

      return h('div', { style: S.grid },
        h('div', { style: { ...S.title, display: 'flex', alignItems: 'center', gap: 8 } },
          h('style', null, MOTION),
          h('img', {
            className: 'dsh-pstack-mark',
            src: AVATAR,
            alt: '土豆姐',
            style: { width: 20, height: 20, borderRadius: '50%', objectFit: 'cover', display: 'block' },
          }),
          'pstack 模型设置',
        ),
        h('div', { style: S.intro }, '每个步骤用哪个模型、哪个推理等级。值来自这台机器上能真正调用的 provider；保存后写进插件配置，并出现在 /pstack 的正文里。'),

        h('div', { style: S.divider }),
        h('div', { style: S.sectionTitle }, '角色'),
        h('input', {
          style: { ...S.field, ...S.filter },
          placeholder: '筛选模型，例如 gpt-5 或 mimo',
          value: filter,
          onChange: (event) => setFilter(event.target.value),
        }),
        h('div', { style: { gridColumn: '1 / span 3' } }),
        ...roleRows.flat(),

        h('div', { style: S.divider }),
        h('div', { style: S.sectionTitle }, '本地 CLI'),
        h('div', { style: { ...S.intro, marginBottom: 0 } }, '用于「验证用 CLI」的独立评审。扫描到的是这台机器上找到的；ACP 的是 ds-harness-remote 配的；也可以自己加一条。'),
        ...visibleClis.flatMap((cli) => [
          h('div', { key: `${cli.id}-name`, style: S.cliName },
            h('span', { style: S.dot(cli.available) }),
            h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, cli.id),
            h('span', { style: S.badge }, ({ acp: 'ACP', extra: '自加', scan: '扫描' })[cli.source] ?? cli.source),
          ),
          cli.source === 'scan'
            ? h('div', { key: `${cli.id}-path`, style: { ...S.cliPath, ...S.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, cli.path)
            : h('input', {
              key: `${cli.id}-input`,
              style: { ...S.field, ...S.cliPath },
              placeholder: cli.available ? (cli.path ?? '') : '未安装，忽略即可；要用就填绝对路径',
              value: draft.cliPaths?.[cli.id] ?? '',
              onChange: (event) => setDraft({ ...draft, cliPaths: { ...draft.cliPaths, [cli.id]: event.target.value } }),
            }),
          h('div', { key: `${cli.id}-action`, style: S.cliAction }),
        ]),
        h('input', {
          style: { ...S.field, ...S.addName },
          placeholder: '名称，例如 mine-claude',
          value: adding.id,
          onChange: (event) => setAdding({ ...adding, id: event.target.value }),
        }),
        h('input', {
          style: { ...S.field, ...S.addPath },
          placeholder: '/绝对/路径/到/可执行文件',
          value: adding.path,
          onChange: (event) => setAdding({ ...adding, path: event.target.value }),
        }),
        h('div', { style: S.cliAction },
          h('button', {
            type: 'button',
            style: S.ghost,
            onClick: () => {
              const id = adding.id.trim()
              const path = adding.path.trim()
              if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || path === '') return
              setDraft({ ...draft, extraClis: [...cliLines, `${id}=${path}`].join('\n') })
              setAdding({ id: '', path: '' })
            },
          }, '添加'),
        ),
        ...cliLines.flatMap((line) => {
          const id = line.split('=')[0]
          const path = line.split('=').slice(1).join('=')
          return [
            h('div', { key: `${line}-name`, style: S.cliName }, h('span', { style: S.badge }, '自加'), h('span', null, id)),
            h('div', { key: `${line}-path`, style: { ...S.cliPath, ...S.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, path),
            h('div', { key: `${line}-action`, style: S.cliAction },
              h('button', {
                type: 'button',
                style: S.ghost,
                onClick: () => setDraft({ ...draft, extraClis: cliLines.filter((l) => l !== line).join('\n') }),
              }, '移除'),
            ),
          ]
        }),
        h('div', { style: S.name }, h('span', { style: S.muted }, '验证用 CLI')),
        h('select', {
          style: { ...S.field, ...S.verdict },
          value: draft.verificationCli ?? '',
          onChange: (event) => setDraft({ ...draft, verificationCli: event.target.value }),
        }, [
          h('option', { key: '', value: '' }, '不用，跟随「验证复核」角色'),
          ...(state.acp ?? []).filter((cli) => cli.available).map((cli) => h('option', { key: cli.id, value: cli.id }, `${cli.id}（独立评审）`)),
        ]),

        h('div', { style: S.divider }),
        h('div', { style: S.sectionTitle }, '协作时机'),
        h('div', { style: { ...S.intro, marginBottom: 0 } }, '多模型协作不是默认开着的。默认只有在你于本次会话里打出 /pstack 之后，上面这些角色、评审面板和验证用 CLI 才生效；在那之前就是一个模型干活。'),
        h('div', { style: S.name }, h('span', { style: S.muted }, '启用方式')),
        h('select', {
          style: { ...S.field, gridColumn: '4 / span 9' },
          value: draft.collaboration ?? 'gated',
          onChange: (event) => setDraft({ ...draft, collaboration: event.target.value }),
        }, [
          h('option', { key: 'gated', value: 'gated' }, '声明 /pstack 之后才进入协作模式（推荐）'),
          h('option', { key: 'always', value: 'always' }, '随时可以协作，不要求先声明'),
        ]),

        h('div', { style: S.divider }),
        h('div', { style: S.sectionTitle }, '多模型评审'),
        h('div', { style: { ...S.intro, marginBottom: 0 } }, '拆解需求或评审方案时，让这些不同的模型各答一遍再比较。选它俩以上才有意义。'),
        h('div', { style: S.name }, h('span', { style: S.muted }, '评审面板')),
        h('select', {
          style: { ...S.field, gridColumn: '4 / span 3' },
          value: panelPick.provider,
          onChange: (event) => {
            const provider = event.target.value
            if (provider.startsWith('cli:')) {
              setPanelPick({ provider, model: '' })
              return
            }
            setPanelPick({ provider, model: modelsOf(provider)[0] ?? '' })
          },
        }, [
          h('option', { key: '', value: '' }, '选择厂商'),
          ...providers.map((p) => h('option', { key: p, value: p }, p)),
          ...visibleClis.length === 0
            ? []
            : [h('optgroup', { key: 'cli', label: '本地 CLI' },
              visibleClis.map((cli) => h('option', { key: `cli:${cli.id}`, value: `cli:${cli.id}` }, cli.id)))],
        ]),
        h('select', {
          style: { ...S.field, gridColumn: '7 / span 3' },
          value: panelPick.model,
          disabled: panelPick.provider === '' || panelPick.provider.startsWith('cli:'),
          onChange: (event) => setPanelPick({ ...panelPick, model: event.target.value }),
        }, panelPick.provider === ''
          ? [h('option', { key: '', value: '' }, '选择模型')]
          : panelPick.provider.startsWith('cli:')
            ? [h('option', { key: '', value: '' }, '由 CLI 自己决定')]
            : modelsOf(panelPick.provider).map((m) => h('option', { key: m, value: m }, m))),
        h('div', { style: { gridColumn: '10 / span 3', display: 'flex', justifyContent: 'flex-end' } },
          h('button', {
            type: 'button',
            style: S.ghost,
            onClick: () => {
              const entry = panelPick.provider.startsWith('cli:')
                ? panelPick.provider
                : panelPick.provider === '' || panelPick.model === '' ? '' : `${panelPick.provider}/${panelPick.model}`
              if (entry === '') return
              const current = draft.reviewPanel.split(',').map((v) => v.trim()).filter(Boolean)
              if (current.includes(entry)) return
              setDraft({ ...draft, reviewPanel: [...current, entry].join(',') })
              setPanelPick({ provider: '', model: '' })
            },
          }, '添加'),
        ),
        ...draft.reviewPanel.split(',').map((v) => v.trim()).filter(Boolean).flatMap((entry) => [
          h('div', { key: `${entry}-name`, style: { gridColumn: '1 / span 3', ...S.muted } }, entry.startsWith('cli:') ? `${entry.slice(4)}（CLI）` : entry),
          h('div', { key: `${entry}-hint`, style: { gridColumn: '4 / span 7', ...S.muted } }, entry.startsWith('cli:') ? '本地命令行' : '一个独立意见'),
          h('div', { key: `${entry}-remove`, style: S.cliAction },
            h('button', {
              type: 'button',
              style: S.ghost,
              onClick: () => {
                const next = draft.reviewPanel.split(',').map((x) => x.trim()).filter((x) => x && x !== entry)
                setDraft({ ...draft, reviewPanel: next.join(',') })
              },
            }, '移除'),
          ),
        ]),

        h('div', { style: S.status }, `${routes.length} 条路由 · ${providers.length} 个 provider · 凭据：${(state.keys ?? []).join(', ') || '无'}`),
        h('div', { style: S.actions },
          h('button', { type: 'button', style: S.primary, onClick: commit, disabled: save === 'saving' },
            save === 'saving' ? '保存中…' : '保存'),
          save === 'saved' ? h('span', { style: { color: 'var(--dsw-alias-state-success-primary)' } }, '已保存') : null,
          save.startsWith('error:') ? h('span', { style: { color: 'var(--dsw-alias-state-error-primary)' } }, save.slice(6)) : null,
        ),
      )
    }

    function ModeMark(props) {
      if (readPreset(props) !== PRESET) return null
      return h('div', {
        title: '土豆姐模式：多模型协作已启用',
        style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--dsw-alias-label-secondary)' },
      },
      h('style', { key: 'motion' }, MOTION),
      h('img', {
        key: 'face',
        className: 'dsh-pstack-mark',
        src: AVATAR,
        alt: '土豆姐模式',
        style: { width: 18, height: 18, borderRadius: '50%', objectFit: 'cover', display: 'block' },
      }),
      '土豆姐模式')
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        const shared = { locale: 'pstack' }
        ctx.slots.inject('conversation.input.left', () =>
          ctx.slots.register({ name: 'conversation.input.left', id: 'dsh-pstack-mode-mark', order: 5, ...shared }, ModeMark))
        ctx.slots.inject('plugins.row.config', () =>
          ctx.slots.register({ name: 'plugins.row.config', key: 'dsh-pstack#skill-pstack', ...shared, inject: () => ({}) }, SettingsCard))
        ctx.slots.inject('plugins.bundle.config', () =>
          ctx.slots.register({ name: 'plugins.bundle.config', key: 'dsh-pstack', ...shared, inject: () => ({}) }, SettingsCard))
      },
    }
  },
})
