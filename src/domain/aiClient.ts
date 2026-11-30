/** Readable names of MCP clients that are likely to write entries. */
const NAMES: Record<string, string> = {
  'claude-code': 'Claude Code',
  'claude-ai': 'Claude',
  'claude-desktop': 'Claude Desktop',
  cursor: 'Cursor',
  'cursor-vscode': 'Cursor',
  vscode: 'VS Code',
  windsurf: 'Windsurf',
  zed: 'Zed',
  'browser-ai': 'Browser AI',
}

/** Client names as stored in `TimeEntry.addedVia`; anything else is not shown. */
const CLIENT = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}$/

/** Whether `name` is a client name that may be stored in commits and `addedVia`. */
export function isAiClientName(name: unknown): name is string {
  return typeof name === 'string' && CLIENT.test(name)
}

/** Display name for an entry's `addedVia`, or null if there is none or it is malformed. */
export function aiClientLabel(addedVia: unknown): string | null {
  if (typeof addedVia !== 'string' || !CLIENT.test(addedVia)) return null
  return NAMES[addedVia.toLowerCase()] ?? addedVia
}
