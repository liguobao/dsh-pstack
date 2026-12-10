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

    const AVATAR = '/dsh-pstack/avatar.webp'

    /** The preset id this bundle ships; the mode selector shows it as 土豆姐模式. */
    const PRESET = 'poteto'

    /**
     * The preset this session runs, read the way the header label reads it:
     * `useSessions` selects out of the session list, keyed by this session's id.
     * Returns empty when the session records no preset, which renders nothing.
     */
    function readPreset(props) {
      try {
        const preset = props.useSessions((state) => state?.byId?.[props.sessionId]?.agentPreset)
        return typeof preset === 'string' ? preset : ''
      } catch {
        return ''
      }
    }

    function ModeMark(props) {
      if (readPreset(props) !== PRESET) return null
      return h('div', {
        title: '土豆姐模式：多模型协作已启用',
        style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--dsw-alias-label-secondary)' },
      },
      h('img', {
        key: 'face',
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
        // Report progress to the Host, so "not loaded", "applied and failed to
        // seat", and "seated" are three distinguishable facts instead of one.
        const report = (stage, detail) => {
          try {
            fetch('/dsh-pstack/client-log', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ stage, detail: detail === undefined ? '' : String(detail) }),
            }).catch(() => {})
          } catch {}
        }
        report('apply', 'entered')
        const seat = (slot, registration, component) => {
          try {
            ctx.slots.inject(slot, () => ctx.slots.register(registration, component))
          } catch (error) {
            console.error('[dsh-pstack] could not seat ' + slot, error)
            report('seat-failed', slot + ': ' + (error?.message ?? error))
          }
        }
        seat('conversation.composer.dock', { name: 'conversation.composer.dock', id: 'dsh-pstack-mode-mark', order: 90, ...shared }, ModeMark)
        report('seats', 'mark seated')
        ctx.slots.inject('plugins.row.config', () =>
          ctx.slots.register({ name: 'plugins.row.config', key: 'dsh-pstack#skill-pstack', ...shared, inject: () => ({}) }, SettingsCard))
        ctx.slots.inject('plugins.bundle.config', () =>
          ctx.slots.register({ name: 'plugins.bundle.config', key: 'dsh-pstack', ...shared, inject: () => ({}) }, SettingsCard))
      },
    }
  },
})
