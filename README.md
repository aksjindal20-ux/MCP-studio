# MCP Studio

[![License: MIT](https://img.shields.io/badge/License-MIT-f97316.svg)](./LICENSE.md)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178c6.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)
[![MCP Spec](https://img.shields.io/badge/MCP-JSON--RPC%202.0-10b981.svg)](https://modelcontextprotocol.io/)
[![100% Client-Side](https://img.shields.io/badge/Privacy-100%25%20Local-27272a.svg)](#privacy)

A visual **Model Context Protocol (MCP) Server Builder, Mock Playground, Token Overhead Auditor, and Multi-Client Config Generator** — running 100% locally in your browser.

---

## Features

- **Visual Tool & Resource Designer**: Define MCP tools (`name`, `description`, JSON Schema input parameters, and dynamic `{{param}}` simulated responses) and resources via structured forms or a live raw JSON editor.
- **Prebuilt Developer Templates**: Load realistic MCP server setups in one click — **Postgres Reader**, **GitHub PR Triage**, **Local Docker Inspector**, and **Filesystem Search** — or drag-and-drop an existing MCP manifest or `claude_desktop_config.json`.
- **Interactive Tool Call Playground**: Postman-style JSON-RPC 2.0 tester with auto-generated forms from your JSON Schema, strict input validation, formatted request/response payloads, call history, and per-call token footprints.
- **Token Overhead Auditor**: Calculates upfront system-prompt tokens consumed by your tool and resource schemas against 128k / 200k context windows, flags overly verbose descriptions, and offers one-click description compaction.
- **Universal Config Exporter**: Generates ready-to-paste snippets for **Claude Code** (`claude mcp add`), **Claude Desktop** (`claude_desktop_config.json`), **Cursor** (`.cursor/mcp.json`), and **Windsurf** (`mcp_config.json`), plus a downloadable runnable TypeScript `@modelcontextprotocol/sdk` `server.ts` starter.

---

## Quick Start

```bash
git clone https://github.com/aks/mcp-studio.git
cd mcp-studio
npm install
npm run dev
```

### Run Unit Tests

```bash
npx tsx --test src/utils/mcpEngine.test.ts
```

### Build for Production

```bash
npm run build
```

---

## Privacy

All schema editing, mock JSON-RPC execution, token auditing, and config generation execute **100% client-side** in the browser with zero external backend dependencies. Changes persist automatically in `localStorage`.

---

## License

This project is licensed under the MIT License — see [LICENSE.md](./LICENSE.md) for details.

MIT © aks
