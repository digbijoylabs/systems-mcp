import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeIso8583Bitmap,
  lookupIso8583Field39,
  unpackCobolComp3,
  compareInstantRails,
  estimateAgentLoopBudget,
  inspectSovereignAiBom,
} from '../src/tools.mjs';
import { handleRequest } from '../src/server.mjs';

describe('Digbijoy Labs Systems MCP tools', () => {
  test('decodes ISO 8583 primary bitmap accurately', () => {
    const res = decodeIso8583Bitmap({ hex: '723800010AE08000' });
    assert.equal(res.bitLength, 64);
    assert.equal(res.secondaryBitmapPresent, false);
    assert.ok(res.activeFields.some((f) => f.de === 2));
    assert.ok(res.activeFields.some((f) => f.de === 11));
  });

  test('looks up ISO 8583 Field 39 response codes', () => {
    const r91 = lookupIso8583Field39({ code: '91' });
    assert.equal(r91.known, true);
    assert.equal(r91.category, 'transient_ambiguous');
    assert.match(r91.rule, /0420/);
  });

  test('unpacks positive, negative, and unsigned COBOL COMP-3 bytes', () => {
    assert.equal(unpackCobolComp3({ hex: '0012345C', decimalPlaces: 2 }).exactDecimalString, '123.45');
    assert.equal(unpackCobolComp3({ hex: '0012345D', decimalPlaces: 2 }).exactDecimalString, '-123.45');
    assert.equal(unpackCobolComp3({ hex: '0000500F', decimalPlaces: 0 }).exactDecimalString, '500');
  });

  test('rejects invalid COMP-3 sign nibbles', () => {
    assert.throws(() => unpackCobolComp3({ hex: '0012345A' }), /Invalid COMP-3 sign nibble/);
  });

  test('compares global instant payment rails', () => {
    const all = compareInstantRails();
    assert.ok(all.count >= 7);
    const filtered = compareInstantRails({ rails: ['UPI', 'Pix'] });
    assert.equal(filtered.count, 2);
  });

  test('estimates agent loop context budget and flat state ledger savings', () => {
    const res = estimateAgentLoopBudget({ turns: 20, avgPromptTokens: 3000, avgToolOutputTokens: 2000 });
    assert.ok(res.naiveTranscript.cumulativeInputTokens > res.flatStateLedger.cumulativeInputTokens);
    assert.ok(res.flatStateLedger.estimatedInputTokenSavingsPct > 0);
  });

  test('inspects sovereign AI BOM layers', () => {
    const res = inspectSovereignAiBom();
    assert.equal(res.layerCount, 6);
    const l1 = inspectSovereignAiBom({ focusLayer: 1 });
    assert.equal(l1.layerCount, 1);
  });

  test('handles MCP JSON-RPC initialize, tools/list, and tools/call', () => {
    const init = handleRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    assert.equal(init.result.serverInfo.name, '@digbijoylabs/systems-mcp');

    const list = handleRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    assert.equal(list.result.tools.length, 6);

    const call = handleRequest({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'unpack_cobol_comp3', arguments: { hex: '0012345C', decimalPlaces: 2 } },
    });
    const parsed = JSON.parse(call.result.content[0].text);
    assert.equal(parsed.exactDecimalString, '123.45');
  });
});
