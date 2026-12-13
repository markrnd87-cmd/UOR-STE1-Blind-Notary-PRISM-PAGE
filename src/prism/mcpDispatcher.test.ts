import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dispatchPrismMcpRequest,
  getDefaultMcpContext,
} from './mcpDispatcher.ts';
import { GOLDEN_VECTORS } from '../kernel/vectorsAndDrills.ts';

test('MCP initialize + tools/list + resources/list match Prism Streamable HTTP spec', async () => {
  const ctx = await getDefaultMcpContext();

  const initRes = await dispatchPrismMcpRequest(
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-11-25' },
    },
    ctx
  );
  assert.equal((initRes.result as { protocolVersion: string }).protocolVersion, '2025-11-25');

  const toolsRes = await dispatchPrismMcpRequest(
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    ctx
  );
  const toolNames = (toolsRes.result as { tools: { name: string }[] }).tools.map((t) => t.name);
  assert.ok(toolNames.includes('admit_layer0_manifest'));
  assert.ok(toolNames.includes('verify_layer0_receipt'));
  assert.ok(toolNames.includes('get_workspace'));

  const resList = await dispatchPrismMcpRequest(
    { jsonrpc: '2.0', id: 3, method: 'resources/list' },
    ctx
  );
  const uris = (resList.result as { resources: { uri: string }[] }).resources.map((r) => r.uri);
  assert.ok(uris.includes('uor://uor/layer0-notary'));
});

test('MCP tools/call admit_layer0_manifest + verify_layer0_receipt round-trip succeeds', async () => {
  const ctx = await getDefaultMcpContext();

  const admitRes = await dispatchPrismMcpRequest(
    {
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'admit_layer0_manifest',
        arguments: {
          manifest: GOLDEN_VECTORS[0].manifest,
          profile: 'Ste1StrictV1',
        },
      },
    },
    ctx
  );

  const structured = (admitRes.result as { structuredContent: { admitted: boolean; bundle: unknown } })
    .structuredContent;
  assert.equal(structured.admitted, true);

  const verifyRes = await dispatchPrismMcpRequest(
    {
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/call',
      params: {
        name: 'verify_layer0_receipt',
        arguments: {
          bundle: structured.bundle,
          rawManifest: GOLDEN_VECTORS[0].manifest,
        },
      },
    },
    ctx
  );
  const verified = (verifyRes.result as { structuredContent: { verified: boolean } })
    .structuredContent;
  assert.equal(verified.verified, true);
});

test('MCP validate_ste1_clause + get_ste1_lexicon_and_rules + uor://uor/ste1/skill work deterministically', async () => {
  const ctx = await getDefaultMcpContext();

  const validatePass = await dispatchPrismMcpRequest(
    {
      jsonrpc: '2.0',
      id: 20,
      method: 'tools/call',
      params: {
        name: 'validate_ste1_clause',
        arguments: {
          text: 'This tool verifies the pinned digest against local storage.',
          profile: 'Ste1StrictV1',
        },
      },
    },
    ctx
  );
  assert.equal(
    (validatePass.result as { structuredContent: { admitted: boolean } }).structuredContent.admitted,
    true
  );

  const validateFail = await dispatchPrismMcpRequest(
    {
      jsonrpc: '2.0',
      id: 21,
      method: 'tools/call',
      params: {
        name: 'validate_ste1_clause',
        arguments: {
          text: 'This tool should verify the digest.',
          profile: 'Ste1StrictV1',
        },
      },
    },
    ctx
  );
  const failSc = (validateFail.result as {
    structuredContent: { admitted: boolean; stage0b: { refusal: { rank: number } } };
  }).structuredContent;
  assert.equal(failSc.admitted, false);
  assert.equal(failSc.stage0b.refusal.rank, 12);

  const skillRes = await dispatchPrismMcpRequest(
    {
      jsonrpc: '2.0',
      id: 22,
      method: 'resources/read',
      params: { uri: 'uor://uor/ste1/skill' },
    },
    ctx
  );
  const skillText = (skillRes.result as { contents: { text: string }[] }).contents[0].text;
  assert.match(skillText, /name: uor-ste1/);
  assert.match(skillText, /validate_ste1_clause/);
});
