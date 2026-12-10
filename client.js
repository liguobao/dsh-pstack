/**
 * Browser half: a configuration card inside the Plugins settings page.
 *
 * The card is registered twice, matching how the Plugins page resolves
 * configuration: once per row (`plugins.row.config`, keyed by
 * `<package>#<row id>`) and once per bundle (`plugins.bundle.config`, keyed by
 * package name). Both render the same component.
 *
 * Data comes from the Host half over `/dsh-pstack/config`, an `auth: 'required'`
 * route, so the browser's existing session authorizes it.
 */

window.__ModuleLoader__.load({
  id: 'dsh-pstack',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const ROUTE = '/dsh-pstack/config'

    const label = {
      title: 'pstack 模型设置',
      hint: '这些值来自这台机器上已配置的 provider 与密钥，选完保存会立刻写入插件配置。',
      route: '模型路由',
      key: '已配置的凭据',
      none: '（未检测到）',
      save: '保存',
      saving: '保存中…',
      saved: '已保存',
      loading: '读取中…',
      failed: '读取失败',
    }

    const box = {
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      padding: '12px 0',
      color: 'var(--dsw-alias-label-primary)',
    }
    const rowStyle = {
      display: 'grid',
      gridTemplateColumns: '120px 1fr',
      alignItems: 'center',
      gap: 12,
    }
    const muted = { color: 'var(--dsw-alias-label-secondary)', fontSize: 12 }
    const select = {
      background: 'var(--dsw-alias-bg-layer-2)',
      color: 'var(--dsw-alias-label-primary)',
      border: '1px solid var(--dsw-alias-border-l1)',
      borderRadius: 6,
      padding: '4px 8px',
      font: 'inherit',
      width: '100%',
    }

    const ROLES = [
      ['code', '写代码'],
      ['judgment', '判断评审'],
      ['verification', '验证复核'],
      ['fanout', '扇出'],
    ]

    // The owner asks for a one-line summary in the row and the full form on the
    // entry's page, so the same component serves both shapes.
    function SettingsCard(props) {
      const view = props?.view === 'summary' ? 'summary' : 'page'
      const [state, setState] = React.useState({ status: 'loading' })
      const [draft, setDraft] = React.useState({})
      const [save, setSave] = React.useState('idle')
      const [filter, setFilter] = React.useState('')

      React.useEffect(() => {
        let alive = true
        fetch(ROUTE, { credentials: 'same-origin' })
          .then((response) => response.json())
          .then((data) => {
            if (!alive) return
            setState({ status: 'ready', ...data })
            setDraft({
              models: { ...(data.config?.models ?? {}) },
              cliPaths: { ...(data.config?.cliPaths ?? {}) },
              verificationCli: data.config?.verificationCli ?? '',
            })
          })
          .catch((error) => alive && setState({ status: 'error', error: String(error) }))
        return () => {
          alive = false
        }
      }, [])

      if (view === 'summary') {
        const mapped = Object.entries(draft.models ?? {}).filter(([, value]) => value !== 'inherit')
        const text = mapped.length === 0
          ? `${label.title}: 全部 inherit`
          : `${label.title}: ${mapped.map(([role, value]) => `${role}=${value}`).join(', ')}`
        return h('div', { style: muted }, text)
      }

      if (state.status === 'loading') return h('div', { style: muted }, label.loading)
      if (state.status === 'error') {
        return h('div', { style: { ...muted, color: 'var(--dsw-alias-state-error-primary)' } }, `${label.failed}: ${state.error}`)
      }

      const needle = (filter ?? '').trim().toLowerCase()
      const groups = new Map()
      for (const route of state.routes ?? []) {
        if (needle !== '' && !route.toLowerCase().includes(needle)) continue
        const cut = route.indexOf('/')
        const provider = cut === -1 ? route : route.slice(0, cut)
        if (!groups.has(provider)) groups.set(provider, [])
        groups.get(provider).push(route)
      }
      const options = ['inherit']

      const commit = () => {
        setSave('saving')
        fetch(ROUTE, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ models: draft.models, cliPaths: draft.cliPaths, verificationCli: draft.verificationCli }),
        })
          .then((response) => response.json())
          .then((data) => setSave(data.ok === true ? 'saved' : `error:${JSON.stringify(data)}`))
          .catch((error) => setSave(`error:${String(error)}`))
      }

      return h('div', { style: box },
        h('div', { style: { fontWeight: 600 } }, label.title),
        h('div', { style: muted }, label.hint),
        h('input', {
          style: { ...select, maxWidth: 280 },
          placeholder: '筛选模型，例如 gpt-5 或 mimo',
          value: filter,
          onChange: (event) => setFilter(event.target.value),
        }),
        ...ROLES.map(([role, text]) =>
          h('label', { key: role, style: rowStyle },
            h('span', null, text),
            h('select', {
              style: select,
              value: draft.models?.[role] ?? 'inherit',
              onChange: (event) => setDraft({ ...draft, models: { ...draft.models, [role]: event.target.value } }),
            }, [
              h('option', { key: 'inherit', value: 'inherit' }, 'inherit（跟随会话）'),
              ...[...groups.entries()].map(([provider, routes]) =>
                h('optgroup', { key: provider, label: provider },
                  routes.map((route) => h('option', { key: route, value: route }, route.slice(provider.length + 1))),
                ),
              ),
            ]),
          ),
        ),
        h('div', { style: muted }, `${label.route}: ${(state.routes ?? []).length} 条，${groups.size} 个 provider`),
        (state.acp ?? []).length === 0
          ? null
          : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
            h('div', { style: muted }, '本地 CLI（ACP 后端，来自 ds-harness-remote 的配置）。标「未安装」的是配置里有、机器上没有的，忽略即可；要用就填绝对路径。'),
            ...[...state.acp]
              .sort((a, b) => Number(b.available) - Number(a.available))
              .map((cli) => h('div', { key: cli.id, style: { ...rowStyle, gridTemplateColumns: '170px 1fr' } },
                h('span', {
                  style: {
                    color: cli.available ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-label-secondary)',
                  },
                }, cli.available ? `✓ ${cli.id}` : `○ ${cli.id} 未安装`),
                h('input', {
                  style: select,
                  placeholder: cli.available ? (cli.path ?? '') : '忽略即可，要用再填绝对路径',
                  value: draft.cliPaths?.[cli.id] ?? '',
                  onChange: (event) => setDraft({ ...draft, cliPaths: { ...draft.cliPaths, [cli.id]: event.target.value } }),
                }),
              )),
            h('label', { style: rowStyle },
              h('span', null, '验证用 CLI'),
              h('select', {
                style: select,
                value: draft.verificationCli ?? '',
                onChange: (event) => setDraft({ ...draft, verificationCli: event.target.value }),
              }, [
                h('option', { key: '', value: '' }, '不用，跟随「验证复核」角色'),
                ...state.acp.filter((cli) => cli.available).map((cli) =>
                  h('option', { key: cli.id, value: cli.id }, `${cli.id}（独立评审）`)),
              ]),
            ),
          ),
        h('div', { style: muted }, `${label.key}: ${(state.keys ?? []).join(', ') || label.none}`),
        h('div', { style: { display: 'flex', gap: 12, alignItems: 'center' } },
          h('button', {
            type: 'button',
            onClick: commit,
            disabled: save === 'saving',
            style: {
              background: 'var(--dsw-alias-brand-primary)',
              color: 'var(--dsw-alias-bg-base)',
              border: 0,
              borderRadius: 6,
              padding: '6px 14px',
              font: 'inherit',
              cursor: 'pointer',
            },
          }, save === 'saving' ? label.saving : label.save),
          save === 'saved' ? h('span', { style: { color: 'var(--dsw-alias-state-success-primary)' } }, label.saved) : null,
          save.startsWith('error:') ? h('span', { style: { color: 'var(--dsw-alias-state-error-primary)' } }, save.slice(6)) : null,
        ),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        const shared = { locale: 'pstack' }
        ctx.slots.inject('plugins.row.config', () =>
          ctx.slots.register({ name: 'plugins.row.config', key: 'dsh-pstack#skill-pstack', ...shared, inject: () => ({}) }, SettingsCard),
        )
        ctx.slots.inject('plugins.bundle.config', () =>
          ctx.slots.register({ name: 'plugins.bundle.config', key: 'dsh-pstack', ...shared, inject: () => ({}) }, SettingsCard),
        )
      },
    }
  },
})
