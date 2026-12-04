import test from 'node:test';
import assert from 'node:assert/strict';
import { cloneTemplate, SERVER_TEMPLATES } from '../data/templates';
import {
  auditServerTokens,
  buildToolJsonSchema,
  compactVerboseDescriptions,
  estimateTokens,
  executeMockResourceRead,
  executeMockToolCall,
  parseImportedServerJson,
  validateToolArguments,
} from './mcpEngine';
import {
  generateClaudeCodeCommand,
  generateClaudeDesktopConfig,
  generateCursorConfig,
  generateReadmeMarkdown,
  generateTypeScriptServerCode,
  generateWindsurfConfig,
} from './configExporters';

test('estimateTokens returns zero for empty text and scales monotonically', () => {
  assert.equal(estimateTokens(''), 0);
  assert.equal(estimateTokens('   '), 0);
  const shortTokens = estimateTokens('List open pull requests');
  const longTokens = estimateTokens(
    'List open pull requests filtered by label, author, milestone, draft status, and CI checks.'
  );
  assert.ok(shortTokens > 0);
  assert.ok(longTokens > shortTokens);
});

test('all 4 prebuilt templates clone cleanly with tools and resources', () => {
  assert.equal(SERVER_TEMPLATES.length, 4);
  for (const tpl of SERVER_TEMPLATES) {
    const cloned = cloneTemplate(tpl.id);
    assert.ok(cloned.tools.length >= 3, `${tpl.id} should have >=3 tools`);
    assert.ok(cloned.resources.length >= 1, `${tpl.id} should have >=1 resource`);
  }
});

test('buildToolJsonSchema outputs valid JSON Schema object with required array', () => {
  const server = cloneTemplate('github-pr-triage');
  const prDiffTool = server.tools.find((t) => t.name === 'get_pr_diff');
  assert.ok(prDiffTool);
  const schema = buildToolJsonSchema(prDiffTool);
  assert.equal(schema.type, 'object');
  assert.deepEqual(schema.required, ['repo', 'pr_number']);
  assert.equal(schema.properties.pr_number.type, 'integer');
  assert.equal(schema.properties.exclude_lockfiles.default, true);
});

test('auditServerTokens flags verbose tool description and compactVerboseDescriptions reduces tokens', () => {
  const server = cloneTemplate('postgres-reader');
  const initialReport = auditServerTokens(server);
  assert.ok(initialReport.totalUpfrontTokens > 100);
  const verboseIssue = initialReport.issues.find((i) => i.code === 'VERBOSE_TOOL_DESCRIPTION');
  assert.ok(verboseIssue, 'Postgres Reader query_readonly should trigger verbose description warning');
  assert.equal(initialReport.health, 'warning');

  const compacted = compactVerboseDescriptions(server);
  const afterReport = auditServerTokens(compacted);
  assert.ok(afterReport.totalUpfrontTokens < initialReport.totalUpfrontTokens);
  assert.equal(
    afterReport.issues.filter((i) => i.code === 'VERBOSE_TOOL_DESCRIPTION').length,
    0
  );
});

test('validateToolArguments catches missing required fields and invalid integer types', () => {
  const server = cloneTemplate('github-pr-triage');
  const reviewTool = server.tools.find((t) => t.name === 'post_review_comment');
  assert.ok(reviewTool);

  const missing = validateToolArguments(reviewTool, { pr_number: '', event: 'COMMENT', body: '' });
  assert.equal(missing.valid, false);
  assert.ok(missing.errors.pr_number);
  assert.ok(missing.errors.body);

  const badInt = validateToolArguments(reviewTool, {
    pr_number: 'not-a-number',
    event: 'APPROVE',
    body: 'LGTM',
  });
  assert.equal(badInt.valid, false);
  assert.ok(badInt.errors.pr_number);

  const good = validateToolArguments(reviewTool, {
    pr_number: '418',
    event: 'APPROVE',
    body: 'Looks good',
  });
  assert.equal(good.valid, true);
  assert.equal(good.coercedArgs.pr_number, 418);
});

test('executeMockToolCall builds spec-compliant JSON-RPC 2.0 payloads and interpolates variables', () => {
  const server = cloneTemplate('postgres-reader');
  const describeTool = server.tools.find((t) => t.name === 'describe_table');
  assert.ok(describeTool);

  const execution = executeMockToolCall(
    describeTool,
    { schema: 'billing', table_name: 'invoices' },
    7
  );
  assert.equal(execution.request.jsonrpc, '2.0');
  assert.equal(execution.request.id, 7);
  assert.equal(execution.request.method, 'tools/call');
  assert.equal(execution.response.jsonrpc, '2.0');
  assert.equal(execution.response.id, 7);

  const content = execution.response.result?.content as Array<{ type: string; text: string }>;
  assert.ok(Array.isArray(content));
  assert.ok(content[0].text.includes('"schema": "billing"'));
  assert.ok(content[0].text.includes('"table": "invoices"'));
  assert.ok(execution.totalTokens > 0);
});

test('executeMockResourceRead builds JSON-RPC 2.0 resources/read response', () => {
  const server = cloneTemplate('docker-inspector');
  const resource = server.resources[0];
  const execution = executeMockResourceRead(resource, 3);
  assert.equal(execution.request.method, 'resources/read');
  assert.equal(execution.request.params.uri, resource.uri);
  const contents = execution.response.result?.contents as Array<{ uri: string; text: string }>;
  assert.equal(contents[0].uri, resource.uri);
});

test('parseImportedServerJson supports MCP manifest, tools array, Claude config, and rejects malformed JSON', () => {
  const malformed = parseImportedServerJson('{ bad json');
  assert.equal(malformed.ok, false);

  const claudeCfg = parseImportedServerJson(
    JSON.stringify({
      mcpServers: {
        'stripe-billing': {
          command: 'npx',
          args: ['-y', '@stripe/mcp'],
          env: { STRIPE_KEY: 'sk_test_123' },
        },
      },
    })
  );
  assert.equal(claudeCfg.ok, true);
  if (claudeCfg.ok) {
    assert.equal(claudeCfg.server.name, 'stripe-billing');
    assert.equal(claudeCfg.server.env[0].key, 'STRIPE_KEY');
  }

  const toolsArray = parseImportedServerJson(
    JSON.stringify([
      {
        name: 'get_weather',
        description: 'Fetch weather forecast',
        inputSchema: {
          type: 'object',
          properties: { city: { type: 'string', description: 'City name' } },
          required: ['city'],
        },
      },
    ])
  );
  assert.equal(toolsArray.ok, true);
  if (toolsArray.ok) {
    assert.equal(toolsArray.server.tools[0].name, 'get_weather');
    assert.equal(toolsArray.server.tools[0].parameters[0].name, 'city');
    assert.equal(toolsArray.server.tools[0].parameters[0].required, true);
  }
});

test('config exporters generate valid Claude Code, Claude Desktop, Cursor, Windsurf, TS server, and README', () => {
  const server = cloneTemplate('postgres-reader');

  const claudeCli = generateClaudeCodeCommand(server);
  assert.ok(claudeCli.startsWith('claude mcp add --transport stdio postgres-reader'));
  assert.ok(claudeCli.includes('DATABASE_URL='));

  const desktopJson = JSON.parse(generateClaudeDesktopConfig(server));
  assert.ok(desktopJson.mcpServers['postgres-reader']);

  const cursorJson = JSON.parse(generateCursorConfig(server));
  assert.equal(cursorJson.mcpServers['postgres-reader'].command, 'npx');

  const windsurfJson = JSON.parse(generateWindsurfConfig(server));
  assert.ok(windsurfJson.mcpServers['postgres-reader']);

  const tsCode = generateTypeScriptServerCode(server);
  assert.ok(tsCode.includes('@modelcontextprotocol/sdk/server/index.js'));
  assert.ok(tsCode.includes('query_readonly'));
  assert.ok(tsCode.includes('postgres://analytics/public/tables'));

  const readme = generateReadmeMarkdown(server);
  assert.ok(readme.includes('# MCP Studio'));
  assert.ok(readme.includes('MIT © aks'));
});
