/**
 * Names, descriptions and JSON Schema inputs of the browser AI tools (beta). The shared tools
 * mirror the MCP server's tools of the same name; a test in `mcp/` keeps their fields in sync.
 */

export interface JsonSchema {
  type?: string | string[]
  description?: string
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  minItems?: number
  maxItems?: number
  additionalProperties?: boolean
}

export interface ToolSpec {
  name: BrowserToolName
  description: string
  /** Reads only; the WebMCP `readOnlyHint`. */
  readOnly: boolean
  inputSchema: JsonSchema
}

export type BrowserToolName =
  | 'whoami'
  | 'list_projects'
  | 'list_tags'
  | 'list_entries'
  | 'get_timer'
  | 'add_entries'
  | 'start_timer'
  | 'stop_timer'

const client: JsonSchema = {
  type: 'string',
  description:
    'Your name as the AI agent, e.g. "Claude in Chrome". It is shown on commits and marked entries.',
}

const date: JsonSchema = { type: 'string', description: 'Day as yyyy-MM-dd, in the team time zone' }
const time: JsonSchema = {
  type: 'string',
  description:
    'ISO timestamp with offset (2026-10-14T09:30:00+02:00) or "yyyy-MM-dd HH:mm" in the team time zone',
}
const issueRef: JsonSchema = {
  type: 'string',
  description:
    "owner/repo#42, an issue URL, a board card URL (with ?issue=), #42 (the project's first linked repository) or repo#42",
}

function object(properties: Record<string, JsonSchema>, required: string[] = []): JsonSchema {
  return {
    type: 'object',
    properties: { ...properties, client },
    ...(required.length ? { required } : {}),
    additionalProperties: false,
  }
}

const includeArchived: JsonSchema = { type: 'boolean' }

export const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: 'whoami',
    description:
      'Your GitHub login and Workaddict role, the team time zone, and whether AI entries are marked.',
    readOnly: true,
    inputSchema: object({}),
  },
  {
    name: 'list_projects',
    description:
      'Projects with id, name, color, archived flag, linked GitHub repositories and linked GitHub Projects board.',
    readOnly: true,
    inputSchema: object({ includeArchived }),
  },
  {
    name: 'list_tags',
    description: 'Tags with id and name.',
    readOnly: true,
    inputSchema: object({ includeArchived }),
  },
  {
    name: 'list_entries',
    description:
      'Time entries starting between two days (inclusive), optionally of one member. Times are shown in the team time zone.',
    readOnly: true,
    inputSchema: object({ from: date, to: date, login: { type: 'string' } }, ['from', 'to']),
  },
  {
    name: 'get_timer',
    description: 'Your running timer, or null.',
    readOnly: true,
    inputSchema: object({}),
  },
  {
    name: 'add_entries',
    description:
      'Adds time entries in one commit. Refuses entries that overlap time the member already tracked (returns the conflicts) unless allowOverlap is true. Always show the entries to the user and get confirmation before calling this.',
    readOnly: false,
    inputSchema: object(
      {
        entries: {
          type: 'array',
          minItems: 1,
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              start: time,
              end: time,
              description: { type: 'string' },
              projectId: { type: ['string', 'null'] },
              tagIds: { type: 'array', items: { type: 'string' } },
              issueRef,
              login: { type: 'string', description: "Another member's login (editors only)" },
            },
            required: ['start', 'end', 'description'],
            additionalProperties: false,
          },
        },
        allowOverlap: { type: 'boolean' },
      },
      ['entries'],
    ),
  },
  {
    name: 'start_timer',
    description:
      'Starts your timer, like the timer button. A running timer is stopped and saved first (returned as "stopped").',
    readOnly: false,
    inputSchema: object({
      description: { type: 'string' },
      projectId: { type: ['string', 'null'] },
      tagIds: { type: 'array', items: { type: 'string' } },
      issueRef,
    }),
  },
  {
    name: 'stop_timer',
    description: 'Stops your running timer and saves it as an entry.',
    readOnly: false,
    inputSchema: object({ end: { ...time, description: `${time.description}; default now` } }),
  },
]

export const TOOL_NAMES: readonly BrowserToolName[] = TOOL_SPECS.map((t) => t.name)
