import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workerSource = await readFile(new URL('../../workers.js', import.meta.url), 'utf8');
const instrumented = `${workerSource}\nexport { syncYoutubeLiveIfDue, buildYoutubeLivePublicState, handleLiveStatus };\n`;
const { default: worker, syncYoutubeLiveIfDue, buildYoutubeLivePublicState } =
  await import(`data:text/javascript;base64,${Buffer.from(instrumented).toString('base64')}`);

class MemoryKV {
  constructor(seed = {}) { this.values = new Map(Object.entries(seed).map(([k, v]) => [k, String(v)])); this.puts = []; }
  async get(key) { return this.values.has(key) ? this.values.get(key) : null; }
  async put(key, value, options) { this.values.set(key, String(value)); this.puts.push({ key, options }); }
}

function memoryCaches() {
  const store = new Map();
  return { default: {
    match: async (request) => store.get(request.url)?.clone() || null,
    put: async (request, response) => { store.set(request.url, response); },
    delete: async (request) => store.delete(request.url)
  } };
}

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const ID = 'abcDEF12345';
const liveVideo = { id: ID, snippet: { title: 'Live de teste', liveBroadcastContent: 'live', thumbnails: { high: { url: 'https://i.ytimg.com/vi/abc/hqdefault.jpg' } } }, liveStreamingDetails: { actualStartTime: '2026-12-28T20:00:00Z', concurrentViewers: '42' } };

async function run(env, mock, fn) {
  const originalFetch = globalThis.fetch;
  const hadCaches = 'caches' in globalThis;
  const originalCaches = globalThis.caches;
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return mock(String(url), init); };
  globalThis.caches = memoryCaches();
  try { return await fn(calls); }
  finally { globalThis.fetch = originalFetch; if (hadCaches) globalThis.caches = originalCaches; else delete globalThis.caches; }
}

const apiMock = (videoItems) => (url) => url.includes('/playlistItems')
  ? json({ items: [{ contentDetails: { videoId: ID } }] })
  : json({ items: videoItems });

test('sem YOUTUBE_API_KEY a rotina é ignorada e não faz requisições', async () => {
  const env = { RANKINGS: new MemoryKV() };
  await run(env, () => { throw new Error('não deveria buscar'); }, async (calls) => {
    assert.deepEqual(await syncYoutubeLiveIfDue(env), { updated: false, reason: 'not_configured' });
    assert.equal(calls.length, 0);
  });
});

test('detecta live, usa a chave só no header e nunca search.list', async () => {
  const env = { RANKINGS: new MemoryKV(), YOUTUBE_API_KEY: 'segredo-de-teste' };
  await run(env, apiMock([liveVideo]), async (calls) => {
    const result = await syncYoutubeLiveIfDue(env, { force: true });
    assert.equal(result.live, true);
    assert.equal(calls.length, 2);
    for (const call of calls) {
      assert.ok(!call.url.includes('segredo-de-teste') && !call.url.includes('key='), 'chave não vai na URL');
      assert.equal(call.init.headers['x-goog-api-key'], 'segredo-de-teste');
      assert.ok(!call.url.includes('/search'), 'search.list custa 100 unidades');
    }
    assert.match(calls[0].url, /playlistId=UUkhjq3nJqlv5GrBgNRwIBFw/);
    const saved = JSON.parse(env.RANKINGS.values.get('youtube:live'));
    assert.deepEqual([saved.live, saved.id, saved.viewerCount, saved.url], [true, ID, 42, `https://www.youtube.com/watch?v=${ID}`]);
    assert.ok(env.RANKINGS.puts.find((p) => p.key === 'youtube:live').options.expirationTtl <= 2 * 60 * 60);
  });
});

test('live já conhecida usa só videos.list; encerrada volta a consultar a playlist', async () => {
  const known = { live: true, checkedAt: Date.now() - 11 * 60 * 1000, id: ID, title: 'Live de teste' };
  const env = { RANKINGS: new MemoryKV({ 'youtube:live': JSON.stringify(known) }), YOUTUBE_API_KEY: 'k' };
  await run(env, apiMock([liveVideo]), async (calls) => {
    await syncYoutubeLiveIfDue(env, { force: true });
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/videos\?/);
  });
  const ended = { ...liveVideo, snippet: { ...liveVideo.snippet, liveBroadcastContent: 'none' }, liveStreamingDetails: { ...liveVideo.liveStreamingDetails, actualEndTime: '2026-12-28T23:00:00Z' } };
  const env2 = { RANKINGS: new MemoryKV({ 'youtube:live': JSON.stringify(known) }), YOUTUBE_API_KEY: 'k' };
  await run(env2, apiMock([ended]), async (calls) => {
    const result = await syncYoutubeLiveIfDue(env2, { force: true });
    assert.equal(result.live, false);
    assert.equal(calls.length, 3);
    assert.equal(JSON.parse(env2.RANKINGS.values.get('youtube:live')).live, false);
  });
});

test('estreia agendada, vídeo comum e live encerrada não contam como ao vivo', async () => {
  for (const video of [
    { ...liveVideo, snippet: { ...liveVideo.snippet, liveBroadcastContent: 'upcoming' } },
    { id: ID, snippet: { title: 'v', liveBroadcastContent: 'none' } },
    { ...liveVideo, liveStreamingDetails: { actualStartTime: 'x', actualEndTime: 'y' } }
  ]) {
    const env = { RANKINGS: new MemoryKV(), YOUTUBE_API_KEY: 'k' };
    await run(env, apiMock([video]), async () => {
      assert.equal((await syncYoutubeLiveIfDue(env, { force: true })).live, false);
    });
  }
});

test('KV só é gravado quando muda ou no sinal de vida; consultas ficam limitadas a ~8 min', async () => {
  const idle = { live: false, checkedAt: Date.now() - 10 * 60 * 1000 };
  const env = { RANKINGS: new MemoryKV({ 'youtube:live': JSON.stringify(idle) }), YOUTUBE_API_KEY: 'k' };
  await run(env, apiMock([]), async (calls) => {
    const first = await syncYoutubeLiveIfDue(env);
    assert.equal(first.updated, false, 'offline sem mudança e dentro dos 30 min: sem escrita');
    assert.equal(env.RANKINGS.puts.filter((p) => p.key === 'youtube:live').length, 0);
    const second = await syncYoutubeLiveIfDue(env);
    assert.equal(second.reason, 'throttled');
    assert.equal(calls.length, 2, 'a segunda rodada não chama a API');
  });
  const old = { live: false, checkedAt: Date.now() - 31 * 60 * 1000 };
  const env2 = { RANKINGS: new MemoryKV({ 'youtube:live': JSON.stringify(old) }), YOUTUBE_API_KEY: 'k' };
  await run(env2, apiMock([]), async () => {
    assert.equal((await syncYoutubeLiveIfDue(env2)).updated, true, 'sinal de vida após 30 min');
  });
});

test('erro da API não grava nada no KV de status e não vaza o corpo', async () => {
  const env = { RANKINGS: new MemoryKV(), YOUTUBE_API_KEY: 'k' };
  await run(env, () => json({ error: { message: 'quotaExceeded detalhado' } }, 403), async () => {
    await assert.rejects(syncYoutubeLiveIfDue(env, { force: true }), (error) => {
      assert.match(error.message, /\(403\)/);
      assert.doesNotMatch(error.message, /quotaExceeded/);
      return true;
    });
    assert.equal(env.RANKINGS.puts.length, 0);
  });
});

test('estado público: vencido vira indisponível; ao vivo expõe só campos públicos', () => {
  const now = Date.now();
  assert.equal(buildYoutubeLivePublicState(null, now).available, false);
  assert.equal(buildYoutubeLivePublicState({ live: true, checkedAt: now - 26 * 60 * 1000 }, now).available, false);
  assert.equal(buildYoutubeLivePublicState({ live: false, checkedAt: now - 60 * 60 * 1000 }, now).available, true);
  const live = buildYoutubeLivePublicState({ live: true, checkedAt: now, id: ID, title: 'T', viewerCount: 3, startedAt: 's', thumbnail: 'https://i.ytimg.com/x.jpg', url: 'https://www.youtube.com/watch?v=' + ID, segredo: 'x' }, now);
  assert.deepEqual(Object.keys(live).sort(), ['available', 'checkedAt', 'gameName', 'live', 'platform', 'startedAt', 'thumbnail', 'title', 'url', 'viewerCount']);
});

test('/live/status junta as duas plataformas, só lê KV e responde 503 sem dados', async () => {
  const now = Date.now();
  const env = { RANKINGS: new MemoryKV({
    'twitch:live': JSON.stringify({ live: true, checkedAt: now, title: 'Tw', gameName: 'G', viewerCount: 5, url: 'https://www.twitch.tv/kamyli' }),
    'youtube:live': JSON.stringify({ live: true, checkedAt: now, id: ID, title: 'Yt', viewerCount: 7, thumbnail: '', url: 'https://www.youtube.com/watch?v=' + ID })
  }) };
  await run(env, () => { throw new Error('não deveria buscar'); }, async () => {
    const ok = await worker.fetch(new Request('https://api.kamylisumire.com/live/status', { headers: { Origin: 'https://kamylisumire.com' } }), env, { waitUntil() {} });
    const body = await ok.json();
    assert.equal(ok.status, 200);
    assert.deepEqual([body.platforms.twitch.live, body.platforms.youtube.live, body.available], [true, true, true]);
  });
  await run({ RANKINGS: new MemoryKV() }, () => { throw new Error('x'); }, async () => {
    const empty = await worker.fetch(new Request('https://api.kamylisumire.com/live/status'), { RANKINGS: new MemoryKV() }, {});
    assert.equal(empty.status, 503);
  });
});

// ---------- aviso no Discord ----------
const notifySource = `${workerSource}\nexport { notifyLiveStartIfNeeded, buildLiveNotifyMessage };\n`;
const { notifyLiveStartIfNeeded, buildLiveNotifyMessage } =
  await import(`data:text/javascript;base64,${Buffer.from(notifySource).toString('base64')}`);
const HOOK = 'https://discord.com/api/webhooks/123456789012345678/abcDEF-ghi_JKL';

function notifyEnv(extra = {}, seed = {}) {
  const now = Date.now();
  return {
    TWITCH_CHANNEL_LOGIN: 'kamyli',
    DISCORD_LIVE_WEBHOOK_URL: HOOK,
    RANKINGS: new MemoryKV({
      'twitch:live': JSON.stringify({ live: true, checkedAt: now, title: '🐎 Aquele Que a Epic Nunca Vai Dar de Graça  - Red Dead Redemption 2 - pt.2', viewerCount: 1, url: 'https://www.twitch.tv/kamyli' }),
      'youtube:live': JSON.stringify({ live: false, checkedAt: now }),
      ...seed
    }),
    ...extra
  };
}

test('mensagem do aviso segue o formato: título, @everyone, link da Twitch, link do YouTube', () => {
  const message = buildLiveNotifyMessage({ TWITCH_CHANNEL_LOGIN: 'kamyli' }, '🐎 Aquele Que a Epic Nunca Vai Dar de Graça  - Red Dead Redemption 2 - pt.2');
  assert.equal(message.content, '🐎 Aquele Que a Epic Nunca Vai Dar de Graça  - Red Dead Redemption 2 - pt.2\n@everyone\nhttps://www.twitch.tv/kamyli\nhttps://www.youtube.com/@Kamyli/live');
  assert.deepEqual(message.allowed_mentions, { parse: ['everyone'] });
  assert.deepEqual(buildLiveNotifyMessage({ LIVE_NOTIFY_MENTION: '' }, 'x').allowed_mentions, { parse: [] });
  assert.deepEqual(buildLiveNotifyMessage({ LIVE_NOTIFY_MENTION: '<@&42>' }, 'x').allowed_mentions, { roles: ['42'] });
  assert.ok(!buildLiveNotifyMessage({}, 'oi @everyone').content.split('\n')[0].includes('@everyone'), 'título não pode disparar marcação');
});

test('aviso: envia uma vez por sessão, mesmo com as duas plataformas, e reaparece após a pausa', async () => {
  const env = notifyEnv();
  await run(env, () => new Response(null, { status: 204 }), async (calls) => {
    assert.equal((await notifyLiveStartIfNeeded(env)).reason, 'sent');
    const sent = JSON.parse(calls[0].init.body);
    assert.match(sent.content, /^🐎 Aquele Que/);
    assert.equal(calls[0].url, `${HOOK}?wait=false`);
    // YouTube entra depois e a Twitch continua: mesma sessão, sem nova mensagem.
    env.RANKINGS.values.set('youtube:live', JSON.stringify({ live: true, checkedAt: Date.now(), id: ID, title: 'yt', url: 'https://www.youtube.com/watch?v=' + ID }));
    assert.equal((await notifyLiveStartIfNeeded(env)).reason, 'same_session');
    assert.equal(calls.length, 1);
    // Fica 30 min sem live e começa outra: nova mensagem.
    env.RANKINGS.values.set('live:notify_session', JSON.stringify({ startedAt: 1, lastLiveAt: Date.now() - 30 * 60 * 1000 }));
    assert.equal((await notifyLiveStartIfNeeded(env)).reason, 'sent');
    assert.equal(calls.length, 2);
  });
});

test('aviso: só YouTube ao vivo usa o título do YouTube; offline e sem webhook não enviam', async () => {
  const env = notifyEnv({}, { 'twitch:live': JSON.stringify({ live: false, checkedAt: Date.now() }), 'youtube:live': JSON.stringify({ live: true, checkedAt: Date.now(), id: ID, title: 'Título do YouTube', url: 'https://www.youtube.com/watch?v=' + ID }) });
  await run(env, () => new Response(null, { status: 204 }), async (calls) => {
    await notifyLiveStartIfNeeded(env);
    assert.match(JSON.parse(calls[0].init.body).content, /^Título do YouTube\n@everyone/);
  });
  const offline = notifyEnv({}, { 'twitch:live': JSON.stringify({ live: false, checkedAt: Date.now() }) });
  await run(offline, () => { throw new Error('não deveria enviar'); }, async () => {
    assert.equal((await notifyLiveStartIfNeeded(offline)).reason, 'offline');
  });
  const none = notifyEnv({ DISCORD_LIVE_WEBHOOK_URL: '' });
  await run(none, () => { throw new Error('não deveria enviar'); }, async () => {
    assert.equal((await notifyLiveStartIfNeeded(none)).reason, 'not_configured');
  });
  const bad = notifyEnv({ DISCORD_LIVE_WEBHOOK_URL: 'https://example.com/api/webhooks/1/x' });
  await run(bad, () => { throw new Error('não deveria enviar'); }, async () => {
    assert.equal((await notifyLiveStartIfNeeded(bad)).reason, 'not_configured', 'só webhooks do Discord são aceitos');
  });
});

test('aviso: falha do Discord não marca a sessão (tenta de novo) e não vaza o URL do webhook', async () => {
  const env = notifyEnv();
  await run(env, () => new Response('erro com ' + HOOK, { status: 500 }), async () => {
    await assert.rejects(notifyLiveStartIfNeeded(env), (error) => {
      assert.match(error.message, /\(500\)/);
      assert.ok(!error.message.includes('discord.com') && !error.message.includes('abcDEF'));
      return true;
    });
    assert.equal(env.RANKINGS.values.has('live:notify_session'), false);
  });
});
