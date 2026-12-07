const ISO8583_FIELDS = {
  1: 'Secondary Bitmap Present (bits 65-128)',
  2: 'Primary Account Number (PAN / Network Token)',
  3: 'Processing Code',
  4: 'Amount, Transaction (minor units)',
  7: 'Transmission Date & Time (MMDDhhmmss UTC)',
  11: 'Systems Trace Audit Number (STAN)',
  12: 'Time, Local Transaction (hhmmss)',
  13: 'Date, Local Transaction (MMDD)',
  14: 'Date, Expiration (YYMM)',
  18: 'Merchant Category Code (MCC)',
  22: 'Point of Service Entry Mode',
  25: 'Point of Service Condition Code',
  32: 'Acquiring Institution Identification Code',
  35: 'Track 2 Data',
  37: 'Retrieval Reference Number (RRN)',
  38: 'Authorization Identification Response',
  39: 'Response Code',
  41: 'Card Acceptor Terminal Identification (TID)',
  42: 'Card Acceptor Identification Code (MID)',
  43: 'Card Acceptor Name/Location',
  48: 'Additional Data - Private',
  49: 'Currency Code, Transaction (ISO 4217 numeric)',
  52: 'Personal Identification Number (PIN) Data',
  54: 'Additional Amounts',
  55: 'ICC / EMV System Related Data (TLV)',
  60: 'Reserved Private',
  62: 'Custom Payment Service Fields',
  63: 'Network / Private Use Data',
  64: 'Message Authentication Code (MAC)',
};

const FIELD39_CODES = {
  '00': { meaning: 'Approved or completed', category: 'success', retryable: false, rule: 'Record DE 38 approval code, STAN (DE 11), and RRN (DE 37); never retry.' },
  '01': { meaning: 'Refer to card issuer', category: 'soft', retryable: false, rule: 'Do not auto-retry; cardholder must contact issuing bank.' },
  '05': { meaning: 'Do not honor', category: 'soft', retryable: true, rule: 'Generic issuer decline. Never tight-loop; request alternate tender or bounded delayed retry.' },
  '12': { meaning: 'Invalid transaction', category: 'hard', retryable: false, rule: 'Fix request payload or merchant setup before re-testing.' },
  '14': { meaning: 'Invalid card number', category: 'hard', retryable: false, rule: 'PAN failed Luhn or BIN routing; never auto-retry.' },
  '41': { meaning: 'Lost card, pick up', category: 'hard_stop', retryable: false, rule: 'Permanent stop; remove stored credential immediately.' },
  '43': { meaning: 'Stolen card, pick up', category: 'hard_stop', retryable: false, rule: 'Permanent stop; remove stored credential immediately.' },
  '51': { meaning: 'Insufficient funds', category: 'soft', retryable: true, rule: 'Eligible for bounded dunning retry aligned to funding cycles within scheme caps.' },
  '54': { meaning: 'Expired card', category: 'hard_updatable', retryable: false, rule: 'Do not retry raw PAN; fetch updated expiry via Network Token or Account Updater first.' },
  '57': { meaning: 'Transaction not permitted to cardholder', category: 'hard', retryable: false, rule: 'Blocked by issuer card/MCC policy; never auto-retry.' },
  '61': { meaning: 'Exceeds withdrawal amount limit', category: 'soft', retryable: true, rule: 'Split amount or retry after daily issuer limit resets.' },
  '65': { meaning: 'Activity limit exceeded / SCA required', category: 'soft_stepup', retryable: true, rule: 'Re-initiate with 3DS2 Strong Customer Authentication cryptogram rather than blind retry.' },
  '91': { meaning: 'Issuer or switch inoperative', category: 'transient_ambiguous', retryable: true, rule: 'Treat as UNKNOWN state. Dispatch ISO 8583 0420 reversal advice before any safe re-attempt.' },
  '96': { meaning: 'System malfunction', category: 'transient', retryable: true, rule: 'Switch fault. Verify state, send 0420 reversal if uncertain, and apply exponential backoff.' },
};

const INSTANT_RAILS = [
  { rail: 'UPI', jurisdiction: 'India', operator: 'NPCI', messageFormat: 'XML / ISO 20022 APIs', finalitySeconds: 5, settlementModel: 'Multilateral net settlement cycles on RBI RTGS', irrevocability: 'Irrevocable credit push' },
  { rail: 'Pix', jurisdiction: 'Brazil', operator: 'Banco Central do Brasil', messageFormat: 'ISO 20022 (pacs.008 / pacs.002)', finalitySeconds: 10, settlementModel: '24/7 real-time gross settlement via SPI', irrevocability: 'Irrevocable credit push' },
  { rail: 'FedNow', jurisdiction: 'United States', operator: 'Federal Reserve', messageFormat: 'ISO 20022 (pacs.008 / camt.053)', finalitySeconds: 10, settlementModel: '24/7 RTGS in Federal Reserve master accounts', irrevocability: 'Irrevocable credit push' },
  { rail: 'SEPA Instant', jurisdiction: 'Eurozone', operator: 'EPC / TIPS / RT1', messageFormat: 'ISO 20022', finalitySeconds: 10, settlementModel: '24/7 central-bank RTGS (TIPS) or prefunded RT1', irrevocability: 'Irrevocable credit push' },
  { rail: 'Faster Payments', jurisdiction: 'United Kingdom', operator: 'Pay.UK', messageFormat: 'ISO 8583 transitioning to ISO 20022', finalitySeconds: 15, settlementModel: 'Deferred net settlement backed by BoE reserves', irrevocability: 'Irrevocable credit push' },
  { rail: 'PayNow / FAST', jurisdiction: 'Singapore', operator: 'ABS / MAS', messageFormat: 'ISO 20022', finalitySeconds: 10, settlementModel: 'Deferred net cycles backed by MEPS+ reserves', irrevocability: 'Irrevocable credit push' },
  { rail: 'Zengin', jurisdiction: 'Japan', operator: 'Zengin-Net', messageFormat: 'Proprietary with ISO 20022 gateway', finalitySeconds: 15, settlementModel: 'Core Time / More Time backed by BoJ RTGS', irrevocability: 'Irrevocable domestic credit transfer' },
];

const SOVEREIGN_LAYERS = [
  { layer: 1, name: 'EUV Lithography Optics & Light Sources', concentration: 'Extreme single-vendor bottleneck (ASML + Zeiss + Cymer)', mitigation: 'Multi-year equipment lead-time planning and mature-node fallback paths' },
  { layer: 2, name: 'Ultra-Pure Wafers & Specialty Photoresists', concentration: 'Concentrated across Japan, South Korea, and Taiwan suppliers', mitigation: 'Strategic chemical stockpiling and dual-qualification of wafer grades' },
  { layer: 3, name: 'Leading-Edge Foundry & CoWoS Packaging', concentration: 'Advanced sub-5nm fabrication and 2.5D interposer packaging concentrated in East Asia', mitigation: 'Chiplet portability and multi-foundry tape-out qualification' },
  { layer: 4, name: 'High-Bandwidth Memory (HBM3E / HBM4)', concentration: 'Three primary memory fabricators globally (SK hynix, Samsung, Micron)', mitigation: 'KV-cache quantization (FP8/INT4) and memory-bandwidth-aware serving' },
  { layer: 5, name: 'Baseload Power & Liquid Cooling', concentration: 'Regional grid interconnection queues (3-7 year transformer/substation lead times)', mitigation: 'Co-located generation, workload shifting, and power-capped inference tiers' },
  { layer: 6, name: 'Accelerator Software & Model Weights', concentration: 'Historically CUDA-dominated; rapidly diversifying to ROCm, MLX, CANN, and open weights', mitigation: 'Standardized OpenAI/MCP/IR abstractions and multipolar open-weight evaluation (DeepSeek, Qwen, GLM, Mistral)' },
];

export function decodeIso8583Bitmap({ hex }) {
  const cleaned = String(hex || '').replace(/\s+/g, '').toUpperCase();
  if (!/^[0-9A-F]{16}([0-9A-F]{16})?$/.test(cleaned)) {
    throw new Error('hex must be 16 (primary) or 32 (primary+secondary) valid hexadecimal characters.');
  }
  const bits = [...cleaned].map((ch) => parseInt(ch, 16).toString(2).padStart(4, '0')).join('');
  const activeFields = [];
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === '1') {
      const de = i + 1;
      activeFields.push({ de, name: ISO8583_FIELDS[de] || `ISO 8583 Data Element ${de}` });
    }
  }
  return {
    hex: cleaned,
    bitLength: bits.length,
    secondaryBitmapPresent: bits[0] === '1',
    activeCount: activeFields.length,
    activeFields,
    reference: 'https://digbijoylabs.com/reference/iso-8583-response-codes/',
  };
}

export function lookupIso8583Field39({ code }) {
  const key = String(code || '').trim().toUpperCase().padStart(2, '0');
  const entry = FIELD39_CODES[key];
  if (!entry) {
    return {
      code: key,
      known: false,
      rule: 'Consult issuer/scheme specification. Treat unknown transient codes as ambiguous before retrying.',
      reference: 'https://digbijoylabs.com/reference/iso-8583-response-codes/',
    };
  }
  return { code: key, known: true, ...entry, reference: 'https://digbijoylabs.com/reference/iso-8583-response-codes/' };
}

export function unpackCobolComp3({ hex, decimalPlaces = 0 }) {
  const cleaned = String(hex || '').replace(/[^0-9A-Fa-f]/g, '').toUpperCase();
  if (!cleaned || cleaned.length % 2 !== 0) {
    throw new Error('hex must contain an even number of hexadecimal characters representing complete COMP-3 bytes.');
  }
  const scale = Number.isInteger(decimalPlaces) && decimalPlaces >= 0 ? decimalPlaces : 0;
  const digitNibbles = cleaned.slice(0, -1);
  const signNibble = cleaned.slice(-1);
  if (!/^[0-9]+$/.test(digitNibbles)) {
    throw new Error('Invalid BCD digit nibble detected (S0C7 data exception on z/OS).');
  }
  const signMap = { C: '+', D: '-', F: '+' };
  const signType = { C: 'signed_positive', D: 'signed_negative', F: 'unsigned_positive' };
  if (!signMap[signNibble]) {
    throw new Error(`Invalid COMP-3 sign nibble 0x${signNibble}; expected 0xC (+), 0xD (-), or 0xF (unsigned).`);
  }
  const trimmed = digitNibbles.replace(/^0+(?=\d)/, '');
  let formatted;
  if (scale === 0) {
    formatted = `${signMap[signNibble] === '-' ? '-' : ''}${trimmed}`;
  } else {
    const padded = trimmed.padStart(scale + 1, '0');
    const whole = padded.slice(0, -scale);
    const frac = padded.slice(-scale);
    formatted = `${signMap[signNibble] === '-' ? '-' : ''}${whole}.${frac}`;
  }
  return {
    hex: cleaned,
    byteLength: cleaned.length / 2,
    signNibble: `0x${signNibble}`,
    signKind: signType[signNibble],
    decimalPlaces: scale,
    exactDecimalString: formatted,
    warning: 'Store exactDecimalString or minor-unit BigInt; never convert currency into IEEE-754 float.',
    reference: 'https://digbijoylabs.com/reference/cobol-comp3-packed-decimal/',
  };
}

export function compareInstantRails({ rails } = {}) {
  const filter = Array.isArray(rails) && rails.length > 0
    ? rails.map((r) => String(r).toLowerCase())
    : null;
  const matched = filter
    ? INSTANT_RAILS.filter((r) => filter.some((f) => r.rail.toLowerCase().includes(f) || r.jurisdiction.toLowerCase().includes(f)))
    : INSTANT_RAILS;
  return {
    count: matched.length,
    rails: matched,
    invariant: 'Instant push rails settle irrevocably; always reuse EndToEndId/MsgId or query pacs.028 status before retrying after a timeout.',
    reference: 'https://digbijoylabs.com/reference/instant-payment-rails/',
  };
}

export function estimateAgentLoopBudget({ turns = 12, avgPromptTokens = 2500, avgToolOutputTokens = 1200, maxContextTokens = 128000, useFlatStateLedger = true } = {}) {
  const n = Math.max(1, Math.min(200, Number(turns) || 12));
  const prompt = Math.max(100, Number(avgPromptTokens) || 2500);
  const toolOut = Math.max(50, Number(avgToolOutputTokens) || 1200);
  const cap = Math.max(4096, Number(maxContextTokens) || 128000);

  let cumulativeNaiveTokens = 0;
  let peakNaiveContext = 0;
  for (let t = 1; t <= n; t++) {
    const ctx = prompt + (t - 1) * toolOut;
    cumulativeNaiveTokens += ctx;
    if (ctx > peakNaiveContext) peakNaiveContext = ctx;
  }

  const ledgerOverhead = 1400;
  const rollingTail = toolOut * 3;
  const boundedTurnCtx = Math.min(cap, prompt + ledgerOverhead + rollingTail);
  const cumulativeBoundedTokens = boundedTurnCtx * n;
  const tokenReductionPct = Number((((cumulativeNaiveTokens - cumulativeBoundedTokens) / Math.max(1, cumulativeNaiveTokens)) * 100).toFixed(1));

  return {
    turns: n,
    naiveTranscript: {
      peakContextTokens: peakNaiveContext,
      cumulativeInputTokens: cumulativeNaiveTokens,
      exceedsWindow: peakNaiveContext > cap,
    },
    flatStateLedger: {
      enabled: Boolean(useFlatStateLedger),
      boundedPerTurnContext: boundedTurnCtx,
      cumulativeInputTokens: cumulativeBoundedTokens,
      estimatedInputTokenSavingsPct: Math.max(0, tokenReductionPct),
    },
    recommendation: peakNaiveContext > cap * 0.7 || n > 8
      ? 'Replace unbounded append-only transcript with a flat external state ledger plus bounded statechart transitions (PLAN -> VALIDATE -> EXECUTE -> VERIFY -> RECOVER -> HALT).'
      : 'Within safe window ceiling; still attach deterministic idempotency keys to every write tool.',
    reference: 'https://digbijoylabs.com/books/beyond-the-prompt/',
  };
}

export function inspectSovereignAiBom({ focusLayer } = {}) {
  const num = Number(focusLayer);
  const layers = Number.isInteger(num) && num >= 1 && num <= 6
    ? SOVEREIGN_LAYERS.filter((l) => l.layer === num)
    : SOVEREIGN_LAYERS;
  return {
    layerCount: layers.length,
    layers,
    structuralConclusion: 'National borders around data centers do not confer full-stack sovereignty; resilience requires multipolar software portability and transparent dependency auditing across all six layers.',
    reference: 'https://digbijoylabs.com/books/the-sovereign-illusion/',
  };
                                  }
