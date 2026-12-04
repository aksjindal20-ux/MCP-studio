export type JsonSchemaType = 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';

export interface ToolParameter {
  id: string;
  name: string;
  type: JsonSchemaType;
  description: string;
  required: boolean;
  defaultValue?: string;
  enumValues?: string[];
}

export interface McpTool {
  id: string;
  name: string;
  description: string;
  parameters: ToolParameter[];
  mockResponse: string;
}

export interface McpResource {
  id: string;
  uri: string;
  name: string;
  description: string;
  mimeType: string;
  mockContent: string;
}

export interface McpEnvVar {
  id: string;
  key: string;
  value: string;
}

export type TransportType = 'stdio' | 'http';

export interface McpServerConfig {
  id: string;
  name: string;
  version: string;
  description: string;
  transport: TransportType;
  command: string;
  args: string[];
  url: string;
  env: McpEnvVar[];
  tools: McpTool[];
  resources: McpResource[];
}

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id: number;
  method: 'tools/call' | 'resources/read';
  params: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: number;
  result?: Record<string, unknown>;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface PlaygroundExecution {
  id: string;
  timestamp: string;
  targetType: 'tool' | 'resource';
  targetName: string;
  request: JsonRpcRequest;
  response: JsonRpcResponse;
  requestTokens: number;
  responseTokens: number;
  totalTokens: number;
  payloadBytes: number;
  durationMs: number;
  status: 'ok' | 'error';
}

export type AuditSeverity = 'warning' | 'error';

export interface AuditIssue {
  id: string;
  targetType: 'tool' | 'resource' | 'server';
  targetId: string;
  targetName: string;
  severity: AuditSeverity;
  code:
    | 'VERBOSE_TOOL_DESCRIPTION'
    | 'VERBOSE_PARAM_DESCRIPTION'
    | 'MISSING_DESCRIPTION'
    | 'HIGH_SERVER_OVERHEAD'
    | 'DUPLICATE_TOOL_NAME'
    | 'INVALID_MOCK_JSON'
    | 'INVALID_TOOL_NAME';
  message: string;
  suggestion: string;
  estimatedSavingsTokens?: number;
}

export interface ItemTokenBreakdown {
  id: string;
  kind: 'tool' | 'resource';
  name: string;
  descriptionChars: number;
  descriptionTokens: number;
  schemaTokens: number;
  totalTokens: number;
  bytes: number;
  paramCount: number;
  status: 'optimal' | 'verbose' | 'error';
}

export interface TokenAuditReport {
  protocolFramingTokens: number;
  toolsTokens: number;
  resourcesTokens: number;
  totalUpfrontTokens: number;
  totalPayloadBytes: number;
  percentOf128k: number;
  percentOf200k: number;
  items: ItemTokenBreakdown[];
  issues: AuditIssue[];
  health: 'healthy' | 'warning' | 'error';
}

export type WorkspaceTab = 'designer' | 'playground' | 'auditor' | 'export';

export type ExportClient =
  | 'claude-code'
  | 'claude-desktop'
  | 'cursor'
  | 'windsurf'
  | 'typescript-server';
