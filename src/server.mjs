#!/usr/bin/env node
import readline from 'node:readline';
import {
  decodeIso8583Bitmap,
  lookupIso8583Field39,
  unpackCobolComp3,
  compareInstantRails,
  estimateAgentLoopBudget,
  inspectSovereignAiBom,
} from './tools.mjs';

const SERVER_INFO = {
  name: '@digbijoylabs/systems-mcp',
  version: '1.0.0',
};

const TOOL_DEFINITIONS = [
  {
    name: 'decode_iso8583_bitmap',
    description: 'Decode a 16-hex (primary) or 32-hex (primary+secondary) ISO 8583 bitmap into active Data Elements and protocol meanings.',
    inputSchema: {
      type: 'object',
      properties: { hex: { type: 'string', description: '16 or 32 hex character ISO 8583 bitmap (e.g. 723800010AE08000)' } },
      required: ['hex'],
    },
  },
  {
    name: 'lookup_iso8583_field39',
    description: 'Look up an ISO 8583 Field 39 response code with hard/soft classification, retryability, and 0420 reversal rules.',
    inputSchema: {
      type: 'object',
      properties: { code: { type: 'string', description: '2-character ISO 8583 DE 39 response code (e.g. 00, 05, 51, 65, 91)' } },
      required: ['code'],
    },
  },
  {
    name: 'unpack_cobol_comp3',
    description: 'Unpack raw hexadecimal IBM COBOL COMP-3 packed-decimal bytes into an exact base-10 decimal string with sign nibble inspection.',
    inputSchema: {
      type: 'object',
      properties: {
        hex: { type: 'string', description: 'Even-length hex bytes (e.g. 0012345C or 0012345D)' },
        decimalPlaces: { type: 'integer', description: 'Implied decimal places from COBOL PIC V clause (default 0)' },
      },
      required: ['hex'],
    },
  },
  {
    name: 'compare_instant_rails',
    description: 'Compare global real-time payment rails (UPI, Pix, FedNow, SEPA Instant, Faster Payments, PayNow, Zengin) on messaging, finality, and settlement.',
    inputSchema: {
      type: 'object',
      properties: {
        rails: { type: 'array', items: { type: 'string' }, description: 'Optional filter list of rail names or jurisdictions' },
      },
    },
  },
  {
    name: 'estimate_agent_loop_budget',
    description: 'Estimate token growth and context-window overflow risk for multi-turn tool-calling AI agents vs. flat external state ledgers.',
    inputSchema: {
      type: 'object',
      properties: {
        turns: { type: 'integer' },
        avgPromptTokens: { type: 'integer' },
        avgToolOutputTokens: { type: 'integer' },
        maxContextTokens: { type: 'integer' },
      },
    },
  },
  {
    name: 'inspect_sovereign_ai_bom',
    description: 'Inspect the 6 structural chokepoint layers of global frontier AI supply chains (EUV, wafers, foundry/CoWoS, HBM, power, software).',
    inputSchema: {
      type: 'object',
      properties: { focusLayer: { type: 'integer', minimum: 1, maximum: 6 } },
    },
  },
];

const HANDLERS = {
  decode_iso8583_bitmap: decodeIso8583Bitmap,
  lookup_iso8583_field39: lookupIso8583Field39,
  unpack_cobol_comp3: unpackCobolComp3,
  compare_instant_rails: compareInstantRails,
  estimate_agent_loop_budget: estimateAgentLoopBudget,
  inspect_sovereign_ai_bom: inspectSovereignAiBom,
};

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

export function handleRequest(req) {
  if (!req || typeof req !== 'object') return null;
  const { id, method, params } = req;
  if (method === 'notifications/initialized') return null;

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    };
  }

  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOL_DEFINITIONS } };
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const handler = HANDLERS[toolName];
    if (!handler) {
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${toolName}` } };
    }
    try {
      const output = handler(params?.arguments || {});
      return {
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(output, null, 2) }] },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: { isError: true, content: [{ type: 'text', text: String(err.message || err) }] },
      };
    }
  }

  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('server.mjs')) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed);
      const res = handleRequest(req);
      if (res) send(res);
    } catch {
      send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    }
  });
}
