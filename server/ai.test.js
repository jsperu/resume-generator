const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const settingsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'resume-ai-'));
process.env.AI_SETTINGS_PATH = path.join(settingsDir, 'ai.json');
for (const key of ['AI_PROVIDER', 'AI_API_KEY', 'AI_MODEL', 'AI_BASE_URL', 'AI_MODE', 'AI_RATE_LIMIT_PER_MINUTE', 'AI_RATE_LIMIT_PER_DAY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'GROQ_API_KEY', 'OPENROUTER_API_KEY', 'GEMINI_API_KEY', 'MISTRAL_API_KEY', 'OPENCODE_API_KEY']) {
  delete process.env[key];
}
process.env.AI_MODE = 'local';

const { buildMessages } = require('./ai/prompt');
const { improveSection } = require('./ai/improve');
const { forbidsPersonalData } = require('./ai/config');
const { redactForModel } = require('./ai/redact');
const { resetRateLimits } = require('./ai/rate-limit');
const { createServer } = require('./index');

function withEnv(overrides, fn) {
  const previous = {};
  for (const key of Object.keys(overrides)) {
    previous[key] = process.env[key];
    if (overrides[key] === undefined) delete process.env[key];
    else process.env[key] = overrides[key];
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(overrides)) {
        if (previous[key] === undefined) delete process.env[key];
        else process.env[key] = previous[key];
      }
    });
}

const job = {
  position: 'Example Role',
  name: 'Fictional GmbH',
  location: 'Example City',
  startDate: '2022-03',
  endDate: '',
  summary: 'A made-up assignment.',
  highlights: ['First fictional bullet'],
};

function completion(payload) {
  return {
    ok: true,
    json: async () => ({
      choices: [{ message: { content: JSON.stringify(payload) } }],
    }),
    text: async () => '',
  };
}

test('la consigne optionnelle reste un paramètre du prompt', () => {
  const plain = buildMessages({ lang: 'fr', section: 'tagline', data: { tagline: 'Texte' } });
  assert.equal(plain.length, 2);
  assert.match(plain[0].content, /ne fais que deux choses/i);
  assert.match(plain[0].content, /positionnement/i);
  assert.equal(plain.some((message) => /Consigne supplémentaire/.test(message.content)), false);

  const withInstruction = buildMessages({
    lang: 'en',
    section: 'tagline',
    data: { tagline: 'Text' },
    instruction: '  shorter headline  ',
  });
  assert.match(withInstruction.at(-1).content, /Additional instruction/);
  assert.match(withInstruction.at(-1).content, /shorter headline/);
  assert.match(withInstruction[0].content, /career positioning/i);
});

test('une consigne fournie à improveSection est transmise au modèle', async () => {
  let sent = null;
  const result = await improveSection({
    section: 'tagline',
    lang: 'fr',
    data: { tagline: 'Accroche exemple' },
    instruction: 'Raccourcis au maximum',
    env: { AI_MODE: 'local', AI_PROVIDER: 'ollama' },
    fetchImpl: async (_url, init) => {
      sent = JSON.parse(init.body).messages;
      return completion({
        analysis: { strengths: [], issues: [], atsGaps: [], missingMetrics: [] },
        proposal: { tagline: 'Accroche exemple' },
      });
    },
  });
  assert.equal(result.ok, true);
  assert.ok(Array.isArray(sent));
  const note = sent.find((message) => /Consigne supplémentaire/.test(message.content));
  assert.ok(note, 'le message de consigne est présent dans la requête');
  assert.match(note.content, /Raccourcis au maximum/);
});

test('une relecture valide est acceptée, un chiffre ou un employeur nouveau est refusé', async () => {
  let calls = 0;
  const good = await improveSection({
    section: 'workItem',
    lang: 'en',
    data: job,
    env: { AI_MODE: 'local', AI_PROVIDER: 'ollama' },
    fetchImpl: async (_url, init) => {
      calls += 1;
      const messages = JSON.parse(init.body).messages;
      assert.equal(messages.some((message) => /Additional instruction/.test(message.content)), false);
      return completion({
        analysis: {
          strengths: ['The employer is named'],
          issues: ['The bullet does not start with a verb'],
          atsGaps: ['Role title could be more specific'],
          missingMetrics: ['No measurable outcome is stated'],
        },
        proposal: {
          ...job,
          position: 'Example Engineer',
          highlights: ['Delivered the first fictional bullet'],
        },
      });
    },
  });
  assert.equal(good.ok, true);
  assert.equal(good.proposal.name, 'Fictional GmbH');
  assert.equal(good.proposal.startDate, '2022-03');
  assert.equal(good.proposal.highlights[0], 'Delivered the first fictional bullet');
  assert.deepEqual(good.analysis.missingMetrics, ['No measurable outcome is stated']);
  assert.equal(calls, 1);

  const invented = await improveSection({
    section: 'workItem',
    lang: 'fr',
    data: job,
    env: { AI_MODE: 'local', AI_PROVIDER: 'ollama' },
    fetchImpl: async () => completion({
      analysis: { strengths: [], issues: [], atsGaps: [], missingMetrics: [] },
      proposal: {
        ...job,
        highlights: ['Raised revenue by 40 percent'],
      },
    }),
  });
  assert.equal(invented.ok, false);
  assert.match(invented.error, /chiffre/);

  const moved = await improveSection({
    section: 'work',
    lang: 'fr',
    data: [job, { ...job, name: 'Sample Ltd', position: 'Earlier Role', startDate: '2018-01' }],
    env: { AI_MODE: 'local', AI_PROVIDER: 'ollama' },
    fetchImpl: async () => completion({
      analysis: { strengths: [], issues: [], atsGaps: [], missingMetrics: [] },
      proposal: [
        { ...job, name: 'Sample Ltd', position: 'Earlier Role', startDate: '2018-01' },
        job,
      ],
    }),
  });
  assert.equal(moved.ok, false);
  assert.match(moved.error, /employeur/);
});

test('un profil sans la liste d’origine garde les profils du CV', async () => {
  const source = {
    name: 'Alex Fictif',
    label: 'Designer',
    email: 'alex@example.com',
    phone: '',
    url: '',
    summary: 'Texte court.',
    location: { postalCode: '', city: 'Lyon', region: '', countryCode: 'FR' },
    profiles: [],
  };
  const result = await improveSection({
    section: 'profile',
    lang: 'fr',
    data: source,
    env: { AI_MODE: 'local', AI_PROVIDER: 'ollama' },
    fetchImpl: async () => completion({
      analysis: { strengths: ['Court'], issues: [], atsGaps: [], missingMetrics: [] },
      proposal: { ...source, profiles: [{ network: 'LinkedIn', url: 'https://example.com' }], summary: 'Texte court et clair.' },
    }),
  });
  assert.equal(result.ok, true);
  assert.equal(result.proposal.summary, 'Texte court et clair.');
  assert.deepEqual(result.proposal.profiles, []);
  assert.equal(result.proposal.email, 'alex@example.com');
});

test('les apartés du modèle ne restent pas dans les remarques', async () => {
  const result = await improveSection({
    section: 'tagline',
    lang: 'fr',
    data: { tagline: 'Profil fictif' },
    env: { AI_MODE: 'local', AI_PROVIDER: 'ollama' },
    fetchImpl: async () => completion({
      analysis: {
        strengths: ['Formulation déjà claire.'],
        issues: ['Je vais garder la structure mais clarifier légèrement si possible sans inventer. En fait, l\'instruction interdit d\'inventer.'],
        atsGaps: ['Le résumé manque de mots-clés techniques spécifiques (ex: React, Vue, TypeScript), mais ils ne sont pas dans les données fournies. Je ne peux pas les ajouter.'],
        missingMetrics: ['La puce ne donne pas de volume.'],
      },
      proposal: { tagline: 'Profil fictif, plus net.' },
    }),
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.analysis.strengths, ['Formulation déjà claire.']);
  assert.deepEqual(result.analysis.issues, []);
  assert.deepEqual(result.analysis.atsGaps, []);
  assert.deepEqual(result.analysis.missingMetrics, ['La puce ne donne pas de volume.']);
});

test('un JSON illisible est retenté une fois', async () => {
  let calls = 0;
  const result = await improveSection({
    section: 'tagline',
    lang: 'fr',
    data: { tagline: 'Profil fictif' },
    env: { AI_MODE: 'local', AI_PROVIDER: 'ollama' },
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) {
        return completion({ nope: true });
      }
      return completion({
        analysis: { strengths: ['Court'], issues: [], atsGaps: [], missingMetrics: [] },
        proposal: { tagline: 'Profil fictif, à titre d’exemple' },
      });
    },
  });
  assert.equal(calls, 2);
  assert.equal(result.ok, true);
  assert.equal(result.proposal.tagline, 'Profil fictif, à titre d’exemple');
});

test('Claude n’envoie ni temperature ni response_format', async () => {
  let body;
  const result = await improveSection({
    section: 'tagline',
    lang: 'fr',
    data: { tagline: 'Profil fictif' },
    env: { AI_MODE: 'local', AI_PROVIDER: 'claude', AI_API_KEY: 'sk-ant-test' },
    fetchImpl: async (_url, init) => {
      body = JSON.parse(init.body);
      return completion({
        analysis: { strengths: ['Court'], issues: [], atsGaps: [], missingMetrics: [] },
        proposal: { tagline: 'Profil fictif clarifié' },
      });
    },
  });
  assert.equal(result.ok, true);
  assert.equal(body.model, 'claude-sonnet-4-5');
  assert.equal(Object.hasOwn(body, 'temperature'), false);
  assert.equal(Object.hasOwn(body, 'response_format'), false);
});

test('sans clé, le fournisseur qui en exige une n’appelle pas le modèle', async () => {
  const result = await improveSection({
    section: 'tagline',
    lang: 'en',
    data: { tagline: 'Hi' },
    env: { AI_MODE: 'local', AI_PROVIDER: 'groq' },
    fetchImpl: async () => {
      throw new Error('ne doit pas être appelé');
    },
  });
  assert.equal(result.ok, false);
  assert.equal(result.code, 'missing-key');
});

test('POST /api/improve renvoie l’analyse', async () => {
  const previous = global.fetch;
  global.fetch = async (url, init) => {
    const href = String(url);
    if (href.includes('/chat/completions')) {
      return completion({
        analysis: { strengths: ['Clair'], issues: [], atsGaps: [], missingMetrics: ['Aucun volume'] },
        proposal: { tagline: 'Profil fictif clarifié' },
      });
    }
    if (href.includes('/models')) {
      return { ok: false, status: 503, text: async () => '', json: async () => ({}) };
    }
    return previous(url, init);
  };
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/improve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ section: 'tagline', lang: 'fr', data: { tagline: 'Profil fictif' } }),
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.proposal.tagline, 'Profil fictif clarifié');
    assert.deepEqual(body.analysis.missingMetrics, ['Aucun volume']);

    const status = await fetch(`http://127.0.0.1:${port}/api/ai`);
    const info = await status.json();
    assert.equal(info.provider, 'ollama');
    assert.equal(info.ready, false);
    assert.equal(info.code, 'ollama-offline');
    assert.equal(info.keyConfigured, false);
    assert.equal('apiKey' in info, false);
  } finally {
    global.fetch = previous;
    await new Promise((resolve) => server.close(resolve));
  }
});

test('un modèle OpenCode gratuit masque les identifiants puis les rétablit', async () => {
  assert.equal(forbidsPersonalData('opencode', 'nemotron-3-ultra-free'), true);
  assert.equal(forbidsPersonalData('opencode', 'big-pickle'), true);
  assert.equal(forbidsPersonalData('opencode', 'glm-5.3-flash'), false);
  assert.equal(forbidsPersonalData('groq', 'llama-free'), false);

  const masked = redactForModel(
    {
      ...job,
      highlights: ['Jean Martin a livré le projet chez Fictional GmbH, jean@example.com'],
    },
    { name: 'Jean Martin', email: 'jean@example.com', employers: ['Fictional GmbH'] },
  );
  const sent = JSON.stringify(masked.data);
  assert.equal(sent.includes('Jean Martin'), false);
  assert.equal(sent.includes('jean@example.com'), false);
  assert.equal(sent.includes('Fictional GmbH'), false);
  assert.match(sent, /⟦NOM_A⟧/);
  assert.match(sent, /⟦EMPLOYER_A⟧/);
  assert.match(sent, /⟦EMAIL_A⟧/);

  let seen = '';
  const result = await improveSection({
    section: 'workItem',
    lang: 'fr',
    data: { ...job, highlights: ['Jean Martin a livré le projet chez Fictional GmbH'] },
    identity: { name: 'Jean Martin', employers: ['Fictional GmbH'] },
    env: { AI_MODE: 'local', AI_PROVIDER: 'opencode', AI_API_KEY: 'oc-test', AI_MODEL: 'big-pickle' },
    fetchImpl: async (_url, init) => {
      const messages = JSON.parse(init.body).messages;
      seen = messages[1].content;
      assert.match(messages[0].content, /⟦NOM_A⟧/);
      const proposal = {
        ...job,
        highlights: ['⟦NOM_A⟧ a livré le projet chez ⟦EMPLOYER_A⟧'],
      };
      proposal.name = '⟦EMPLOYER_A⟧';
      return completion({
        analysis: { strengths: ['Le jeton est conservé'], issues: [], atsGaps: [], missingMetrics: [] },
        proposal,
      });
    },
  });
  assert.equal(seen.includes('Jean Martin'), false);
  assert.equal(seen.includes('Fictional GmbH'), false);
  assert.equal(result.ok, true);
  assert.equal(result.proposal.name, 'Fictional GmbH');
  assert.equal(result.proposal.highlights[0], 'Jean Martin a livré le projet chez Fictional GmbH');
  assert.equal(result.redacted, true);
});

test('un solde insuffisant ne retente pas et n’est pas pris pour un modèle inconnu', async () => {
  let calls = 0;
  const result = await improveSection({
    section: 'tagline',
    lang: 'fr',
    data: { tagline: 'Profil fictif' },
    env: { AI_MODE: 'local', AI_PROVIDER: 'opencode', AI_API_KEY: 'oc-test', AI_MODEL: 'glm-5.3-flash' },
    fetchImpl: async () => {
      calls += 1;
      return {
        ok: false,
        status: 402,
        text: async () => '{"error":{"type":"invalid_request_error","message":"Insufficient account funds"}}',
        headers: { get: () => null },
      };
    },
  });
  assert.equal(calls, 1);
  assert.equal(result.code, 'funds');
  assert.match(result.error, /Solde insuffisant/);
});

test('Groq plafonne la réponse et coupe le raisonnement de Qwen', async () => {
  let body;
  const result = await improveSection({
    section: 'tagline',
    lang: 'fr',
    data: { tagline: 'Profil fictif' },
    env: { AI_MODE: 'local', AI_PROVIDER: 'groq', AI_API_KEY: 'gsk-test' },
    fetchImpl: async (_url, init) => {
      body = JSON.parse(init.body);
      return completion({
        analysis: { strengths: ['Court'], issues: [], atsGaps: [], missingMetrics: [] },
        proposal: { tagline: 'Profil fictif clarifié' },
      });
    },
  });
  assert.equal(result.ok, true);
  assert.equal(body.max_tokens, 800);
  assert.equal(body.reasoning_effort, 'none');
  assert.equal(body.model, 'qwen/qwen3.8-27b');
});

test('une limite par minute ne cite pas l’organisation et n’est pas retentée', async () => {
  let calls = 0;
  const result = await improveSection({
    section: 'tagline',
    lang: 'fr',
    data: { tagline: 'Profil fictif' },
    env: { AI_MODE: 'local', AI_PROVIDER: 'groq', AI_API_KEY: 'gsk-test' },
    fetchImpl: async () => {
      calls += 1;
      return {
        ok: false,
        status: 429,
        text: async () => JSON.stringify({
          error: { message: 'Rate limit reached for model qwen/qwen3.8-27b in organization org_secret service tier on_demand on output tokens per minute (OTPM): Limit 1000, Used 718, Requested 16384.' },
        }),
        headers: { get: () => null },
      };
    },
  });
  assert.equal(calls, 1);
  assert.equal(result.code, 'rate-minute');
  assert.equal(result.error.includes('org_secret'), false);
  assert.ok(result.retryAfter <= 60_000 && result.retryAfter >= 50_000);
});

test('un 429 devient un quota, sans second essai', async () => {
  let calls = 0;
  const result = await improveSection({
    section: 'tagline',
    lang: 'fr',
    data: { tagline: 'Profil fictif' },
    env: { AI_MODE: 'local', AI_PROVIDER: 'groq', AI_API_KEY: 'gsk-test' },
    fetchImpl: async () => {
      calls += 1;
      return {
        ok: false,
        status: 429,
        text: async () => 'rate limit Bearer gsk-secret',
        headers: { get: (name) => (name === 'x-ratelimit-remaining-requests' ? '0' : null) },
      };
    },
  });
  assert.equal(calls, 1);
  assert.equal(result.ok, false);
  assert.equal(result.code, 'quota');
  assert.equal(result.error.includes('gsk-secret'), false);
});

test('PUT /api/ai enregistre la clé sans la renvoyer, et le test de connexion l’utilise', async () => {
  const previous = global.fetch;
  let seenKey = '';
  global.fetch = async (url, init) => {
    const href = String(url);
    if (href.includes('/chat/completions')) {
      seenKey = JSON.parse(init.body) && (init.headers.Authorization || '');
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'OK' } }] }),
        headers: { get: () => null },
      };
    }
    if (href.includes('/models')) {
      return { ok: false, status: 503, text: async () => '', json: async () => ({}) };
    }
    return previous(url, init);
  };
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const saved = await fetch(`http://127.0.0.1:${port}/api/ai`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'groq', apiKey: 'gsk-super-secret', model: 'llama-3.3-70b-versatile' }),
    });
    const info = await saved.json();
    assert.equal(saved.status, 200);
    assert.equal(info.provider, 'groq');
    assert.equal(info.ready, true);
    assert.equal(info.keyConfigured, true);
    assert.equal(info.keyHint, 'cret');
    assert.equal(JSON.stringify(info).includes('gsk-super-secret'), false);

    const tested = await fetch(`http://127.0.0.1:${port}/api/ai/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'groq', apiKey: '', model: 'llama-3.3-70b-versatile' }),
    });
    const probe = await tested.json();
    assert.equal(probe.ok, true);
    assert.match(seenKey, /gsk-super-secret/);

    const switched = await fetch(`http://127.0.0.1:${port}/api/ai`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'openai', apiKey: 'sk-openai-other', model: 'gpt-4.1-mini' }),
    });
    const both = await switched.json();
    assert.equal(both.provider, 'openai');
    assert.equal(both.saved.groq.keyHint, 'cret');
    assert.equal(both.saved.openai.keyHint, 'ther');
    assert.equal(JSON.stringify(both).includes('gsk-super-secret'), false);
    assert.equal(JSON.stringify(both).includes('sk-openai-other'), false);

    seenKey = '';
    const groqAgain = await fetch(`http://127.0.0.1:${port}/api/ai/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'groq', apiKey: '', model: 'llama-3.3-70b-versatile' }),
    });
    assert.equal((await groqAgain.json()).ok, true);
    assert.match(seenKey, /gsk-super-secret/);

    const droppedOpenAi = await fetch(`http://127.0.0.1:${port}/api/ai`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'openai', clearKey: true }),
    });
    const afterDrop = await droppedOpenAi.json();
    assert.equal(afterDrop.provider, 'openai');
    assert.equal(afterDrop.keyConfigured, false);
    assert.equal(afterDrop.saved.groq.keyHint, 'cret');
    assert.equal(afterDrop.saved.openai, undefined);

    const replaced = await fetch(`http://127.0.0.1:${port}/api/ai`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'groq', apiKey: 'gsk-other-key-99', model: 'llama-3.3-70b-versatile' }),
    });
    const next = await replaced.json();
    assert.equal(next.keyHint, 'y-99');
    assert.equal(JSON.stringify(next).includes('gsk-super-secret'), false);

    const clearedKey = await fetch(`http://127.0.0.1:${port}/api/ai`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clearKey: true }),
    });
    const withoutKey = await clearedKey.json();
    assert.equal(withoutKey.keyConfigured, false);
    assert.equal(withoutKey.provider, 'groq');
    assert.equal(withoutKey.keyHint, '');

    const forgotten = await fetch(`http://127.0.0.1:${port}/api/ai`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ forget: true }),
    });
    const cleared = await forgotten.json();
    assert.equal(cleared.keyConfigured, false);
    assert.equal(cleared.provider, 'ollama');
  } finally {
    global.fetch = previous;
    await new Promise((resolve) => server.close(resolve));
  }
});

test('sans AI_MODE l’IA reste désactivée (défaut off)', async () => {
  await withEnv({ AI_MODE: undefined }, async () => {
    const server = createServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    try {
      const status = await (await fetch(`http://127.0.0.1:${port}/api/ai`)).json();
      assert.equal(status.enabled, false);
      assert.equal(status.mode, 'off');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

test('AI_MODE=off masque l’IA et bloque improve / test / PUT', async () => {
  await withEnv({ AI_MODE: 'off' }, async () => {
    const server = createServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    try {
      const status = await (await fetch(`http://127.0.0.1:${port}/api/ai`)).json();
      assert.equal(status.enabled, false);
      assert.equal(status.mode, 'off');
      assert.equal(status.ready, false);

      const improve = await fetch(`http://127.0.0.1:${port}/api/improve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section: 'tagline', lang: 'fr', data: { tagline: 'x' } }),
      });
      assert.equal(improve.status, 404);
      assert.equal((await improve.json()).code, 'ai-disabled');

      const tested = await fetch(`http://127.0.0.1:${port}/api/ai/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'groq', apiKey: 'gsk-x' }),
      });
      assert.equal(tested.status, 404);

      const put = await fetch(`http://127.0.0.1:${port}/api/ai`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'groq', apiKey: 'gsk-x' }),
      });
      assert.equal(put.status, 404);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

test('AI_MODE=byok refuse d’écrire la clé sur le disque partagé et isole les requêtes', async () => {
  const settingsPath = process.env.AI_SETTINGS_PATH;
  const before = fs.existsSync(settingsPath) ? fs.readFileSync(settingsPath, 'utf8') : null;
  await withEnv({ AI_MODE: 'byok', AI_PROVIDER: undefined, AI_API_KEY: undefined }, async () => {
    const previous = global.fetch;
    let seenAuth = '';
    global.fetch = async (url, init) => {
      const href = String(url);
      if (href.includes('/chat/completions')) {
        seenAuth = init.headers.Authorization || '';
        return completion({
          analysis: { strengths: ['ok'], issues: [], atsGaps: [], missingMetrics: [] },
          proposal: { tagline: 'Profil fictif clarifié' },
        });
      }
      return previous(url, init);
    };
    const server = createServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    try {
      const put = await fetch(`http://127.0.0.1:${port}/api/ai`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'groq', apiKey: 'gsk-byok-never-disk', model: 'llama-3.3-70b-versatile' }),
      });
      assert.equal(put.status, 403);
      assert.equal((await put.json()).code, 'persist-disabled');
      assert.equal(fs.existsSync(settingsPath) ? fs.readFileSync(settingsPath, 'utf8') : null, before);
      if (fs.existsSync(settingsPath)) {
        assert.equal(fs.readFileSync(settingsPath, 'utf8').includes('gsk-byok-never-disk'), false);
      }

      const status = await (await fetch(`http://127.0.0.1:${port}/api/ai`)).json();
      assert.equal(status.mode, 'byok');
      assert.equal(status.enabled, true);
      assert.equal(status.canPersist, false);
      assert.equal(status.acceptsClientKey, true);
      assert.deepEqual(status.saved, {});

      const improve = await fetch(`http://127.0.0.1:${port}/api/improve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-AI-Api-Key': 'gsk-byok-never-disk',
        },
        body: JSON.stringify({
          section: 'tagline',
          lang: 'fr',
          data: { tagline: 'Profil fictif' },
          provider: 'groq',
          model: 'llama-3.3-70b-versatile',
        }),
      });
      const body = await improve.json();
      assert.equal(improve.status, 200);
      assert.equal(body.proposal.tagline, 'Profil fictif clarifié');
      assert.match(seenAuth, /gsk-byok-never-disk/);
      if (fs.existsSync(settingsPath)) {
        assert.equal(fs.readFileSync(settingsPath, 'utf8').includes('gsk-byok-never-disk'), false);
      }
    } finally {
      global.fetch = previous;
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

test('AI_MODE=operator utilise la clé serveur et ignore la clé client', async () => {
  await withEnv({
    AI_MODE: 'operator',
    AI_PROVIDER: 'groq',
    AI_API_KEY: 'gsk-operator-secret',
    AI_RATE_LIMIT_PER_MINUTE: '100',
    AI_RATE_LIMIT_PER_DAY: '1000',
  }, async () => {
    const previous = global.fetch;
    let seenAuth = '';
    global.fetch = async (url, init) => {
      if (String(url).includes('/chat/completions')) {
        seenAuth = init.headers.Authorization || '';
        return completion({
          analysis: { strengths: ['ok'], issues: [], atsGaps: [], missingMetrics: [] },
          proposal: { tagline: 'Profil fictif clarifié' },
        });
      }
      return previous(url, init);
    };
    const server = createServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    try {
      const status = await (await fetch(`http://127.0.0.1:${port}/api/ai`)).json();
      assert.equal(status.mode, 'operator');
      assert.equal(status.ready, true);
      assert.equal(status.canPersist, false);
      assert.equal(status.acceptsClientKey, false);

      const put = await fetch(`http://127.0.0.1:${port}/api/ai`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'openai', apiKey: 'sk-client' }),
      });
      assert.equal(put.status, 403);

      const improve = await fetch(`http://127.0.0.1:${port}/api/improve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-AI-Api-Key': 'sk-should-be-ignored' },
        body: JSON.stringify({
          section: 'tagline',
          lang: 'fr',
          data: { tagline: 'Profil fictif' },
          apiKey: 'sk-should-be-ignored',
          provider: 'openai',
        }),
      });
      assert.equal(improve.status, 200);
      assert.match(seenAuth, /gsk-operator-secret/);
      assert.equal(seenAuth.includes('sk-should-be-ignored'), false);
    } finally {
      global.fetch = previous;
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

test('POST /api/improve applique un rate-limit par IP', async () => {
  resetRateLimits();
  await withEnv({
    AI_MODE: 'operator',
    AI_PROVIDER: 'groq',
    AI_API_KEY: 'gsk-operator-secret',
    AI_RATE_LIMIT_PER_MINUTE: '2',
    AI_RATE_LIMIT_PER_DAY: '10',
  }, async () => {
    const previous = global.fetch;
    global.fetch = async (url, init) => {
      if (String(url).includes('/chat/completions')) {
        return completion({
          analysis: { strengths: ['ok'], issues: [], atsGaps: [], missingMetrics: [] },
          proposal: { tagline: 'Profil fictif clarifié' },
        });
      }
      return previous(url, init);
    };
    const server = createServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    try {
      const payload = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section: 'tagline', lang: 'fr', data: { tagline: 'Profil fictif' } }),
      };
      assert.equal((await fetch(`http://127.0.0.1:${port}/api/improve`, payload)).status, 200);
      assert.equal((await fetch(`http://127.0.0.1:${port}/api/improve`, payload)).status, 200);
      const limited = await fetch(`http://127.0.0.1:${port}/api/improve`, payload);
      assert.equal(limited.status, 429);
      assert.equal((await limited.json()).code, 'rate-limit');
    } finally {
      global.fetch = previous;
      resetRateLimits();
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
