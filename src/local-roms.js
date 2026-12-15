export const files = import.meta.glob('../game/*.smc', { query: '?url', import: 'default', eager: true })
