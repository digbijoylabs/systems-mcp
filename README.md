# `@digbijoylabs/systems-mcp`

A **zero-dependency Model Context Protocol (MCP) server** for production systems architects, payment engineers, mainframe modernization teams, and AI harness builders.

Maintained by **Digbijoy Labs** (`contact@digbijoylabs.com`) · Open Reference Hub: https://digbijoylabs.com/reference/

---

## Deterministic Engineering Tools Included

| Tool | What It Solves | Companion Reference |
| :--- | :--- | :--- |
| `decode_iso8583_bitmap` | Decodes 16-hex (primary) or 32-hex (primary+secondary) ISO 8583 bitmaps into active Data Elements | [ISO 8583 Reference](https://digbijoylabs.com/reference/iso-8583-response-codes/) |
| `lookup_iso8583_field39` | Returns hard/soft decline class, retry safety, and `0420` timeout reversal rules for DE 39 codes | [Payment Workbench](https://digbijoylabs.github.io/anatomy-of-a-payment/) |
| `unpack_cobol_comp3` | Unpacks raw hex IBM COBOL `COMP-3` packed-decimal bytes into exact base-10 strings (no float drift) | [COMP-3 Reference](https://digbijoylabs.com/reference/cobol-comp3-packed-decimal/) |
| `compare_instant_rails` | Compares UPI, Pix, FedNow, SEPA Instant, Faster Payments, PayNow, and Zengin settlement physics | [Instant Rails Matrix](https://digbijoylabs.com/reference/instant-payment-rails/) |
| `estimate_agent_loop_budget` | Computes multi-turn token growth & context savings of flat external state ledgers vs. raw transcripts | [Beyond the Prompt](https://digbijoylabs.com/books/beyond-the-prompt/) |
| `inspect_sovereign_ai_bom` | Audits the 6 global frontier AI supply-chain chokepoint layers (EUV, wafers, foundry, HBM, power, software) | [The Sovereign Illusion](https://digbijoylabs.com/books/the-sovereign-illusion/) |

---

## Quick Setup (Claude Desktop / Cursor / VS Code / Antigravity)

Clone this repository and point your MCP client configuration at `src/server.mjs` (requires Node.js >= 20, zero `npm install` needed):

```json
{
  "mcpServers": {
    "digbijoylabs-systems": {
      "command": "node",
      "args": ["/path/to/systems-mcp/src/server.mjs"]
    }
  }
}
```

## Run Tests

```bash
npm test
```

## License

MIT License — **Digbijoy Labs**.
