/**
 * Browser half: a configuration card inside the Plugins settings page.
 *
 * Registered twice, matching how the Plugins page resolves configuration: per
 * row (`plugins.row.config`, keyed `<package>#<row id>`) and per bundle
 * (`plugins.bundle.config`, keyed by package name). Both render this component.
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

    const ROLES = [
      ['code', '写代码', '改代码与调整结构'],
      ['judgment', '判断评审', '评审、文档与取舍'],
      ['verification', '验证复核', '复核别人写的代码'],
      ['fanout', '任务分配', '并行分给多个子代理'],
    ]

    const S = {
      card: { display: 'flex', flexDirection: 'column', gap: 18, padding: '4px 0 8px', color: 'var(--dsw-alias-label-primary)', fontSize: 13 },
      title: { fontSize: 15, fontWeight: 600, letterSpacing: 0.2 },
      hint: { color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.6, maxWidth: 720 },
      section: { display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 14, borderTop: '1px solid var(--dsw-alias-border-l1)' },
      sectionTitle: { fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, color: 'var(--dsw-alias-label-secondary)' },
      row: { display: 'grid', gridTemplateColumns: '92px 1fr', alignItems: 'center', gap: 12 },
      pair: { display: 'grid', gridTemplateColumns: 'minmax(120px, 190px) minmax(140px, 1fr) 132px', gap: 8 },
      label: { color: 'var(--dsw-alias-label-secondary)' },
      field: {
        boxSizing: 'border-box',
        height: 30,
        padding: '0 8px',
        background: 'var(--dsw-alias-bg-layer-2)',
        color: 'var(--dsw-alias-label-primary)',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: 8,
        font: 'inherit',
        width: '100%',
      },
      muted: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12 },
      dot: (ok) => ({
        width: 7, height: 7, borderRadius: 4, display: 'inline-block', marginRight: 6,
        background: ok ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-idle-primary)',
      }),
      badge: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 4, padding: '1px 5px' },
      primary: {
        alignSelf: 'flex-start',
        background: 'var(--dsw-alias-brand-primary)',
        color: 'var(--dsw-alias-bg-base)',
        border: 0,
        borderRadius: 8,
        padding: '7px 18px',
        font: 'inherit',
        fontWeight: 500,
        cursor: 'pointer',
      },
      ghost: {
        whiteSpace: 'nowrap',
        flexShrink: 0,
        background: 'transparent',
        color: 'var(--dsw-alias-label-secondary)',
        border: '1px solid var(--dsw-alias-border-l1)',
        borderRadius: 8,
        padding: '5px 12px',
        font: 'inherit',
        cursor: 'pointer',
      },
    }

    function split(route) {
      const cut = (route ?? '').indexOf('/')
      return cut === -1 ? ['', route] : [route.slice(0, cut), route.slice(cut + 1)]
    }

    function SettingsCard(props) {
      const view = props?.view === 'summary' ? 'summary' : 'page'
      const [state, setState] = React.useState({ status: 'loading' })
      const [draft, setDraft] = React.useState({ models: {}, efforts: {}, cliPaths: {}, verificationCli: '', extraClis: '' })
      const [effortCache, setEffortCache] = React.useState({})
      const [filter, setFilter] = React.useState('')
      const [save, setSave] = React.useState('idle')
      const [adding, setAdding] = React.useState({ id: '', path: '' })
      const [showMissing, setShowMissing] = React.useState(false)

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

      const setRole = (role, provider, model) => {
        const value = provider === '' || model === '' ? 'inherit' : `${provider}/${model}`
        setDraft({ ...draft, models: { ...draft.models, [role]: value } })
      }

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

      const cliLines = draft.extraClis.split('\n').map((line) => line.trim()).filter(Boolean)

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
          }),
        })
          .then((r) => r.json())
          .then((data) => setSave(data.ok === true ? 'saved' : `error:${data.reason ?? JSON.stringify(data)}`))
          .catch((error) => setSave(`error:${String(error)}`))
      }

      return h('div', { style: S.card },
        h('div', null,
          h('div', { style: S.title }, 'pstack 模型设置'),
          h('div', { style: { ...S.hint, marginTop: 6 } }, '每个步骤用哪个模型。值来自这台机器上能真正调用的 provider；保存后立刻写进插件配置，并出现在 /pstack 的正文里。'),
        ),

        h('div', { style: S.section },
          h('div', { style: S.sectionTitle }, '角色'),
          h('input', {
            style: { ...S.field, maxWidth: 260, marginBottom: 2 },
            placeholder: '筛选模型，例如 gpt-5 或 mimo',
            value: filter,
            onChange: (event) => setFilter(event.target.value),
          }),
          ...ROLES.map(([role, name, why]) => {
            const current = draft.models[role] ?? 'inherit'
            const [provider, model] = current === 'inherit' ? ['', ''] : split(current)
            return h('div', { key: role, style: S.row },
              h('div', null,
                h('div', null, name),
                h('div', { style: { ...S.muted, fontSize: 11 } }, why),
              ),
              h('div', { style: S.pair },
                h('select', {
                  style: S.field,
                  value: provider,
                  onChange: (event) => {
                    const next = event.target.value
                    const first = modelsOf(next)[0]
                    setRole(role, next, first ?? '')
                  },
                }, [
                  h('option', { key: '', value: '' }, '跟随会话'),
                  ...providers.map((p) => h('option', { key: p, value: p }, p)),
                ]),
                h('select', {
                  style: S.field,
                  value: model,
                  disabled: provider === '',
                  onChange: (event) => setRole(role, provider, event.target.value),
                }, provider === ''
                  ? [h('option', { key: '', value: '' }, '—')]
                  : modelsOf(provider).map((m) => h('option', { key: m, value: m }, m))),
                h('select', {
                  style: S.field,
                  value: draft.efforts?.[role] ?? '',
                  disabled: provider === '',
                  title: '推理等级',
                  onChange: (event) => setDraft({ ...draft, efforts: { ...draft.efforts, [role]: event.target.value } }),
                }, [
                  h('option', { key: '', value: '' }, provider === '' ? '—' : '默认等级'),
                  ...effortsFor(provider === '' ? null : `${provider}/${model}`).map((id) => h('option', { key: id, value: id }, id)),
                ]),
              ),
            )
          }),
        ),

        h('div', { style: S.section },
          h('div', { style: S.sectionTitle }, '本地 CLI'),
          h('div', { style: S.hint }, '用于「验证用 CLI」的独立评审。扫描到的是这台机器上找到的；ACP 的是 ds-harness-remote 配的；也可以自己加一条。'),
          h('label', { style: { ...S.muted, display: 'flex', alignItems: 'center', gap: 6 } },
            h('input', {
              type: 'checkbox',
              checked: showMissing,
              onChange: (event) => setShowMissing(event.target.checked),
            }),
            `显示未安装的（${(state.acp ?? []).filter((cli) => !cli.available).length}）`,
          ),
          ...(state.acp ?? []).filter((cli) => cli.available || showMissing).map((cli) => h('div', { key: cli.id, style: { ...S.row, gridTemplateColumns: '150px 1fr' } },
            h('div', { style: { display: 'flex', alignItems: 'center' } },
              h('span', { style: S.dot(cli.available) }),
              h('span', null, cli.id),
              h('span', { style: { ...S.badge, marginLeft: 8 } }, ({ acp: 'ACP', extra: '自加', scan: '扫描' })[cli.source] ?? cli.source),
            ),
            cli.source === 'scan'
              ? h('div', { style: S.muted }, cli.path)
              : h('input', {
                style: S.field,
                placeholder: cli.available ? (cli.path ?? '') : '未安装，忽略即可；要用就填绝对路径',
                value: draft.cliPaths?.[cli.id] ?? '',
                onChange: (event) => setDraft({ ...draft, cliPaths: { ...draft.cliPaths, [cli.id]: event.target.value } }),
              }),
          )),
          h('div', { style: { ...S.row, gridTemplateColumns: '150px 1fr auto' } },
            h('input', {
              style: S.field,
              placeholder: '名称，例如 mine-claude',
              value: adding.id,
              onChange: (event) => setAdding({ ...adding, id: event.target.value }),
            }),
            h('div', { style: { display: 'flex', gap: 8 } },
              h('input', {
                style: S.field,
                placeholder: '/绝对/路径/到/可执行文件',
                value: adding.path,
                onChange: (event) => setAdding({ ...adding, path: event.target.value }),
              }),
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
          ),
          ...cliLines.map((line) => h('div', { key: line, style: { ...S.row, gridTemplateColumns: '150px 1fr' } },
            h('div', { style: S.muted }, line.split('=')[0]),
            h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 8 } },
              h('span', { style: S.muted }, line.split('=').slice(1).join('=')),
              h('button', {
                type: 'button',
                style: S.ghost,
                onClick: () => setDraft({ ...draft, extraClis: cliLines.filter((l) => l !== line).join('\n') }),
              }, '移除'),
            ),
          )),
          h('div', { style: S.row },
            h('span', { style: S.label }, '验证用 CLI'),
            h('select', {
              style: S.field,
              value: draft.verificationCli ?? '',
              onChange: (event) => setDraft({ ...draft, verificationCli: event.target.value }),
            }, [
              h('option', { key: '', value: '' }, '不用，跟随「验证复核」角色'),
              ...(state.acp ?? []).filter((cli) => cli.available).map((cli) => h('option', { key: cli.id, value: cli.id }, `${cli.id}（独立评审）`)),
            ]),
          ),
        ),

        h('div', { style: S.muted },
          `${routes.length} 条路由 · ${providers.length} 个 provider · 凭据：${(state.keys ?? []).join(', ') || '无'}`),

        h('div', { style: { display: 'flex', gap: 12, alignItems: 'center' } },
          h('button', { type: 'button', style: S.primary, onClick: commit, disabled: save === 'saving' },
            save === 'saving' ? '保存中…' : '保存'),
          save === 'saved' ? h('span', { style: { color: 'var(--dsw-alias-state-success-primary)' } }, '已保存') : null,
          save.startsWith('error:') ? h('span', { style: { color: 'var(--dsw-alias-state-error-primary)' } }, save.slice(6)) : null,
        ),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        const shared = { locale: 'pstack' }
        ctx.slots.inject('plugins.row.config', () =>
          ctx.slots.register({ name: 'plugins.row.config', key: 'dsh-pstack#skill-pstack', ...shared, inject: () => ({}) }, SettingsCard))
        ctx.slots.inject('plugins.bundle.config', () =>
          ctx.slots.register({ name: 'plugins.bundle.config', key: 'dsh-pstack', ...shared, inject: () => ({}) }, SettingsCard))
      },
    }
  },
})
