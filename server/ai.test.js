const assert = require('node:assert/strict');
const test = require('node:test');
const { buildMessages } = require('./ai/prompt');
const { improveSection } = require('./ai/improve');
const { createServer } = require('./index');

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

test('une relecture valide est acceptée, un chiffre ou un employeur nouveau est refusé', async () => {
  let calls = 0;
  const good = await improveSection({
    section: 'workItem',
    lang: 'en',
    data: job,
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

test('un JSON illisible est retenté une fois', async () => {
  let calls = 0;
  const result = await improveSection({
    section: 'tagline',
    lang: 'fr',
    data: { tagline: 'Profil fictif' },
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

test('sans clé, le fournisseur qui en exige une n’appelle pas le modèle', async () => {
  const result = await improveSection({
    section: 'tagline',
    lang: 'en',
    data: { tagline: 'Hi' },
    env: { AI_PROVIDER: 'groq' },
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
    if (String(url).includes('/chat/completions')) {
      return completion({
        analysis: { strengths: ['Clair'], issues: [], atsGaps: [], missingMetrics: ['Aucun volume'] },
        proposal: { tagline: 'Profil fictif clarifié' },
      });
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
    assert.equal(info.ready, true);
    assert.equal('apiKey' in info, false);
  } finally {
    global.fetch = previous;
    await new Promise((resolve) => server.close(resolve));
  }
});
