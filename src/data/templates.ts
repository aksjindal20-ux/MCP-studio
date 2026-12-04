import type { McpServerConfig } from '../types/mcp';

export interface ServerTemplateMeta {
  id: string;
  label: string;
  tagline: string;
  config: McpServerConfig;
}

export const SERVER_TEMPLATES: ServerTemplateMeta[] = [
  {
    id: 'postgres-reader',
    label: 'Postgres Reader',
    tagline: 'Read-only SQL querying, schema inspection, and query plan diagnostics.',
    config: {
      id: 'postgres-reader',
      name: 'postgres-reader',
      version: '1.0.0',
      description: 'Read-only PostgreSQL introspection and analytical query server.',
      transport: 'stdio',
      command: 'npx',
      args: ['-y', 'tsx', './server.ts'],
      url: 'http://localhost:3100/mcp',
      env: [
        { id: 'env-1', key: 'DATABASE_URL', value: 'postgresql://readonly@localhost:5432/analytics' },
        { id: 'env-2', key: 'STATEMENT_TIMEOUT_MS', value: '5000' },
      ],
      tools: [
        {
          id: 'pg-query',
          name: 'query_readonly',
          description:
            'Execute a parameterized read-only SELECT query inside a READ ONLY transaction with row caps and statement timeout guards. Note: always inspect the table schema before writing complex joins, avoid SELECT * on wide analytics tables, prefer explicit column lists, and keep limits below 200 rows so the assistant context window does not overflow during iterative debugging.',
          parameters: [
            {
              id: 'p-sql',
              name: 'sql',
              type: 'string',
              description: 'Read-only SQL SELECT statement to execute against the analytics cluster.',
              required: true,
              defaultValue: 'SELECT plan_tier, count(*) AS orgs FROM organizations GROUP BY 1 ORDER BY 2 DESC',
            },
            {
              id: 'p-limit',
              name: 'max_rows',
              type: 'integer',
              description: 'Maximum rows returned in the payload (1 to 500).',
              required: false,
              defaultValue: '50',
            },
            {
              id: 'p-explain',
              name: 'include_timing',
              type: 'boolean',
              description: 'Include execution duration and buffer cache hit statistics.',
              required: false,
              defaultValue: 'true',
            },
          ],
          mockResponse: JSON.stringify(
            {
              query: '{{sql}}',
              max_rows: '{{max_rows}}',
              row_count: 3,
              execution_ms: 14.2,
              rows: [
                { plan_tier: 'enterprise', orgs: 148, mrr_usd: 192400 },
                { plan_tier: 'pro', orgs: 1204, mrr_usd: 58996 },
                { plan_tier: 'starter', orgs: 4812, mrr_usd: 0 },
              ],
            },
            null,
            2
          ),
        },
        {
          id: 'pg-describe',
          name: 'describe_table',
          description: 'Return columns, data types, indexes, and foreign keys for a table.',
          parameters: [
            {
              id: 'p-schema',
              name: 'schema',
              type: 'string',
              description: 'PostgreSQL schema name.',
              required: false,
              defaultValue: 'public',
            },
            {
              id: 'p-table',
              name: 'table_name',
              type: 'string',
              description: 'Exact table identifier to inspect.',
              required: true,
              defaultValue: 'organizations',
            },
          ],
          mockResponse: JSON.stringify(
            {
              schema: '{{schema}}',
              table: '{{table_name}}',
              estimated_rows: 6164,
              columns: [
                { name: 'id', type: 'uuid', nullable: false, primary_key: true },
                { name: 'slug', type: 'text', nullable: false, unique: true },
                { name: 'plan_tier', type: 'text', nullable: false, indexed: true },
                { name: 'created_at', type: 'timestamptz', nullable: false },
              ],
              indexes: ['organizations_pkey', 'idx_organizations_plan_tier'],
            },
            null,
            2
          ),
        },
        {
          id: 'pg-explain',
          name: 'explain_query',
          description: 'Run EXPLAIN (FORMAT JSON) to estimate cost and index usage without modifying rows.',
          parameters: [
            {
              id: 'p-exp-sql',
              name: 'sql',
              type: 'string',
              description: 'SQL query to analyze.',
              required: true,
              defaultValue: 'SELECT * FROM organizations WHERE plan_tier = \'enterprise\'',
            },
            {
              id: 'p-buffers',
              name: 'analyze',
              type: 'boolean',
              description: 'Execute query inside a rolled-back read-only transaction for actual timings.',
              required: false,
              defaultValue: 'false',
            },
          ],
          mockResponse: JSON.stringify(
            {
              analyzed: '{{analyze}}',
              node_type: 'Index Scan',
              index_name: 'idx_organizations_plan_tier',
              startup_cost: 0.28,
              total_cost: 12.64,
              plan_rows: 148,
            },
            null,
            2
          ),
        },
      ],
      resources: [
        {
          id: 'pg-res-tables',
          uri: 'postgres://analytics/public/tables',
          name: 'Public Schema Catalog',
          description: 'Live inventory of read-accessible tables and row estimates.',
          mimeType: 'application/json',
          mockContent: JSON.stringify(
            {
              database: 'analytics',
              schema: 'public',
              tables: [
                { name: 'organizations', rows: 6164, size_mb: 18.4 },
                { name: 'subscriptions', rows: 5910, size_mb: 24.1 },
                { name: 'usage_events', rows: 4820912, size_mb: 1420.6 },
              ],
            },
            null,
            2
          ),
        },
        {
          id: 'pg-res-locks',
          uri: 'postgres://analytics/pg_stat_activity',
          name: 'Active Read Connections',
          description: 'Current active queries and lock wait summary.',
          mimeType: 'application/json',
          mockContent: JSON.stringify(
            {
              active_connections: 12,
              blocked_queries: 0,
              cache_hit_ratio: 0.994,
            },
            null,
            2
          ),
        },
      ],
    },
  },
  {
    id: 'github-pr-triage',
    label: 'GitHub PR Triage',
    tagline: 'Inspect open pull requests, fetch diffs, verify CI checks, and post inline reviews.',
    config: {
      id: 'github-pr-triage',
      name: 'github-pr-triage',
      version: '1.2.0',
      description: 'Automate pull request triage, diff inspection, and CI failure diagnosis.',
      transport: 'stdio',
      command: 'npx',
      args: ['-y', 'tsx', './server.ts'],
      url: 'http://localhost:3101/mcp',
      env: [
        { id: 'gh-env-1', key: 'GITHUB_TOKEN', value: 'ghp_replace_with_scoped_pat' },
        { id: 'gh-env-2', key: 'DEFAULT_REPO', value: 'acme/core-api' },
      ],
      tools: [
        {
          id: 'gh-list-prs',
          name: 'list_open_prs',
          description: 'List open pull requests filtered by label, author, or review status.',
          parameters: [
            {
              id: 'gh-repo',
              name: 'repo',
              type: 'string',
              description: 'Repository in owner/name format.',
              required: true,
              defaultValue: 'acme/core-api',
            },
            {
              id: 'gh-label',
              name: 'label',
              type: 'string',
              description: 'Optional label filter such as bug, security, or breaking.',
              required: false,
              defaultValue: 'needs-review',
            },
            {
              id: 'gh-state',
              name: 'review_state',
              type: 'string',
              description: 'Filter by review readiness.',
              required: false,
              defaultValue: 'open',
              enumValues: ['open', 'draft', 'changes_requested', 'approved'],
            },
          ],
          mockResponse: JSON.stringify(
            {
              repo: '{{repo}}',
              filter_label: '{{label}}',
              pull_requests: [
                {
                  number: 418,
                  title: 'fix(auth): enforce strict PKCE verifier length on token exchange',
                  author: 'mchen',
                  additions: 64,
                  deletions: 12,
                  ci_status: 'passing',
                },
                {
                  number: 421,
                  title: 'perf(cache): coalesce concurrent Redis pipeline reads',
                  author: 'sravani',
                  additions: 189,
                  deletions: 74,
                  ci_status: 'failing',
                },
              ],
            },
            null,
            2
          ),
        },
        {
          id: 'gh-pr-diff',
          name: 'get_pr_diff',
          description:
            'Fetch the unified diff hunks for a specific pull request with optional path glob filtering so reviewers can inspect targeted files without pulling lockfiles or snapshots into context.',
          parameters: [
            {
              id: 'gh-d-repo',
              name: 'repo',
              type: 'string',
              description: 'Repository slug (owner/name).',
              required: true,
              defaultValue: 'acme/core-api',
            },
            {
              id: 'gh-d-num',
              name: 'pr_number',
              type: 'integer',
              description: 'Pull request number.',
              required: true,
              defaultValue: '418',
            },
            {
              id: 'gh-d-exclude',
              name: 'exclude_lockfiles',
              type: 'boolean',
              description: 'Strip package-lock.json, pnpm-lock.yaml, and generated snapshots.',
              required: false,
              defaultValue: 'true',
            },
          ],
          mockResponse: JSON.stringify(
            {
              repo: '{{repo}}',
              pr_number: '{{pr_number}}',
              files_changed: 2,
              hunks: [
                {
                  path: 'src/auth/pkce.ts',
                  diff: '@@ -18,4 +18,9 @@ export function verifyCodeChallenge(verifier: string) {\n+  if (verifier.length < 43 || verifier.length > 128) {\n+    throw new AuthError("INVALID_PKCE_VERIFIER");\n+  }\n',
                },
              ],
            },
            null,
            2
          ),
        },
        {
          id: 'gh-review',
          name: 'post_review_comment',
          description: 'Submit an inline code review comment or approval decision on a pull request.',
          parameters: [
            {
              id: 'gh-r-num',
              name: 'pr_number',
              type: 'integer',
              description: 'Target pull request number.',
              required: true,
              defaultValue: '418',
            },
            {
              id: 'gh-r-event',
              name: 'event',
              type: 'string',
              description: 'GitHub review action.',
              required: true,
              defaultValue: 'COMMENT',
              enumValues: ['COMMENT', 'APPROVE', 'REQUEST_CHANGES'],
            },
            {
              id: 'gh-r-body',
              name: 'body',
              type: 'string',
              description: 'Markdown review summary.',
              required: true,
              defaultValue: 'PKCE bounds check looks solid; verified against RFC 7636 §4.1.',
            },
          ],
          mockResponse: JSON.stringify(
            {
              review_id: 982104,
              pr_number: '{{pr_number}}',
              event: '{{event}}',
              body: '{{body}}',
              submitted_at: '2026-12-03T17:30:00Z',
            },
            null,
            2
          ),
        },
      ],
      resources: [
        {
          id: 'gh-res-codeowners',
          uri: 'github://acme/core-api/CODEOWNERS',
          name: 'Repository CODEOWNERS',
          description: 'Ownership routing rules for triage assignment.',
          mimeType: 'text/plain',
          mockContent: '/src/auth/       @acme/security-eng\n/src/cache/      @acme/platform-infra\n/migrations/     @acme/data-eng',
        },
      ],
    },
  },
  {
    id: 'docker-inspector',
    label: 'Local Docker Inspector',
    tagline: 'Inspect local containers, tail stderr/stdout logs, and audit container resource usage.',
    config: {
      id: 'docker-inspector',
      name: 'local-docker-inspector',
      version: '0.9.4',
      description: 'Read-only local Docker daemon diagnostics for container logs, stats, and networks.',
      transport: 'stdio',
      command: 'npx',
      args: ['-y', 'tsx', './server.ts'],
      url: 'http://localhost:3102/mcp',
      env: [{ id: 'dk-env-1', key: 'DOCKER_HOST', value: 'unix:///var/run/docker.sock' }],
      tools: [
        {
          id: 'dk-list',
          name: 'list_containers',
          description: 'List running or stopped local Docker containers with health status and mapped ports.',
          parameters: [
            {
              id: 'dk-all',
              name: 'include_stopped',
              type: 'boolean',
              description: 'Include exited and created containers.',
              required: false,
              defaultValue: 'false',
            },
            {
              id: 'dk-filter',
              name: 'compose_project',
              type: 'string',
              description: 'Filter containers belonging to a Docker Compose project label.',
              required: false,
              defaultValue: 'payments-stack',
            },
          ],
          mockResponse: JSON.stringify(
            {
              include_stopped: '{{include_stopped}}',
              compose_project: '{{compose_project}}',
              containers: [
                {
                  id: 'c8f192ab01d4',
                  name: 'payments-api',
                  image: 'acme/payments-api:dev',
                  state: 'running',
                  health: 'healthy',
                  ports: ['0.0.0.0:8080->8080/tcp'],
                },
                {
                  id: '93a041de77b2',
                  name: 'payments-redis',
                  image: 'redis:7.4-alpine',
                  state: 'running',
                  health: 'healthy',
                  ports: ['127.0.0.1:6379->6379/tcp'],
                },
              ],
            },
            null,
            2
          ),
        },
        {
          id: 'dk-logs',
          name: 'inspect_container_logs',
          description: 'Fetch the last N lines of stdout/stderr from a container with optional timestamp prefixes.',
          parameters: [
            {
              id: 'dk-l-id',
              name: 'container',
              type: 'string',
              description: 'Container name or short ID.',
              required: true,
              defaultValue: 'payments-api',
            },
            {
              id: 'dk-l-tail',
              name: 'tail_lines',
              type: 'integer',
              description: 'Number of trailing log lines (max 500).',
              required: false,
              defaultValue: '100',
            },
            {
              id: 'dk-l-stream',
              name: 'stream',
              type: 'string',
              description: 'Stream selector.',
              required: false,
              defaultValue: 'both',
              enumValues: ['both', 'stdout', 'stderr'],
            },
          ],
          mockResponse: JSON.stringify(
            {
              container: '{{container}}',
              stream: '{{stream}}',
              lines_returned: 3,
              logs: [
                '2026-12-03T17:24:01Z INFO  http.server listening addr=:8080',
                '2026-12-03T17:24:18Z INFO  stripe.webhook verified id=evt_3Q9xK',
                '2026-12-03T17:24:22Z WARN  redis.pool latency_ms=42 threshold_ms=30',
              ],
            },
            null,
            2
          ),
        },
        {
          id: 'dk-stats',
          name: 'get_container_stats',
          description: 'Return point-in-time CPU, memory, and network I/O utilization for a container.',
          parameters: [
            {
              id: 'dk-s-id',
              name: 'container',
              type: 'string',
              description: 'Container name or ID.',
              required: true,
              defaultValue: 'payments-api',
            },
          ],
          mockResponse: JSON.stringify(
            {
              container: '{{container}}',
              cpu_percent: 4.82,
              memory_mb: 184.5,
              memory_limit_mb: 1024,
              net_rx_mb: 12.4,
              net_tx_mb: 8.9,
            },
            null,
            2
          ),
        },
      ],
      resources: [
        {
          id: 'dk-res-info',
          uri: 'docker://daemon/info',
          name: 'Docker Engine Info',
          description: 'Local daemon version, storage driver, and CPU/RAM allocation.',
          mimeType: 'application/json',
          mockContent: JSON.stringify(
            {
              server_version: '27.3.1',
              os: 'Docker Desktop (Linux 6.10)',
              cpus: 8,
              memory_gb: 16,
              containers_running: 4,
            },
            null,
            2
          ),
        },
      ],
    },
  },
  {
    id: 'filesystem-search',
    label: 'Filesystem Search',
    tagline: 'Sandboxed glob discovery, ripgrep content matching, and bounded file slice reading.',
    config: {
      id: 'filesystem-search',
      name: 'filesystem-search',
      version: '1.1.0',
      description: 'Fast sandboxed code search and bounded file inspection within allowed workspace roots.',
      transport: 'stdio',
      command: 'npx',
      args: ['-y', 'tsx', './server.ts'],
      url: 'http://localhost:3103/mcp',
      env: [{ id: 'fs-env-1', key: 'WORKSPACE_ROOT', value: '/workspace/monorepo' }],
      tools: [
        {
          id: 'fs-glob',
          name: 'glob_files',
          description: 'Find workspace files matching a glob pattern while respecting .gitignore rules.',
          parameters: [
            {
              id: 'fs-g-pat',
              name: 'pattern',
              type: 'string',
              description: 'Glob expression relative to WORKSPACE_ROOT.',
              required: true,
              defaultValue: 'src/**/*.ts',
            },
            {
              id: 'fs-g-max',
              name: 'max_results',
              type: 'integer',
              description: 'Maximum file paths to return.',
              required: false,
              defaultValue: '100',
            },
          ],
          mockResponse: JSON.stringify(
            {
              pattern: '{{pattern}}',
              matches: [
                'src/server/index.ts',
                'src/server/router.ts',
                'src/utils/tokens.ts',
                'src/utils/schema.ts',
              ],
              truncated: false,
            },
            null,
            2
          ),
        },
        {
          id: 'fs-grep',
          name: 'grep_content',
          description: 'Search text or regex matches across files with line numbers and surrounding context.',
          parameters: [
            {
              id: 'fs-gr-q',
              name: 'query',
              type: 'string',
              description: 'Search literal or regular expression.',
              required: true,
              defaultValue: 'StdioServerTransport',
            },
            {
              id: 'fs-gr-glob',
              name: 'file_glob',
              type: 'string',
              description: 'Restrict search to matching file paths.',
              required: false,
              defaultValue: '*.ts',
            },
            {
              id: 'fs-gr-regex',
              name: 'is_regex',
              type: 'boolean',
              description: 'Treat query as a regular expression.',
              required: false,
              defaultValue: 'false',
            },
          ],
          mockResponse: JSON.stringify(
            {
              query: '{{query}}',
              file_glob: '{{file_glob}}',
              total_matches: 2,
              results: [
                {
                  path: 'src/server/index.ts',
                  line: 4,
                  text: "import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';",
                },
                {
                  path: 'src/server/index.ts',
                  line: 58,
                  text: 'const transport = new StdioServerTransport();',
                },
              ],
            },
            null,
            2
          ),
        },
        {
          id: 'fs-read',
          name: 'read_file_slice',
          description: 'Read a bounded line range from a workspace file without loading huge files into context.',
          parameters: [
            {
              id: 'fs-r-path',
              name: 'path',
              type: 'string',
              description: 'Relative path inside WORKSPACE_ROOT.',
              required: true,
              defaultValue: 'src/server/index.ts',
            },
            {
              id: 'fs-r-start',
              name: 'start_line',
              type: 'integer',
              description: '1-based start line.',
              required: true,
              defaultValue: '1',
            },
            {
              id: 'fs-r-end',
              name: 'end_line',
              type: 'integer',
              description: '1-based inclusive end line.',
              required: true,
              defaultValue: '25',
            },
          ],
          mockResponse: JSON.stringify(
            {
              path: '{{path}}',
              range: '{{start_line}}-{{end_line}}',
              content:
                "1: import { Server } from '@modelcontextprotocol/sdk/server/index.js';\n2: import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';",
            },
            null,
            2
          ),
        },
      ],
      resources: [
        {
          id: 'fs-res-pkg',
          uri: 'file://workspace/package.json',
          name: 'Workspace package.json',
          description: 'Project manifest, scripts, and dependency versions.',
          mimeType: 'application/json',
          mockContent: JSON.stringify(
            {
              name: 'acme-monorepo',
              private: true,
              scripts: { dev: 'tsx watch src/server/index.ts', test: 'node --test' },
            },
            null,
            2
          ),
        },
      ],
    },
  },
];

export function cloneTemplate(templateId: string): McpServerConfig {
  const found = SERVER_TEMPLATES.find((t) => t.id === templateId) ?? SERVER_TEMPLATES[0];
  return JSON.parse(JSON.stringify(found.config)) as McpServerConfig;
}
