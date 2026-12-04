import type {
  AuditIssue,
  ItemTokenBreakdown,
  JsonRpcRequest,
  JsonRpcResponse,
  McpResource,
  McpServerConfig,
  McpTool,
  PlaygroundExecution,
  TokenAuditReport,
  ToolParameter,
} from '../types/mcp';

const PROTOCOL_BASE_FRAMING_TOKENS = 42;
const VERBOSE_TOOL_DESC_CHARS = 180;
const VERBOSE_PARAM_DESC_CHARS = 100;
const HIGH_OVERHEAD_TOKEN_THRESHOLD = 1200;

/**
 * Deterministic BPE-calibrated token estimator for JSON schemas and tool prose.
 * Splits on punctuation/JSON tokens, identifiers, and whitespace to closely approximate
 * cl100k_base / Claude tokenizer behavior without external runtime dependencies.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;

  // Count structural JSON / punctuation symbols and word chunks
  const tokens = trimmed.match(/[A-Za-z0-9]+|[{}\[\]:,"'.!?;()<>\/\\=+-]+|\s+/g);
  if (!tokens) return Math.ceil(trimmed.length / 4);

  let count = 0;
  for (const chunk of tokens) {
    if (/^\s+$/.test(chunk)) {
      // Newlines / indentation add fractional tokens in BPE
      if (chunk.includes('\n')) count += 0.6;
      continue;
    }
    if (/^[A-Za-z0-9]+$/.test(chunk)) {
      // Average English word or identifier chunk ~ 4.2 chars per token
      count += Math.max(1, Math.ceil(chunk.length / 4.2));
    } else {
      // Punctuation / JSON delimiters often merge in pairs like `": ` or `},`
      count += Math.max(1, Math.ceil(chunk.length / 2));
    }
  }
  return Math.max(1, Math.round(count));
}

export function byteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return text.length;
}

export interface McpInputJsonSchema {
  type: 'object';
  properties: Record<
    string,
    {
      type: string;
      description?: string;
      enum?: string[];
      default?: unknown;
    }
  >;
  required?: string[];
}

export function coerceSchemaDefault(param: ToolParameter): unknown {
  if (param.defaultValue === undefined || param.defaultValue === '') return undefined;
  if (param.type === 'boolean') return param.defaultValue === 'true';
  if (param.type === 'integer') {
    const parsed = parseInt(param.defaultValue, 10);
    return Number.isNaN(parsed) ? undefined : parsed;
  }
  if (param.type === 'number') {
    const parsed = Number(param.defaultValue);
    return Number.isNaN(parsed) ? undefined : parsed;
  }
  if (param.type === 'array' || param.type === 'object') {
    try {
      return JSON.parse(param.defaultValue);
    } catch {
      return undefined;
    }
  }
  return param.defaultValue;
}

export function buildToolJsonSchema(tool: McpTool): McpInputJsonSchema {
  const properties: McpInputJsonSchema['properties'] = {};
  const required: string[] = [];

  for (const param of tool.parameters) {
    const cleanName = param.name.trim();
    if (!cleanName) continue;
    const entry: McpInputJsonSchema['properties'][string] = {
      type: param.type,
    };
    if (param.description.trim()) {
      entry.description = param.description.trim();
    }
    if (param.enumValues && param.enumValues.length > 0) {
      entry.enum = param.enumValues.filter(Boolean);
    }
    const coercedDefault = coerceSchemaDefault(param);
    if (coercedDefault !== undefined) {
      entry.default = coercedDefault;
    }
    properties[cleanName] = entry;
    if (param.required) {
      required.push(cleanName);
    }
  }

  return required.length > 0
    ? { type: 'object', properties, required }
    : { type: 'object', properties };
}

export function buildMcpToolDefinition(tool: McpTool) {
  return {
    name: tool.name,
    description: tool.description,
    inputSchema: buildToolJsonSchema(tool),
  };
}

export function buildMcpResourceDefinition(resource: McpResource) {
  return {
    uri: resource.uri,
    name: resource.name,
    description: resource.description,
    mimeType: resource.mimeType,
  };
}

export function isValidMcpToolName(name: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(name.trim());
}

export function auditServerTokens(server: McpServerConfig): TokenAuditReport {
  const items: ItemTokenBreakdown[] = [];
  const issues: AuditIssue[] = [];
  const seenNames = new Set<string>();

  let toolsTokens = 0;
  let resourcesTokens = 0;
  let totalPayloadBytes = 0;

  for (const tool of server.tools) {
    const def = buildMcpToolDefinition(tool);
    const serialized = JSON.stringify(def);
    const bytes = byteLength(serialized);
    totalPayloadBytes += bytes;

    const descriptionTokens = estimateTokens(tool.description);
    const totalTokens = estimateTokens(serialized);
    const schemaTokens = Math.max(0, totalTokens - descriptionTokens);
    toolsTokens += totalTokens;

    let itemStatus: ItemTokenBreakdown['status'] = 'optimal';

    if (!isValidMcpToolName(tool.name)) {
      itemStatus = 'error';
      issues.push({
        id: `invalid-name-${tool.id}`,
        targetType: 'tool',
        targetId: tool.id,
        targetName: tool.name || '(unnamed tool)',
        severity: 'error',
        code: 'INVALID_TOOL_NAME',
        message: `Tool name "${tool.name}" should match /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.`,
        suggestion: 'Use snake_case or kebab-case letters, numbers, underscores, or hyphens.',
      });
    }

    const normalizedName = tool.name.trim().toLowerCase();
    if (normalizedName && seenNames.has(normalizedName)) {
      itemStatus = 'error';
      issues.push({
        id: `dup-${tool.id}`,
        targetType: 'tool',
        targetId: tool.id,
        targetName: tool.name,
        severity: 'error',
        code: 'DUPLICATE_TOOL_NAME',
        message: `Duplicate tool name "${tool.name}" collides in MCP tools/list.`,
        suggestion: 'Give every tool in the server a unique identifier.',
      });
    }
    if (normalizedName) seenNames.add(normalizedName);

    if (!tool.description.trim()) {
      if (itemStatus !== 'error') itemStatus = 'verbose';
      issues.push({
        id: `missing-desc-${tool.id}`,
        targetType: 'tool',
        targetId: tool.id,
        targetName: tool.name,
        severity: 'warning',
        code: 'MISSING_DESCRIPTION',
        message: `Tool "${tool.name}" has no description; LLMs struggle to decide when to invoke it.`,
        suggestion: 'Add a concise 1-sentence description (40–140 chars) stating purpose and boundaries.',
      });
    } else if (tool.description.length > VERBOSE_TOOL_DESC_CHARS) {
      if (itemStatus !== 'error') itemStatus = 'verbose';
      const targetChars = 120;
      const estimatedSavings = Math.max(
        10,
        descriptionTokens - estimateTokens(tool.description.slice(0, targetChars))
      );
      issues.push({
        id: `verbose-desc-${tool.id}`,
        targetType: 'tool',
        targetId: tool.id,
        targetName: tool.name,
        severity: 'warning',
        code: 'VERBOSE_TOOL_DESCRIPTION',
        message: `"${tool.name}" description is ${tool.description.length} chars (~${descriptionTokens} tokens), exceeding the 180-char prompt budget guideline.`,
        suggestion: 'Trim redundant examples or move detailed instructions into an MCP resource.',
        estimatedSavingsTokens: estimatedSavings,
      });
    }

    for (const param of tool.parameters) {
      if (param.description.length > VERBOSE_PARAM_DESC_CHARS) {
        if (itemStatus !== 'error') itemStatus = 'verbose';
        issues.push({
          id: `verbose-param-${tool.id}-${param.id}`,
          targetType: 'tool',
          targetId: tool.id,
          targetName: `${tool.name}.${param.name}`,
          severity: 'warning',
          code: 'VERBOSE_PARAM_DESCRIPTION',
          message: `Parameter "${param.name}" description is ${param.description.length} chars; overly long parameter docs bloat system prompts.`,
          suggestion: 'Keep parameter descriptions under 100 chars and rely on JSON Schema enum/default.',
          estimatedSavingsTokens: Math.max(5, Math.round((param.description.length - 80) / 4)),
        });
      }
    }

    if (tool.mockResponse.trim()) {
      try {
        JSON.parse(tool.mockResponse);
      } catch {
        // Non-JSON plain text mock responses are valid in MCP text content, so don't treat plain text as error
        // unless it starts like JSON (`{` or `[`) and is malformed.
        const t = tool.mockResponse.trim();
        if (t.startsWith('{') || t.startsWith('[')) {
          itemStatus = 'error';
          issues.push({
            id: `invalid-mock-${tool.id}`,
            targetType: 'tool',
            targetId: tool.id,
            targetName: tool.name,
            severity: 'error',
            code: 'INVALID_MOCK_JSON',
            message: `Mock response for "${tool.name}" starts with JSON syntax but fails JSON.parse.`,
            suggestion: 'Fix missing quotes/commas in the mock response editor.',
          });
        }
      }
    }

    items.push({
      id: tool.id,
      kind: 'tool',
      name: tool.name || '(unnamed)',
      descriptionChars: tool.description.length,
      descriptionTokens,
      schemaTokens,
      totalTokens,
      bytes,
      paramCount: tool.parameters.length,
      status: itemStatus,
    });
  }

  for (const resource of server.resources) {
    const def = buildMcpResourceDefinition(resource);
    const serialized = JSON.stringify(def);
    const bytes = byteLength(serialized);
    totalPayloadBytes += bytes;

    const descriptionTokens = estimateTokens(resource.description);
    const totalTokens = estimateTokens(serialized);
    const schemaTokens = Math.max(0, totalTokens - descriptionTokens);
    resourcesTokens += totalTokens;

    let itemStatus: ItemTokenBreakdown['status'] = 'optimal';
    if (resource.description.length > VERBOSE_TOOL_DESC_CHARS) {
      itemStatus = 'verbose';
      issues.push({
        id: `verbose-res-${resource.id}`,
        targetType: 'resource',
        targetId: resource.id,
        targetName: resource.name,
        severity: 'warning',
        code: 'VERBOSE_TOOL_DESCRIPTION',
        message: `Resource "${resource.name}" description is ${resource.description.length} chars (~${descriptionTokens} tokens).`,
        suggestion: 'Keep resource metadata summaries under 180 chars.',
        estimatedSavingsTokens: Math.max(8, descriptionTokens - 22),
      });
    }

    items.push({
      id: resource.id,
      kind: 'resource',
      name: resource.name || resource.uri,
      descriptionChars: resource.description.length,
      descriptionTokens,
      schemaTokens,
      totalTokens,
      bytes,
      paramCount: 0,
      status: itemStatus,
    });
  }

  const protocolFramingTokens =
    server.tools.length > 0 || server.resources.length > 0 ? PROTOCOL_BASE_FRAMING_TOKENS : 0;
  const totalUpfrontTokens = protocolFramingTokens + toolsTokens + resourcesTokens;

  if (totalUpfrontTokens > HIGH_OVERHEAD_TOKEN_THRESHOLD) {
    issues.push({
      id: 'high-server-overhead',
      targetType: 'server',
      targetId: server.id,
      targetName: server.name,
      severity: 'warning',
      code: 'HIGH_SERVER_OVERHEAD',
      message: `Total upfront schema overhead is ~${totalUpfrontTokens} tokens across ${server.tools.length} tools and ${server.resources.length} resources.`,
      suggestion: 'Split rarely used tools into a separate MCP server or tighten descriptions.',
    });
  }

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarning = issues.some((i) => i.severity === 'warning');

  return {
    protocolFramingTokens,
    toolsTokens,
    resourcesTokens,
    totalUpfrontTokens,
    totalPayloadBytes,
    percentOf128k: Number(((totalUpfrontTokens / 128000) * 100).toFixed(2)),
    percentOf200k: Number(((totalUpfrontTokens / 200000) * 100).toFixed(2)),
    items: items.sort((a, b) => b.totalTokens - a.totalTokens),
    issues,
    health: hasError ? 'error' : hasWarning ? 'warning' : 'healthy',
  };
}

function trimSentence(text: string, maxLen: number): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxLen) return clean;
  const firstSentenceMatch = clean.match(/^[^.!?]+[.!?]/);
  if (firstSentenceMatch && firstSentenceMatch[0].length <= maxLen && firstSentenceMatch[0].length >= 24) {
    return firstSentenceMatch[0].trim();
  }
  const sliced = clean.slice(0, maxLen - 1).trimEnd();
  const lastSpace = sliced.lastIndexOf(' ');
  const cutoff = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cutoff.replace(/[,;:\-]+$/, '')}.`;
}

export function compactVerboseDescriptions(server: McpServerConfig): McpServerConfig {
  return {
    ...server,
    tools: server.tools.map((tool) => ({
      ...tool,
      description: trimSentence(tool.description, 140),
      parameters: tool.parameters.map((param) => ({
        ...param,
        description: trimSentence(param.description, 88),
      })),
    })),
    resources: server.resources.map((res) => ({
      ...res,
      description: trimSentence(res.description, 140),
    })),
  };
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  coercedArgs: Record<string, unknown>;
}

export function validateToolArguments(
  tool: McpTool,
  rawInputs: Record<string, string | boolean>
): ValidationResult {
  const errors: Record<string, string> = {};
  const coercedArgs: Record<string, unknown> = {};

  for (const param of tool.parameters) {
    const name = param.name.trim();
    if (!name) continue;
    const raw = rawInputs[name];

    if (param.type === 'boolean') {
      if (raw === undefined || raw === '') {
        if (param.required) {
          errors[name] = 'Required boolean value.';
        }
      } else {
        coercedArgs[name] = raw === true || raw === 'true';
      }
      continue;
    }

    const strVal = typeof raw === 'string' ? raw.trim() : '';
    if (!strVal) {
      if (param.required) {
        errors[name] = `Required ${param.type} parameter.`;
      }
      continue;
    }

    if (param.enumValues && param.enumValues.length > 0 && !param.enumValues.includes(strVal)) {
      errors[name] = `Must be one of: ${param.enumValues.join(', ')}.`;
      continue;
    }

    if (param.type === 'integer') {
      if (!/^-?\d+$/.test(strVal)) {
        errors[name] = 'Must be a valid integer.';
      } else {
        coercedArgs[name] = parseInt(strVal, 10);
      }
    } else if (param.type === 'number') {
      const n = Number(strVal);
      if (Number.isNaN(n)) {
        errors[name] = 'Must be a valid number.';
      } else {
        coercedArgs[name] = n;
      }
    } else if (param.type === 'array') {
      try {
        const parsed = JSON.parse(strVal);
        if (!Array.isArray(parsed)) {
          errors[name] = 'Must be a valid JSON array (e.g. ["a", "b"]).';
        } else {
          coercedArgs[name] = parsed;
        }
      } catch {
        errors[name] = 'Invalid JSON array syntax.';
      }
    } else if (param.type === 'object') {
      try {
        const parsed = JSON.parse(strVal);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          errors[name] = 'Must be a valid JSON object (e.g. {"key": "value"}).';
        } else {
          coercedArgs[name] = parsed;
        }
      } catch {
        errors[name] = 'Invalid JSON object syntax.';
      }
    } else {
      coercedArgs[name] = strVal;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    coercedArgs,
  };
}

export function interpolateTemplate(template: string, args: Record<string, unknown>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g, (_match, key: string) => {
    const val = args[key];
    if (val === undefined || val === null) return '';
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  });
}

export function executeMockToolCall(
  tool: McpTool,
  coercedArgs: Record<string, unknown>,
  requestId: number
): PlaygroundExecution {
  const request: JsonRpcRequest = {
    jsonrpc: '2.0',
    id: requestId,
    method: 'tools/call',
    params: {
      name: tool.name,
      arguments: coercedArgs,
    },
  };

  const renderedText = interpolateTemplate(tool.mockResponse || '{}', coercedArgs);
  let formattedContent = renderedText;
  let structuredContent: unknown = undefined;

  try {
    const parsed = JSON.parse(renderedText);
    formattedContent = JSON.stringify(parsed, null, 2);
    structuredContent = parsed;
  } catch {
    // Keep rendered text directly for plain-text responses
  }

  const response: JsonRpcResponse = {
    jsonrpc: '2.0',
    id: requestId,
    result: {
      content: [
        {
          type: 'text',
          text: formattedContent,
        },
      ],
      ...(structuredContent !== undefined ? { structuredContent } : {}),
      isError: false,
    },
  };

  const reqJson = JSON.stringify(request, null, 2);
  const resJson = JSON.stringify(response, null, 2);
  const requestTokens = estimateTokens(reqJson);
  const responseTokens = estimateTokens(resJson);
  const payloadBytes = byteLength(reqJson) + byteLength(resJson);
  const durationMs = 12 + ((requestId * 7 + formattedContent.length) % 29);

  return {
    id: `exec-${requestId}-${Date.now()}`,
    timestamp: new Date().toLocaleTimeString([], { hour12: false }),
    targetType: 'tool',
    targetName: tool.name,
    request,
    response,
    requestTokens,
    responseTokens,
    totalTokens: requestTokens + responseTokens,
    payloadBytes,
    durationMs,
    status: 'ok',
  };
}

export function executeMockResourceRead(
  resource: McpResource,
  requestId: number
): PlaygroundExecution {
  const request: JsonRpcRequest = {
    jsonrpc: '2.0',
    id: requestId,
    method: 'resources/read',
    params: {
      uri: resource.uri,
    },
  };

  const response: JsonRpcResponse = {
    jsonrpc: '2.0',
    id: requestId,
    result: {
      contents: [
        {
          uri: resource.uri,
          mimeType: resource.mimeType,
          text: resource.mockContent,
        },
      ],
    },
  };

  const reqJson = JSON.stringify(request, null, 2);
  const resJson = JSON.stringify(response, null, 2);
  const requestTokens = estimateTokens(reqJson);
  const responseTokens = estimateTokens(resJson);

  return {
    id: `exec-res-${requestId}-${Date.now()}`,
    timestamp: new Date().toLocaleTimeString([], { hour12: false }),
    targetType: 'resource',
    targetName: resource.uri,
    request,
    response,
    requestTokens,
    responseTokens,
    totalTokens: requestTokens + responseTokens,
    payloadBytes: byteLength(reqJson) + byteLength(resJson),
    durationMs: 8 + ((requestId * 5 + resource.mockContent.length) % 19),
    status: 'ok',
  };
}

export function parseImportedServerJson(
  raw: string
): { ok: true; server: McpServerConfig; summary: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Input is empty. Paste valid JSON or drop an MCP JSON file.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
    return { ok: false, error: `Malformed JSON: ${msg}` };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Expected a JSON object or an array of MCP tool definitions.' };
  }

  // Case 1: Array of standard MCP tools (from tools/list)
  if (Array.isArray(parsed)) {
    const tools = parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object' && 'name' in item))
      .map((item, idx) => convertRawToolToMcpTool(item, idx));
    if (tools.length === 0) {
      return { ok: false, error: 'JSON array did not contain any valid tool objects with a "name" property.' };
    }
    return {
      ok: true,
      summary: `Imported ${tools.length} MCP tool${tools.length === 1 ? '' : 's'} from array`,
      server: {
        id: `imported-${Date.now()}`,
        name: 'imported-mcp-server',
        version: '1.0.0',
        description: 'Imported from raw MCP tools/list array.',
        transport: 'stdio',
        command: 'npx',
        args: ['-y', 'tsx', './server.ts'],
        url: 'http://localhost:3100/mcp',
        env: [],
        tools,
        resources: [],
      },
    };
  }

  const obj = parsed as Record<string, unknown>;

  // Case 2: Claude Desktop / Cursor / Windsurf mcpServers config
  if (obj.mcpServers && typeof obj.mcpServers === 'object' && !Array.isArray(obj.mcpServers)) {
    const entries = Object.entries(obj.mcpServers as Record<string, unknown>);
    if (entries.length === 0) {
      return { ok: false, error: 'mcpServers object is empty.' };
    }
    const [serverName, rawCfg] = entries[0];
    const cfg = (rawCfg && typeof rawCfg === 'object' ? rawCfg : {}) as Record<string, unknown>;
    const envObj = (cfg.env && typeof cfg.env === 'object' ? cfg.env : {}) as Record<string, unknown>;
    const env = Object.entries(envObj).map(([key, value], idx) => ({
      id: `imp-env-${idx}`,
      key,
      value: String(value ?? ''),
    }));
    const isHttp = typeof cfg.url === 'string' && cfg.url.length > 0;
    return {
      ok: true,
      summary: `Imported client config for "${serverName}"`,
      server: {
        id: `imported-${Date.now()}`,
        name: serverName,
        version: '1.0.0',
        description: `Imported ${isHttp ? 'HTTP' : 'stdio'} MCP client configuration.`,
        transport: isHttp ? 'http' : 'stdio',
        command: typeof cfg.command === 'string' ? cfg.command : 'npx',
        args: Array.isArray(cfg.args) ? cfg.args.map(String) : ['-y', 'tsx', './server.ts'],
        url: isHttp ? String(cfg.url) : 'http://localhost:3100/mcp',
        env,
        tools: [
          {
            id: `imp-tool-1`,
            name: 'ping',
            description: 'Health check tool scaffolded from client configuration import.',
            parameters: [],
            mockResponse: JSON.stringify({ ok: true, server: serverName }, null, 2),
          },
        ],
        resources: [],
      },
    };
  }

  // Case 3: Native MCP Studio manifest or { tools: [...], resources: [...] }
  if (Array.isArray(obj.tools) || Array.isArray(obj.resources)) {
    const tools = Array.isArray(obj.tools)
      ? obj.tools
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item, idx) => convertRawToolToMcpTool(item, idx))
      : [];
    const resources: McpResource[] = Array.isArray(obj.resources)
      ? obj.resources
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item, idx) => ({
            id: typeof item.id === 'string' ? item.id : `imp-res-${idx}`,
            uri: typeof item.uri === 'string' ? item.uri : `resource://item-${idx + 1}`,
            name: typeof item.name === 'string' ? item.name : `Resource ${idx + 1}`,
            description: typeof item.description === 'string' ? item.description : '',
            mimeType: typeof item.mimeType === 'string' ? item.mimeType : 'application/json',
            mockContent:
              typeof item.mockContent === 'string'
                ? item.mockContent
                : JSON.stringify({ uri: item.uri ?? `resource://item-${idx + 1}` }, null, 2),
          }))
      : [];

    const env = Array.isArray(obj.env)
      ? obj.env
          .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
          .map((e, idx) => ({
            id: typeof e.id === 'string' ? e.id : `imp-env-${idx}`,
            key: String(e.key ?? ''),
            value: String(e.value ?? ''),
          }))
      : [];

    return {
      ok: true,
      summary: `Imported "${String(obj.name || 'custom-mcp-server')}" (${tools.length} tools, ${resources.length} resources)`,
      server: {
        id: typeof obj.id === 'string' ? obj.id : `imported-${Date.now()}`,
        name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : 'custom-mcp-server',
        version: typeof obj.version === 'string' ? obj.version : '1.0.0',
        description: typeof obj.description === 'string' ? obj.description : 'Imported MCP server definition.',
        transport: obj.transport === 'http' ? 'http' : 'stdio',
        command: typeof obj.command === 'string' ? obj.command : 'npx',
        args: Array.isArray(obj.args) ? obj.args.map(String) : ['-y', 'tsx', './server.ts'],
        url: typeof obj.url === 'string' ? obj.url : 'http://localhost:3100/mcp',
        env,
        tools,
        resources,
      },
    };
  }

  return {
    ok: false,
    error: 'Unrecognized JSON structure. Expected an MCP Studio manifest, a tools array, or an { "mcpServers": { ... } } config.',
  };
}

function convertRawToolToMcpTool(item: Record<string, unknown>, idx: number): McpTool {
  let parameters: ToolParameter[] = [];

  if (Array.isArray(item.parameters)) {
    parameters = item.parameters
      .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
      .map((p, pIdx) => ({
        id: typeof p.id === 'string' ? p.id : `imp-p-${idx}-${pIdx}`,
        name: String(p.name ?? `param_${pIdx + 1}`),
        type: normalizeSchemaType(p.type),
        description: typeof p.description === 'string' ? p.description : '',
        required: Boolean(p.required),
        defaultValue: p.defaultValue !== undefined ? String(p.defaultValue) : undefined,
        enumValues: Array.isArray(p.enumValues) ? p.enumValues.map(String) : undefined,
      }));
  } else if (item.inputSchema && typeof item.inputSchema === 'object') {
    const schema = item.inputSchema as Record<string, unknown>;
    const props = (schema.properties && typeof schema.properties === 'object'
      ? schema.properties
      : {}) as Record<string, Record<string, unknown>>;
    const reqSet = new Set(Array.isArray(schema.required) ? schema.required.map(String) : []);
    parameters = Object.entries(props).map(([pName, pDef], pIdx) => ({
      id: `imp-p-${idx}-${pIdx}`,
      name: pName,
      type: normalizeSchemaType(pDef?.type),
      description: typeof pDef?.description === 'string' ? pDef.description : '',
      required: reqSet.has(pName),
      defaultValue: pDef?.default !== undefined ? String(pDef.default) : undefined,
      enumValues: Array.isArray(pDef?.enum) ? pDef.enum.map(String) : undefined,
    }));
  }

  const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim() : `tool_${idx + 1}`;
  const mockResponse =
    typeof item.mockResponse === 'string'
      ? item.mockResponse
      : JSON.stringify({ tool: name, status: 'ok' }, null, 2);

  return {
    id: typeof item.id === 'string' ? item.id : `imp-tool-${idx}-${Date.now()}`,
    name,
    description: typeof item.description === 'string' ? item.description : '',
    parameters,
    mockResponse,
  };
}

function normalizeSchemaType(raw: unknown): ToolParameter['type'] {
  const valid: ToolParameter['type'][] = ['string', 'number', 'integer', 'boolean', 'array', 'object'];
  return valid.includes(raw as ToolParameter['type']) ? (raw as ToolParameter['type']) : 'string';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(2)} KB`;
}
