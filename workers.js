const STREAMLABS_API = 'https://streamlabs.com/api/v2.0';
const TWITCH_API = 'https://api.twitch.tv/helix';
const TWITCH_OAUTH_TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const TWITCH_OAUTH_VALIDATE_URL = 'https://id.twitch.tv/oauth2/validate';
const TWITCH_REFRESH_INTERVAL_MS = 20 * 60 * 60 * 1000;
const TWITCH_VIDEO_STALE_AFTER_MS = 24 * 60 * 60 * 1000;
const TWITCH_VIDEO_CACHE_TTL_SECONDS = 24 * 60 * 60;
const STREAMLABS_DONATION_MAX_PAGES = 50;
const TWITCH_LIVE_REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const TWITCH_LIVE_REFRESH_TOLERANCE_MS = 2 * 60 * 1000;
const TWITCH_LIVE_STALE_AFTER_MS = 20 * 60 * 1000;
const TWITCH_LIVE_CACHE_TTL_SECONDS = 30 * 60;
const TWITCH_LIVE_EDGE_CACHE_SECONDS = 60;
const TWITCH_VIDEOS_EDGE_CACHE_MAX_SECONDS = 60 * 60;
const RANKING_EDGE_CACHE_SECONDS = 30 * 60;
const RANKING_LEDGER_KEY = 'ledger:v1';
const RANKING_LEDGER_VERSION = 1;
const TWITCH_TOKEN_SAFETY_MS = 5 * 60 * 1000;
const TWITCH_TOKEN_VALIDATE_INTERVAL_MS = 50 * 60 * 1000;
const TWITCH_USER_CACHE_TTL_SECONDS = 24 * 60 * 60;
const STREAMLABS_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const STREAMLABS_OAUTH_STATE_TTL_SECONDS = 10 * 60;
const STREAMLABS_OAUTH_NONCE_PREFIX = 'oauth:state:nonce:';
const ADMIN_TOKEN_MIN_LENGTH = 32;
const OAUTH_STATE_SECRET_MIN_LENGTH = 32;
const YOUTUBE_API = 'https://www.googleapis.com/youtube/v3';
const YOUTUBE_DEFAULT_CHANNEL_ID = 'UCkhjq3nJqlv5GrBgNRwIBFw';
const YOUTUBE_LIVE_KEY = 'youtube:live';
const YOUTUBE_LIVE_ERROR_KEY = 'youtube:live_last_error';
const YOUTUBE_LIVE_THROTTLE_SECONDS = 8 * 60;
const YOUTUBE_LIVE_HEARTBEAT_LIVE_MS = 10 * 60 * 1000;
const YOUTUBE_LIVE_HEARTBEAT_IDLE_MS = 30 * 60 * 1000;
const YOUTUBE_LIVE_STALE_LIVE_MS = 25 * 60 * 1000;
const YOUTUBE_LIVE_STALE_IDLE_MS = 75 * 60 * 1000;
const YOUTUBE_LIVE_CACHE_TTL_SECONDS = 2 * 60 * 60;
const LIVE_STATUS_EDGE_CACHE_SECONDS = 60;
const LIVE_NOTIFY_SESSION_KEY = 'live:notify_session';
const LIVE_NOTIFY_ERROR_KEY = 'live:notify_last_error';
const LIVE_NOTIFY_SESSION_GAP_MS = 25 * 60 * 1000;
const LIVE_NOTIFY_SESSION_TTL_SECONDS = 24 * 60 * 60;
const LIVE_NOTIFY_DEFAULT_YOUTUBE_URL = 'https://www.youtube.com/@Kamyli/live';
const DISCORD_WEBHOOK_PATTERN = /^https:\/\/(?:discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/;
const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const DEFAULT_ALLOWED_ORIGINS = [
  'https://kamylisumire.com',
  'https://www.kamylisumire.com'
];

function clientId(env) {
  return (env.STREAMLABS_CLIENT_ID || '').trim();
}

function clientSecret(env) {
  return (env.STREAMLABS_CLIENT_SECRET || '').trim();
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await routeRequest(request, env, ctx);
    } catch (err) {
      console.error('Unhandled Worker request error', err);
      return internalServerError(request, env);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      syncDonations(env).catch((err) =>
        putKVIfChanged(env, 'ranking:last_error', String(err.message))
      )
    );

    // A rotina agendada pode executar com qualquer frequência necessária
    // para o ranking. A própria função abaixo impede consultas à Twitch
    // antes de completar 20 horas desde a última atualização bem-sucedida.
    ctx.waitUntil(
      syncTwitchVideosIfDue(env).catch((err) =>
        putKVIfChanged(env, 'twitch:last_error', String(err.message))
      )
    );

    // O status ao vivo possui janela própria de 10 minutos. Mesmo que o
    // Cron rode com frequência maior, a Twitch só é consultada quando o
    // snapshot estiver vencido. Uma execução a cada 10 minutos é recomendada.
    //
    // YouTube: a chave só existe aqui (segredo do Worker). Sem YOUTUBE_API_KEY a
    // rotina é ignorada em silêncio; com ela, no máximo 1 consulta a cada ~8 min.
    //
    // O aviso no Discord roda depois das duas sincronizações, sobre os snapshots
    // já gravados, e só quando DISCORD_LIVE_WEBHOOK_URL existe.
    ctx.waitUntil(
      Promise.allSettled([
        syncTwitchLiveIfDue(env).catch(() => {}),
        syncYoutubeLiveIfDue(env).catch((err) =>
          putKVIfChanged(env, YOUTUBE_LIVE_ERROR_KEY, String(err.message))
        )
      ])
        .then(() => notifyLiveStartIfNeeded(env))
        .catch((err) =>
          putKVIfChanged(env, LIVE_NOTIFY_ERROR_KEY, String(err.message))
        )
    );
  }
};


async function routeRequest(request, env, ctx) {
  const url = new URL(request.url);

  if (request.method === 'OPTIONS') {
    return cors(request, env, new Response(null, { status: 204 }));
  }

  if (request.method !== 'GET') {
    return methodNotAllowed(request, env);
  }

  if (url.pathname === '/oauth/authorize') return handleAuthorize(request, url, env);
  if (url.pathname === '/oauth/callback') return handleCallback(request, url, env);
  if (url.pathname === '/debug/status') return handleDebugStatus(request, url, env);
  if (url.pathname === '/debug/sync') return handleDebugSync(request, url, env);
  if (url.pathname === '/debug/twitch-sync') return handleDebugTwitchSync(request, url, env);
  if (url.pathname === '/debug/twitch-live-sync') return handleDebugTwitchLiveSync(request, url, env);
  if (url.pathname === '/twitch/videos') return handleTwitchVideos(request, env, ctx);
  if (url.pathname === '/twitch/live') return handleTwitchLive(request, env, ctx);
  if (url.pathname === '/live/status') return handleLiveStatus(request, env, ctx);
  if (url.pathname === '/debug/live-notify-test') return handleDebugLiveNotifyTest(request, url, env);
  if (url.pathname === '/debug/youtube-live-sync') return handleDebugYoutubeLiveSync(request, url, env);
  if (url.pathname === '/') return handleRanking(request, env, ctx);

  return notFound(request, env);
}

function internalServerError(request, env) {
  return cors(request, env, new Response(
    JSON.stringify({ error: 'internal_error' }),
    {
      status: 500,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    }
  ));
}

// ---------------------------------------------------------------------
// CORS
//
// ALLOWED_ORIGINS aceita vários domínios separados por vírgula.
// Exemplo:
// https://kamylisumire.com,https://www.kamylisumire.com,https://donate.kamylisumire.com
//
// Compatibilidade: se ALLOWED_ORIGINS não existir, o código ainda aceita
// a variável antiga ALLOWED_ORIGIN. Sem nenhuma delas, a produção permite
// somente kamylisumire.com e www.kamylisumire.com por padrão.
// ---------------------------------------------------------------------
function getAllowedOrigins(env) {
  const configured = (env.ALLOWED_ORIGINS || env.ALLOWED_ORIGIN || '').trim();

  // Produção é restrita por padrão. O wildcard só permanece disponível
  // quando for configurado explicitamente para um ambiente de teste.
  if (!configured) return DEFAULT_ALLOWED_ORIGINS;
  if (configured === '*') return ['*'];

  return configured
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
}

function appendVary(headers, value) {
  const current = (headers.get('Vary') || '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);

  if (!current.some(item => item.toLowerCase() === value.toLowerCase())) {
    current.push(value);
  }

  if (current.length > 0) {
    headers.set('Vary', current.join(', '));
  }
}

function cors(request, env, response) {
  const headers = new Headers(response.headers);
  const requestOrigin = request.headers.get('Origin');
  const allowedOrigins = getAllowedOrigins(env);
  const wildcard = allowedOrigins.includes('*');

  if (wildcard) {
    headers.set('Access-Control-Allow-Origin', '*');
  } else {
    headers.delete('Access-Control-Allow-Origin');

    // Mesmo respostas sem Origin ou vindas de origens não permitidas variam
    // por Origin. Isso impede que caches reutilizem uma variante sem CORS para
    // uma origem permitida (ou o inverso).
    appendVary(headers, 'Origin');

    if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
      headers.set('Access-Control-Allow-Origin', requestOrigin);
    }
  }

  headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function methodNotAllowed(request, env) {
  return cors(request, env, new Response('Método não permitido', {
    status: 405,
    headers: {
      'Allow': 'GET, OPTIONS',
      'Cache-Control': 'no-store'
    }
  }));
}

function notFound(request, env) {
  return cors(request, env, new Response('Não encontrado', {
    status: 404,
    headers: { 'Cache-Control': 'no-store' }
  }));
}

function publicCacheKey(request, pathname) {
  const url = new URL(request.url);
  url.pathname = pathname;
  url.search = '';
  url.hash = '';
  return new Request(url.toString(), { method: 'GET' });
}

async function putKVIfChanged(env, key, value, options) {
  const normalized = String(value);
  const current = await env.RANKINGS.get(key);
  if (current === normalized) return false;
  await env.RANKINGS.put(key, normalized, options);
  return true;
}

// ---------------------------------------------------------------------
// Autenticação administrativa (OAuth/Debug)
//
// Rotas /debug/* aceitam somente Authorization: Bearer. O parâmetro ?key=
// fica restrito a /oauth/authorize, porque uma navegação simples do navegador
// não consegue anexar headers customizados. O segredo administrativo precisa
// ter pelo menos 32 caracteres; valores curtos são recusados por fail-closed.
// ---------------------------------------------------------------------
function extractBearerToken(request) {
  const header = request.headers.get('Authorization') || '';
  const bearerMatch = /^Bearer\s+(.+)$/i.exec(header.trim());
  return bearerMatch ? bearerMatch[1].trim() : '';
}

function extractAuthorizeToken(request, url) {
  const bearer = extractBearerToken(request);
  if (bearer) return bearer;
  return (url.searchParams.get('key') || '').trim();
}

// Comparação em tempo constante para o token administrativo. O runtime do
// Cloudflare Workers expõe crypto.subtle.timingSafeEqual. Quando os tamanhos
// diferem, ainda executamos uma comparação constante antes de retornar false,
// evitando um retorno antecipado baseado apenas no comprimento fornecido.
function timingSafeEqual(a, b) {
  const encoder = new TextEncoder();
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);

  if (bufA.byteLength === bufB.byteLength) {
    return crypto.subtle.timingSafeEqual(bufA, bufB);
  }

  crypto.subtle.timingSafeEqual(bufA, bufA);
  return false;
}

function configuredAdminToken(env) {
  const token = (env.OAUTH_SETUP_TOKEN || '').trim();
  return token.length >= ADMIN_TOKEN_MIN_LENGTH ? token : '';
}

function isAdminAuthorized(request, url, env, { allowQuery = false } = {}) {
  const expected = configuredAdminToken(env);
  if (!expected) return false;

  const provided = allowQuery
    ? extractAuthorizeToken(request, url)
    : extractBearerToken(request);
  if (!provided) return false;

  return timingSafeEqual(provided, expected);
}

// ---------------------------------------------------------------------
// OAuth
// ---------------------------------------------------------------------
function base64UrlEncode(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(value) {
  const normalized = String(value || '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function streamlabsStateSecret(env) {
  const secret = (env.OAUTH_STATE_SECRET || '').trim();
  if (secret.length < OAUTH_STATE_SECRET_MIN_LENGTH) {
    throw new Error('OAUTH_STATE_SECRET deve ter pelo menos 32 caracteres.');
  }

  const adminToken = (env.OAUTH_SETUP_TOKEN || '').trim();
  if (adminToken && secret === adminToken) {
    throw new Error('OAUTH_STATE_SECRET deve ser diferente de OAUTH_SETUP_TOKEN.');
  }
  return secret;
}

async function streamlabsStateKey(env) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(streamlabsStateSecret(env)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

function streamlabsStateNonceKey(nonce) {
  return `${STREAMLABS_OAUTH_NONCE_PREFIX}${nonce}`;
}

async function createStreamlabsOAuthState(env) {
  const issuedAt = Date.now();
  const nonce = crypto.randomUUID();
  const payload = `v2.${issuedAt}.${nonce}`;
  const key = await streamlabsStateKey(env);
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payload)
  );

  // O nonce não contém segredo e expira junto com a janela do state. A chave
  // separada permite rejeitar uma segunda tentativa do mesmo callback.
  await env.RANKINGS.put(
    streamlabsStateNonceKey(nonce),
    String(issuedAt),
    { expirationTtl: STREAMLABS_OAUTH_STATE_TTL_SECONDS }
  );

  return `${payload}.${base64UrlEncode(signature)}`;
}

async function validateStreamlabsOAuthState(env, state) {
  const parts = String(state || '').split('.');

  if (parts.length !== 4 || parts[0] !== 'v2') return false;

  const issuedAt = Number(parts[1]);
  const nonce = parts[2];
  const signature = parts[3];
  const age = Date.now() - issuedAt;

  if (
    !Number.isFinite(issuedAt) ||
    !nonce ||
    !signature ||
    age < -60 * 1000 ||
    age > STREAMLABS_OAUTH_STATE_TTL_MS
  ) {
    return false;
  }

  try {
    const key = await streamlabsStateKey(env);
    const validSignature = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlDecode(signature),
      new TextEncoder().encode(`v2.${issuedAt}.${nonce}`)
    );
    if (!validSignature) return false;

    const nonceKey = streamlabsStateNonceKey(nonce);
    const storedIssuedAt = await env.RANKINGS.get(nonceKey);
    if (storedIssuedAt !== String(issuedAt)) return false;

    // Consome o state antes da troca do code. Se a troca falhar, uma nova
    // autorização deve ser iniciada em vez de reutilizar o mesmo callback.
    await env.RANKINGS.delete(nonceKey);
    return true;
  } catch {
    return false;
  }
}

async function handleAuthorize(request, url, env) {
  if (!isAdminAuthorized(request, url, env, { allowQuery: true })) {
    return cors(request, env, new Response('Não autorizado', { status: 403 }));
  }

  const authUrl = new URL(`${STREAMLABS_API}/authorize`);
  authUrl.searchParams.set('client_id', clientId(env));
  authUrl.searchParams.set('redirect_uri', env.REDIRECT_URI);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'donations.read');
  authUrl.searchParams.set('state', await createStreamlabsOAuthState(env));

  return cors(request, env, Response.redirect(authUrl.toString(), 302));
}

async function handleCallback(request, url, env) {
  const state = url.searchParams.get('state');

  if (!(await validateStreamlabsOAuthState(env, state))) {
    return cors(request, env, new Response(
      'Estado OAuth ausente, inválido ou expirado. Inicie a autorização novamente.',
      { status: 400 }
    ));
  }

  const oauthError = url.searchParams.get('error');
  if (oauthError) {
    return cors(request, env, new Response(
      'Autorização Streamlabs não concluída: ' + oauthError,
      { status: 400 }
    ));
  }

  const code = url.searchParams.get('code');

  if (!code) {
    return cors(request, env, new Response('Código ausente na URL', { status: 400 }));
  }

  const tokenRes = await fetch(`${STREAMLABS_API}/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: clientId(env),
      client_secret: clientSecret(env),
      redirect_uri: env.REDIRECT_URI,
      code
    })
  });

  const text = await tokenRes.text();

  if (!tokenRes.ok) {
    return cors(request, env, new Response('Falha:\n' + text, { status: 500 }));
  }

  let tokenData;
  try {
    tokenData = JSON.parse(text);
  } catch {
    return cors(request, env, new Response(
      'Resposta inválida da Streamlabs ao trocar o código OAuth.',
      { status: 502 }
    ));
  }

  await saveTokens(env, tokenData);

  let syncMessage = 'Sincronização executada com sucesso.';

  try {
    await syncDonations(env);
  } catch (err) {
    syncMessage = 'OAuth funcionou, mas a sincronização falhou: ' + err.message;
    await putKVIfChanged(env, 'ranking:last_error', String(err.message));
  }

  return cors(request, env, new Response(
    'Conectado!\n\n' + syncMessage,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
  ));
}

async function saveTokens(env, tokenData) {
  const expiresAt = Date.now() + (Number(tokenData.expires_in) || 3600) * 1000;
  const state = {
    accessToken: String(tokenData.access_token || '').trim(),
    refreshToken: String(tokenData.refresh_token || '').trim(),
    expiresAt
  };

  if (!state.accessToken || !state.refreshToken) {
    throw new Error('Streamlabs não retornou tokens OAuth válidos.');
  }

  await env.RANKINGS.put('tokens:streamlabs_state', JSON.stringify(state));
}

async function getStreamlabsTokenState(env) {
  const consolidated = await getJSON(env, 'tokens:streamlabs_state', null);
  if (consolidated?.accessToken && consolidated?.refreshToken) {
    return {
      accessToken: String(consolidated.accessToken),
      refreshToken: String(consolidated.refreshToken),
      expiresAt: Math.max(0, Number(consolidated.expiresAt) || 0)
    };
  }

  const [accessToken, refreshToken, expiresAtRaw] = await Promise.all([
    env.RANKINGS.get('tokens:access'),
    env.RANKINGS.get('tokens:refresh'),
    env.RANKINGS.get('tokens:expires_at')
  ]);
  if (!accessToken || !refreshToken) return null;

  const state = {
    accessToken,
    refreshToken,
    expiresAt: Math.max(0, Number(expiresAtRaw) || 0)
  };
  await env.RANKINGS.put('tokens:streamlabs_state', JSON.stringify(state));
  return state;
}

async function getValidAccessToken(env) {
  const state = await getStreamlabsTokenState(env);
  if (!state?.accessToken || !state?.refreshToken) {
    throw new Error('Streamlabs não conectado.');
  }

  if (Date.now() < state.expiresAt - 2 * 60 * 1000) {
    return state.accessToken;
  }

  const res = await fetch(`${STREAMLABS_API}/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      client_id: clientId(env),
      client_secret: clientSecret(env),
      redirect_uri: env.REDIRECT_URI,
      refresh_token: state.refreshToken
    })
  });

  if (!res.ok) throw new Error('Falha ao renovar token');
  const data = await res.json();
  await saveTokens(env, data);
  return data.access_token;
}

// ---------------------------------------------------------------------
// Sincronização de doações
// ---------------------------------------------------------------------
async function syncDonations(env) {
  const accessToken = await getValidAccessToken(env);
  const currentMonthKey = monthKey(new Date());
  const { ledger: storedLedger, migratedFromLegacy } =
    await loadRankingLedger(env, currentMonthKey);

  const lastId = storedLedger.lastId;
  const monthChanged = storedLedger.month !== currentMonthKey;
  let globalTotals = toSafeTotals(storedLedger.global);
  let monthlyTotals = monthChanged
    ? Object.create(null)
    : toSafeTotals(storedLedger.monthly);

  const newDonations = [];
  let before = null;
  let keepPaging = true;
  let pagesFetched = 0;

  while (keepPaging) {
    if (pagesFetched >= STREAMLABS_DONATION_MAX_PAGES) {
      throw new Error(
        `Paginação de doações excedeu ${STREAMLABS_DONATION_MAX_PAGES} páginas sem alcançar o último ID processado.`
      );
    }
    pagesFetched += 1;

    const apiUrl = new URL(`${STREAMLABS_API}/donations`);
    apiUrl.searchParams.set('limit', '100');
    apiUrl.searchParams.set('currency', 'BRL');

    if (before) {
      apiUrl.searchParams.set('before', before);
    }

    const res = await fetch(apiUrl.toString(), {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      }
    });

    if (!res.ok) {
      throw new Error(`Erro API: ${res.status}`);
    }

    const json = await res.json();
    const page = json.data || [];

    if (page.length === 0) break;

    for (const donation of page) {
      if (donation.donation_id <= lastId) {
        keepPaging = false;
        break;
      }

      newDonations.push(donation);
    }

    const nextBefore = page[page.length - 1].donation_id;

    if (keepPaging && page.length >= 100 && String(nextBefore) === String(before)) {
      throw new Error('Paginação de doações não avançou; cursor before repetido.');
    }

    before = nextBefore;

    if (page.length < 100) {
      keepPaging = false;
    }
  }

  const hasNewDonations = newDonations.length > 0;
  let highestId = lastId;

  if (hasNewDonations) {
    for (const donation of newDonations) {
      // donation.name é um identificador de exibição autodeclarado. Ele não
      // comprova identidade civil ou unicidade: textos iguais são agregados
      // por design do ranking e podem ter sido informados por pessoas distintas.
      const name = (donation.name || 'Anônimo').trim();
      const amount = Number(donation.amount) || 0;

      const donationDate = parseDonationDate(donation.created_at);

      globalTotals[name] = (globalTotals[name] || 0) + amount;

      if (donationDate && monthKey(donationDate) === currentMonthKey) {
        monthlyTotals[name] =
          (monthlyTotals[name] || 0) + amount;
      }

      if (donation.donation_id > highestId) {
        highestId = donation.donation_id;
      }
    }
  }

  const nextLedger = {
    version: RANKING_LEDGER_VERSION,
    lastId: highestId,
    month: currentMonthKey,
    global: globalTotals,
    monthly: monthlyTotals
  };

  // ledger:v1 é a fonte transacional do ranking. Uma única escrita por chave
  // impede que totais e lastId avancem separadamente. A migração das chaves
  // legadas também só é persistida depois que a consulta à API termina com
  // sucesso, para não transformar uma falha de rede em estado parcialmente novo.
  if (migratedFromLegacy || hasNewDonations || monthChanged) {
    await env.RANKINGS.put(
      RANKING_LEDGER_KEY,
      JSON.stringify(nextLedger)
    );
  }

  // Snapshots públicos são derivados do ledger em toda execução bem-sucedida.
  // putKVIfChanged evita writes idênticos; se uma escrita derivada falhar após
  // o commit do ledger, o próximo cron a reconstrói sem recontar doações.
  await putKVIfChanged(
    env,
    'ranking:monthly',
    JSON.stringify(getTopFive(monthlyTotals))
  );
  await putKVIfChanged(
    env,
    'ranking:allTime',
    JSON.stringify(getTopFive(globalTotals))
  );

  // Chaves anteriores permanecem como espelhos de compatibilidade durante a
  // migração/rollback. Elas não são mais fonte de verdade quando ledger:v1
  // existe e são reparadas a partir dele em cada sincronização bem-sucedida.
  await putKVIfChanged(
    env,
    'totals:global',
    JSON.stringify(globalTotals)
  );
  await putKVIfChanged(
    env,
    'totals:monthly',
    JSON.stringify(monthlyTotals)
  );
  await putKVIfChanged(env, 'state:last_donation_id', String(highestId));
  await putKVIfChanged(env, 'state:current_month', currentMonthKey);

  // Limpa um erro anterior somente quando ele realmente existe. Assim uma
  // sincronização sem novidades não gera um write extra a cada execução.
  const previousError = await env.RANKINGS.get('ranking:last_error');
  if (previousError) {
    await env.RANKINGS.put('ranking:last_error', '');
  }
}

// ---------------------------------------------------------------------
// Twitch — últimas lives (VODs)
//
// Política V47.4.5:
// - o endpoint público /twitch/videos NUNCA chama a API da Twitch;
// - o snapshot fica no KV RANKINGS por no máximo 24 h (expirationTtl);
// - conteúdo com 24 h ou mais nunca é devolvido pelo endpoint público;
// - a atualização automática passa por syncTwitchVideosIfDue(), que tenta
//   renovar após 20 h, deixando margem antes da expiração pública/KV;
// - user_id/login resolvidos via Helix ficam no KV por no máximo 24 h;
// - o App Access Token é reutilizado, mas validado periodicamente em /validate.
// ---------------------------------------------------------------------
function twitchClientId(env) {
  return (env.TWITCH_CLIENT_ID || '').trim();
}

function twitchClientSecret(env) {
  return (env.TWITCH_CLIENT_SECRET || '').trim();
}

function twitchChannelLogin(env) {
  return (env.TWITCH_CHANNEL_LOGIN || '').trim().toLowerCase();
}

function twitchVideoLimit(env) {
  const configured = Number(env.TWITCH_MAX_VIDEOS || 10);

  if (!Number.isInteger(configured)) return 10;
  return Math.max(1, Math.min(20, configured));
}

function assertTwitchConfigured(env) {
  if (!twitchClientId(env)) {
    throw new Error('TWITCH_CLIENT_ID não configurado.');
  }

  if (!twitchClientSecret(env)) {
    throw new Error('TWITCH_CLIENT_SECRET não configurado.');
  }

  if (!twitchChannelLogin(env)) {
    throw new Error('TWITCH_CHANNEL_LOGIN não configurado.');
  }
}

async function getTwitchTokenState(env) {
  const consolidated = await getJSON(env, 'twitch:app_access_token_state', null);
  if (consolidated?.token) {
    return {
      token: String(consolidated.token),
      expiresAt: Math.max(0, Number(consolidated.expiresAt) || 0),
      validatedAt: Math.max(0, Number(consolidated.validatedAt) || 0)
    };
  }

  const [token, expiresAtRaw, validatedAtRaw] = await Promise.all([
    env.RANKINGS.get('twitch:app_access_token'),
    env.RANKINGS.get('twitch:app_access_token_expires_at'),
    env.RANKINGS.get('twitch:app_access_token_validated_at')
  ]);
  if (!token) return null;

  const state = {
    token,
    expiresAt: Math.max(0, Number(expiresAtRaw) || 0),
    validatedAt: Math.max(0, Number(validatedAtRaw) || 0)
  };
  await env.RANKINGS.put('twitch:app_access_token_state', JSON.stringify(state));
  return state;
}

async function validateTwitchAppAccessToken(env, token) {
  const response = await fetch(TWITCH_OAUTH_VALIDATE_URL, {
    headers: { Authorization: `OAuth ${token}` }
  });
  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error(`Falha ao validar App Access Token da Twitch (${response.status}).`);
  }

  const data = await response.json();
  const returnedClientId = String(data?.client_id || '').trim();
  if (!returnedClientId || returnedClientId !== twitchClientId(env)) return null;

  const expiresIn = Math.max(0, Number(data?.expires_in) || 0);
  if (expiresIn * 1000 <= TWITCH_TOKEN_SAFETY_MS) return null;

  const validatedAt = Date.now();
  const state = { token, validatedAt, expiresAt: validatedAt + expiresIn * 1000 };
  await env.RANKINGS.put('twitch:app_access_token_state', JSON.stringify(state));
  return { ...state, expiresIn };
}

async function clearTwitchAppAccessToken(env) {
  await Promise.all([
    env.RANKINGS.delete('twitch:app_access_token_state'),
    env.RANKINGS.delete('twitch:app_access_token'),
    env.RANKINGS.delete('twitch:app_access_token_expires_at'),
    env.RANKINGS.delete('twitch:app_access_token_validated_at')
  ]);
}

async function getTwitchAppAccessToken(env) {
  const stored = await getTwitchTokenState(env);
  const now = Date.now();

  if (stored?.token && stored.expiresAt && now < stored.expiresAt - TWITCH_TOKEN_SAFETY_MS) {
    if (stored.validatedAt && now - stored.validatedAt < TWITCH_TOKEN_VALIDATE_INTERVAL_MS) {
      return stored.token;
    }

    const validation = await validateTwitchAppAccessToken(env, stored.token);
    if (validation) return stored.token;
    await clearTwitchAppAccessToken(env);
  }

  const body = new URLSearchParams();
  body.set('client_id', twitchClientId(env));
  body.set('client_secret', twitchClientSecret(env));
  body.set('grant_type', 'client_credentials');

  const response = await fetch(TWITCH_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Falha ao obter App Access Token da Twitch (${response.status}): ${detail}`);
  }

  const data = await response.json();
  const token = String(data.access_token || '').trim();
  if (!token) throw new Error('Twitch não retornou access_token.');

  // Tokens novos também são validados imediatamente. Depois disso, o Cron de
  // 10 minutos garante nova validação em intervalos menores que uma hora.
  const validation = await validateTwitchAppAccessToken(env, token);
  if (!validation) {
    throw new Error('App Access Token recém-emitido pela Twitch não foi validado.');
  }
  return token;
}

async function fetchTwitchHelixWithRetry(env, url, accessToken) {
  const requestWithToken = token => fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Client-Id': twitchClientId(env)
    }
  });

  let response = await requestWithToken(accessToken);
  if (response.status !== 401) return response;

  // Um 401 pode significar que o token foi revogado entre a validação e a
  // chamada Helix. Invalida o token local, emite outro e repete UMA vez.
  await clearTwitchAppAccessToken(env);
  const refreshedToken = await getTwitchAppAccessToken(env);
  response = await requestWithToken(refreshedToken);
  if (response.status === 401) await clearTwitchAppAccessToken(env);
  return response;
}

async function getTwitchUserState(env) {
  const consolidated = await getJSON(env, 'twitch:user_state', null);
  if (consolidated?.login && consolidated?.id) {
    return {
      login: String(consolidated.login).trim().toLowerCase(),
      id: String(consolidated.id).trim()
    };
  }

  const [cachedLoginRaw, cachedIdRaw] = await Promise.all([
    env.RANKINGS.get('twitch:user_login'),
    env.RANKINGS.get('twitch:user_id')
  ]);
  const login = String(cachedLoginRaw || '').trim().toLowerCase();
  const id = String(cachedIdRaw || '').trim();
  if (!login || !id) return null;

  // Não renova artificialmente o TTL das chaves V47.4.6 durante a migração.
  // Elas continuam válidas apenas pelo TTL original; quando expirarem, a
  // próxima resolução Helix grava o estado consolidado com um novo TTL de 24 h.
  return { login, id };
}

async function getTwitchUserId(env, accessToken) {
  const login = twitchChannelLogin(env);
  const cached = await getTwitchUserState(env);
  if (cached?.id && cached.login === login) return cached.id;

  const url = new URL(`${TWITCH_API}/users`);
  url.searchParams.set('login', login);
  const response = await fetchTwitchHelixWithRetry(env, url.toString(), accessToken);
  if (!response.ok) {
    throw new Error(`Falha ao resolver canal da Twitch (${response.status}).`);
  }

  const data = await response.json();
  const userId = String(data?.data?.[0]?.id || '').trim();
  if (!userId) throw new Error(`Canal da Twitch não encontrado: ${login}.`);

  await env.RANKINGS.put('twitch:user_state', JSON.stringify({ login, id: userId }), {
    expirationTtl: TWITCH_USER_CACHE_TTL_SECONDS
  });
  return userId;
}

function twitchThumbnailUrl(value) {
  return String(value || '')
    .replace(/%\{width\}/g, '320')
    .replace(/%\{height\}/g, '180')
    .trim();
}

function twitchVideoDate(createdAt) {
  const parsed = new Date(createdAt);

  if (Number.isNaN(parsed.getTime())) return '';

  return parsed.toISOString().slice(0, 10);
}

async function fetchTwitchVideos(env) {
  assertTwitchConfigured(env);

  const accessToken = await getTwitchAppAccessToken(env);
  const userId = await getTwitchUserId(env, accessToken);
  const url = new URL(`${TWITCH_API}/videos`);

  url.searchParams.set('user_id', userId);
  url.searchParams.set('type', 'archive');
  url.searchParams.set('sort', 'time');
  url.searchParams.set('first', String(twitchVideoLimit(env)));

  // A renovação normal começa após 20 horas, deixando uma margem de 4 horas
  // antes do limite público/KV de 24 horas. Em caso de falha, o endpoint
  // público nunca serve snapshot com 24 horas ou mais.
  const response = await fetchTwitchHelixWithRetry(
    env,
    url.toString(),
    accessToken
  );

  if (!response.ok) {
    throw new Error(`Falha ao consultar vídeos da Twitch (${response.status}).`);
  }

  const data = await response.json();
  const videos = Array.isArray(data?.data) ? data.data : [];

  return videos
    .map(video => ({
      id: String(video?.id || '').trim(),
      title: String(video?.title || '').trim(),
      url: String(video?.url || '').trim(),
      thumbnail: twitchThumbnailUrl(video?.thumbnail_url),
      date: twitchVideoDate(video?.created_at),
      duration: String(video?.duration || '').trim()
    }))
    .filter(video => (
      video.id &&
      video.title &&
      video.url.startsWith('https://') &&
      video.thumbnail.startsWith('https://') &&
      video.date
    ));
}

async function getTwitchRefreshState(env) {
  const updatedAt = Number(
    (await env.RANKINGS.get('twitch:updated_at')) || 0
  );
  const now = Date.now();
  const age = updatedAt ? Math.max(0, now - updatedAt) : Infinity;
  const due = !updatedAt || age >= TWITCH_REFRESH_INTERVAL_MS;
  const stale = !updatedAt || age >= TWITCH_VIDEO_STALE_AFTER_MS;

  return {
    updatedAt,
    due,
    stale,
    nextRefreshAt: updatedAt
      ? updatedAt + TWITCH_REFRESH_INTERVAL_MS
      : now,
    staleAt: updatedAt
      ? updatedAt + TWITCH_VIDEO_STALE_AFTER_MS
      : now
  };
}

async function syncTwitchVideosIfDue(env) {
  assertTwitchConfigured(env);

  const state = await getTwitchRefreshState(env);

  if (!state.due) {
    return {
      updated: false,
      reason: 'cache_fresh',
      updatedAt: state.updatedAt,
      nextRefreshAt: state.nextRefreshAt
    };
  }

  try {
    const videos = await fetchTwitchVideos(env);
    const updatedAt = Date.now();

    await env.RANKINGS.put(
      'twitch:videos',
      JSON.stringify(videos),
      { expirationTtl: TWITCH_VIDEO_CACHE_TTL_SECONDS }
    );
    await env.RANKINGS.put('twitch:updated_at', String(updatedAt));
    await putKVIfChanged(env, 'twitch:last_error', '');

    return {
      updated: true,
      videoCount: videos.length,
      updatedAt,
      nextRefreshAt: updatedAt + TWITCH_REFRESH_INTERVAL_MS
    };
  } catch (error) {
    await putKVIfChanged(env, 'twitch:last_error', String(error.message));
    throw error;
  }
}

async function handleTwitchVideos(request, env, ctx) {
  const cache = caches.default;
  const cacheKey = publicCacheKey(request, '/twitch/videos');
  const cached = await cache.match(cacheKey);
  if (cached) return cors(request, env, cached);

  const videos = await getJSON(env, 'twitch:videos', []);
  const state = await getTwitchRefreshState(env);

  if (!state.updatedAt) {
    return cors(request, env, new Response(JSON.stringify({
      platform: 'twitch', videos: [], updatedAt: null, stale: true,
      message: 'Cache da Twitch ainda não foi inicializado.'
    }), { status: 503, headers: {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'
    }}));
  }

  if (state.stale || !Array.isArray(videos) || videos.length === 0) {
    return cors(request, env, new Response(JSON.stringify({
      platform: 'twitch', videos: [], updatedAt: new Date(state.updatedAt).toISOString(), stale: true,
      message: 'Cache da Twitch expirado. Aguarde a próxima sincronização.'
    }), { status: 503, headers: {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'
    }}));
  }

  const freshSeconds = Math.max(0, Math.floor((state.nextRefreshAt - Date.now()) / 1000));
  const browserMaxAge = Math.max(60, freshSeconds);
  const edgeMaxAge = Math.max(60, Math.min(browserMaxAge, TWITCH_VIDEOS_EDGE_CACHE_MAX_SECONDS));
  const payload = JSON.stringify({
    platform: 'twitch',
    channelUrl: `https://www.twitch.tv/${twitchChannelLogin(env)}`,
    videos,
    updatedAt: new Date(state.updatedAt).toISOString(),
    refreshAfter: new Date(state.nextRefreshAt).toISOString(),
    stale: false
  });
  const response = new Response(payload, { headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': `public, max-age=${browserMaxAge}`
  }});
  const edgeResponse = new Response(payload, { headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': `public, max-age=${edgeMaxAge}`
  }});
  ctx?.waitUntil(cache.put(cacheKey, edgeResponse));
  return cors(request, env, response);
}

async function handleDebugTwitchSync(request, url, env) {
  if (!isAdminAuthorized(request, url, env)) {
    return cors(request, env, new Response('Não autorizado', { status: 403 }));
  }

  try {
    const result = await syncTwitchVideosIfDue(env);

    return cors(
      request,
      env,
      new Response(
        JSON.stringify({
          status: 'ok',
          ...result,
          updatedAt: result.updatedAt
            ? new Date(result.updatedAt).toISOString()
            : null,
          nextRefreshAt: result.nextRefreshAt
            ? new Date(result.nextRefreshAt).toISOString()
            : null
        }),
        {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store'
          }
        }
      )
    );
  } catch (error) {
    return cors(
      request,
      env,
      new Response(
        JSON.stringify({
          status: 'error',
          error: String(error.message)
        }),
        {
          status: 500,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store'
          }
        }
      )
    );
  }
}


// ---------------------------------------------------------------------
// Twitch — status ao vivo
//
// Política V47.4.7:
// - Cron recomendado a cada 10 min, com tolerância de 2 min para compensar
//   latência entre o disparo e o momento em que checkedAt é gravado;
// - grava um único snapshot no KV, com TTL de 30 minutos;
// - /twitch/live nunca consulta a Twitch e usa Cache API por 60 s para
//   reduzir leituras KV repetidas no mesmo data center;
// - se o snapshot ficar com mais de 20 minutos, a API pública retorna 503
//   e a Home mantém o Hero padrão em vez de exibir um estado possivelmente
//   incorreto.
// ---------------------------------------------------------------------
function twitchLiveThumbnailUrl(value) {
  return String(value || '')
    .replace(/\{width\}/g, '640')
    .replace(/\{height\}/g, '360')
    .trim();
}

function normalizeTwitchLiveStream(stream, checkedAt) {
  if (!stream || typeof stream !== 'object') {
    return {
      live: false,
      checkedAt
    };
  }

  return {
    live: true,
    checkedAt,
    id: String(stream.id || '').trim(),
    userId: String(stream.user_id || '').trim(),
    userLogin: String(stream.user_login || '').trim(),
    userName: String(stream.user_name || '').trim(),
    title: String(stream.title || '').trim(),
    gameName: String(stream.game_name || '').trim(),
    viewerCount: Math.max(0, Number(stream.viewer_count) || 0),
    startedAt: String(stream.started_at || '').trim(),
    thumbnail: twitchLiveThumbnailUrl(stream.thumbnail_url),
    url: ''
  };
}

async function fetchTwitchLiveStatus(env) {
  assertTwitchConfigured(env);

  const accessToken = await getTwitchAppAccessToken(env);
  const userId = await getTwitchUserId(env, accessToken);
  const url = new URL(`${TWITCH_API}/streams`);

  url.searchParams.set('user_id', userId);

  const response = await fetchTwitchHelixWithRetry(
    env,
    url.toString(),
    accessToken
  );

  if (!response.ok) {
    throw new Error(`Falha ao consultar status da Twitch (${response.status}).`);
  }

  const data = await response.json();
  const stream = Array.isArray(data?.data) ? data.data[0] : null;
  const checkedAt = Date.now();
  const normalized = normalizeTwitchLiveStream(stream, checkedAt);

  if (normalized.live) {
    normalized.url = `https://www.twitch.tv/${twitchChannelLogin(env)}`;
  }

  return normalized;
}

async function getTwitchLiveSnapshot(env) {
  return getJSON(env, 'twitch:live', null);
}

function twitchLiveSnapshotCheckedAt(snapshot) {
  return Math.max(0, Number(snapshot?.checkedAt) || 0);
}

async function syncTwitchLiveIfDue(env, options = {}) {
  assertTwitchConfigured(env);

  const current = await getTwitchLiveSnapshot(env);
  const checkedAt = twitchLiveSnapshotCheckedAt(current);
  const now = Date.now();
  const force = options.force === true;

  const refreshThreshold = Math.max(
    0,
    TWITCH_LIVE_REFRESH_INTERVAL_MS - TWITCH_LIVE_REFRESH_TOLERANCE_MS
  );

  if (!force && checkedAt && now - checkedAt < refreshThreshold) {
    return {
      updated: false,
      reason: 'cache_fresh',
      live: Boolean(current?.live),
      checkedAt,
      nextRefreshAt: checkedAt + TWITCH_LIVE_REFRESH_INTERVAL_MS
    };
  }

  try {
    const snapshot = await fetchTwitchLiveStatus(env);

    await env.RANKINGS.put(
      'twitch:live',
      JSON.stringify(snapshot),
      { expirationTtl: TWITCH_LIVE_CACHE_TTL_SECONDS }
    );

    const previousError = await env.RANKINGS.get('twitch:live_last_error');
    if (previousError) {
      await env.RANKINGS.put('twitch:live_last_error', '');
    }

    return {
      updated: true,
      live: Boolean(snapshot.live),
      checkedAt: snapshot.checkedAt,
      nextRefreshAt: snapshot.checkedAt + TWITCH_LIVE_REFRESH_INTERVAL_MS
    };
  } catch (error) {
    await putKVIfChanged(env, 'twitch:live_last_error', String(error.message));
    throw error;
  }
}

function buildTwitchLivePublicPayload(snapshot) {
  if (!snapshot?.live) {
    return {
      platform: 'twitch',
      live: false,
      checkedAt: new Date(twitchLiveSnapshotCheckedAt(snapshot)).toISOString()
    };
  }

  return {
    platform: 'twitch',
    live: true,
    checkedAt: new Date(twitchLiveSnapshotCheckedAt(snapshot)).toISOString(),
    title: String(snapshot.title || '').trim(),
    gameName: String(snapshot.gameName || '').trim(),
    viewerCount: Math.max(0, Number(snapshot.viewerCount) || 0),
    startedAt: String(snapshot.startedAt || '').trim(),
    thumbnail: String(snapshot.thumbnail || '').trim(),
    url: String(snapshot.url || '').trim()
  };
}

async function handleTwitchLive(request, env, ctx) {
  const cache = caches.default;
  const cacheKey = publicCacheKey(request, '/twitch/live');
  const cached = await cache.match(cacheKey);

  if (cached) {
    return cors(request, env, cached);
  }

  const snapshot = await getTwitchLiveSnapshot(env);
  const checkedAt = twitchLiveSnapshotCheckedAt(snapshot);
  const age = checkedAt ? Date.now() - checkedAt : Number.POSITIVE_INFINITY;

  if (!snapshot || !checkedAt || age >= TWITCH_LIVE_STALE_AFTER_MS) {
    return cors(
      request,
      env,
      new Response(
        JSON.stringify({
          platform: 'twitch',
          live: false,
          available: false,
          checkedAt: checkedAt ? new Date(checkedAt).toISOString() : null
        }),
        {
          status: 503,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store'
          }
        }
      )
    );
  }

  const response = new Response(
    JSON.stringify({
      ...buildTwitchLivePublicPayload(snapshot),
      available: true
    }),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${TWITCH_LIVE_EDGE_CACHE_SECONDS}`
      }
    }
  );

  ctx?.waitUntil(cache.put(cacheKey, response.clone()));

  return cors(request, env, response);
}

async function handleDebugTwitchLiveSync(request, url, env) {
  if (!isAdminAuthorized(request, url, env)) {
    return cors(request, env, new Response('Não autorizado', { status: 403 }));
  }

  try {
    const force = url.searchParams.get('force') === '1';
    const result = await syncTwitchLiveIfDue(env, { force });

    // Remove o cache local do data center usado pelo comando administrativo,
    // permitindo validar imediatamente o novo estado nesse mesmo ponto de presença.
    const publicUrl = new URL('/twitch/live', request.url);
    await caches.default.delete(new Request(publicUrl.toString(), { method: 'GET' }));

    return cors(
      request,
      env,
      new Response(
        JSON.stringify({
          status: 'ok',
          ...result,
          checkedAt: result.checkedAt
            ? new Date(result.checkedAt).toISOString()
            : null,
          nextRefreshAt: result.nextRefreshAt
            ? new Date(result.nextRefreshAt).toISOString()
            : null
        }),
        {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store'
          }
        }
      )
    );
  } catch (error) {
    return cors(
      request,
      env,
      new Response(
        JSON.stringify({
          status: 'error',
          message: error.message
        }),
        {
          status: 500,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store'
          }
        }
      )
    );
  }
}

// ---------------------------------------------------------------------
// Diagnóstico
// ---------------------------------------------------------------------
async function handleDebugStatus(request, url, env) {
  if (!isAdminAuthorized(request, url, env)) {
    return cors(request, env, new Response('Não autorizado', { status: 403 }));
  }

  const twitchState = await getTwitchRefreshState(env);
  const twitchVideos = await getJSON(env, 'twitch:videos', []);
  const twitchLastError = await env.RANKINGS.get('twitch:last_error');
  const twitchLive = await getTwitchLiveSnapshot(env);
  const twitchLiveCheckedAt = twitchLiveSnapshotCheckedAt(twitchLive);
  const twitchLiveLastError = await env.RANKINGS.get('twitch:live_last_error');
  const twitchTokenState = await getTwitchTokenState(env);
  const twitchTokenValidatedAt = Math.max(0, Number(twitchTokenState?.validatedAt) || 0);

  return cors(request, env, new Response(
    JSON.stringify({
      status: 'ok',
      twitch: {
        configured: Boolean(
          twitchClientId(env) &&
          twitchClientSecret(env) &&
          twitchChannelLogin(env)
        ),
        videoCount: Array.isArray(twitchVideos) ? twitchVideos.length : 0,
        updatedAt: twitchState.updatedAt
          ? new Date(twitchState.updatedAt).toISOString()
          : null,
        nextRefreshAt: twitchState.updatedAt
          ? new Date(twitchState.nextRefreshAt).toISOString()
          : null,
        refreshDue: twitchState.due,
        staleAt: twitchState.updatedAt
          ? new Date(twitchState.staleAt).toISOString()
          : null,
        stale: twitchState.stale,
        lastError: twitchLastError || null,
        tokenValidation: {
          validatedAt: twitchTokenValidatedAt
            ? new Date(twitchTokenValidatedAt).toISOString()
            : null,
          validationDue: !twitchTokenValidatedAt ||
            Date.now() - twitchTokenValidatedAt >= TWITCH_TOKEN_VALIDATE_INTERVAL_MS
        },
        liveStatus: {
          live: Boolean(twitchLive?.live),
          checkedAt: twitchLiveCheckedAt
            ? new Date(twitchLiveCheckedAt).toISOString()
            : null,
          nextRefreshAt: twitchLiveCheckedAt
            ? new Date(twitchLiveCheckedAt + TWITCH_LIVE_REFRESH_INTERVAL_MS).toISOString()
            : null,
          stale: !twitchLiveCheckedAt || Date.now() - twitchLiveCheckedAt >= TWITCH_LIVE_STALE_AFTER_MS,
          lastError: twitchLiveLastError || null
        }
      }
    }),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    }
  ));
}

async function handleDebugSync(request, url, env) {
  if (!isAdminAuthorized(request, url, env)) {
    return cors(request, env, new Response('Não autorizado', { status: 403 }));
  }

  try {
    await syncDonations(env);
    return cors(request, env, new Response(
      'Sincronização rodou com sucesso.',
      { status: 200 }
    ));
  } catch (err) {
    return cors(request, env, new Response(
      'Erro:\n' + err.message,
      { status: 500 }
    ));
  }
}

// ---------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------
// RANKING_PRIVATE_NAMES: variável de ambiente do Worker (fora do Git),
// lista separada por vírgula de identificadores de exibição que devem
// aparecer como anônimos no ranking público, inclusive por privacidade ou
// contestação de personificação. Ex.: "Fulano,Ciclano". A comparação ignora
// caixa e espaços nas extremidades; acentos continuam significativos.
// Esta lista modera a saída pública; não autentica titularidade nem altera
// os totais internos agregados sob o identificador.
function getPrivateNames(env) {
  return (env.RANKING_PRIVATE_NAMES || '')
    .split(',')
    .map(name => name.trim().toLowerCase())
    .filter(Boolean);
}

function applyRankingPrivacy(name, env) {
  const normalized = String(name || '').trim().toLowerCase();

  if (getPrivateNames(env).includes(normalized)) {
    return env.RANKING_PRIVACY_LABEL || 'Anônimo';
  }

  return name;
}

function toSafeTotals(value) {
  const totals = Object.create(null);

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return totals;
  }

  for (const [name, rawAmount] of Object.entries(value)) {
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount)) continue;
    totals[String(name)] = amount;
  }

  return totals;
}


function parseRankingLastId(value, source) {
  if (value === null || value === undefined || value === '') return 0;

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new Error(`${source} inválido`);
  }

  return parsed;
}

function normalizeLedgerTotals(value, field) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`ledger:v1 ${field} inválido`);
  }

  const totals = Object.create(null);
  for (const [name, rawAmount] of Object.entries(value)) {
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount)) {
      throw new Error(`ledger:v1 ${field} contém total inválido`);
    }
    totals[String(name)] = amount;
  }

  return totals;
}

function normalizeRankingLedger(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('ledger:v1 inválido');
  }

  if (value.version !== RANKING_LEDGER_VERSION) {
    throw new Error('ledger:v1 possui versão incompatível');
  }

  const month = String(value.month || '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error('ledger:v1 month inválido');
  }

  return {
    version: RANKING_LEDGER_VERSION,
    lastId: parseRankingLastId(value.lastId, 'ledger:v1 lastId'),
    month,
    global: normalizeLedgerTotals(value.global, 'global'),
    monthly: normalizeLedgerTotals(value.monthly, 'monthly')
  };
}

async function loadRankingLedger(env, currentMonthKey) {
  const rawLedger = await env.RANKINGS.get(RANKING_LEDGER_KEY);

  if (rawLedger) {
    return {
      ledger: normalizeRankingLedger(JSON.parse(rawLedger)),
      migratedFromLegacy: false
    };
  }

  // Migração V48.3.55: lê o estado legado somente quando ledger:v1 ainda
  // não existe. JSON inválido continua falhando fechado em vez de virar {}.
  const legacyLastId = parseRankingLastId(
    await env.RANKINGS.get('state:last_donation_id'),
    'state:last_donation_id'
  );
  const legacyMonth = await env.RANKINGS.get('state:current_month');
  const legacyGlobal = toSafeTotals(
    await getJSON(env, 'totals:global', {})
  );
  const legacyMonthly = legacyMonth === currentMonthKey
    ? toSafeTotals(await getJSON(env, 'totals:monthly', {}))
    : Object.create(null);

  return {
    ledger: {
      version: RANKING_LEDGER_VERSION,
      lastId: legacyLastId,
      month: currentMonthKey,
      global: legacyGlobal,
      monthly: legacyMonthly
    },
    migratedFromLegacy: true
  };
}

function getTopFive(totals) {
  return Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, amount]) => ({
      name,
      amount: amount.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })
    }));
}

function sanitizeRanking(items, env) {
  if (!Array.isArray(items)) return [];

  return items.map(item => ({
    ...item,
    name: applyRankingPrivacy(item && item.name, env)
  }));
}

// Aceita created_at como número ou string, em segundos ou milissegundos,
// sem depender de contagem de dígitos (que falha para 'number' em ms).
// 1e12 ms corresponde ao ano 2001, bem abaixo de qualquer valor realista
// de epoch em segundos hoje (~1,7e9), então o limiar separa as duas
// unidades com segurança.
function parseDonationDate(createdAt) {
  if (createdAt === undefined || createdAt === null || createdAt === '') {
    return new Date();
  }

  const numeric = Number(createdAt);

  if (Number.isFinite(numeric)) {
    const ms = numeric < 1e12 ? numeric * 1000 : numeric;
    const fromNumber = new Date(ms);
    if (!Number.isNaN(fromNumber.getTime())) return fromNumber;
  }

  const parsed = new Date(createdAt);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const RANKING_MONTH_TIME_ZONE = 'America/Sao_Paulo';
const RANKING_MONTH_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: RANKING_MONTH_TIME_ZONE,
  year: 'numeric',
  month: '2-digit'
});

function monthKey(date) {
  const parts = Object.fromEntries(
    RANKING_MONTH_FORMATTER.formatToParts(date).map(part => [part.type, part.value])
  );
  return `${parts.year}-${parts.month}`;
}

async function getJSON(env, key, fallback) {
  const raw = await env.RANKINGS.get(key);
  return raw ? JSON.parse(raw) : fallback;
}

async function handleRanking(request, env, ctx) {
  const cache = caches.default;
  const cacheKey = publicCacheKey(request, '/');
  const cached = await cache.match(cacheKey);
  if (cached) return cors(request, env, cached);

  const monthly = await getJSON(env, 'ranking:monthly', []);
  const allTime = await getJSON(env, 'ranking:allTime', []);
  const payload = JSON.stringify({
    monthly: sanitizeRanking(monthly, env),
    allTime: sanitizeRanking(allTime, env)
  });
  const response = new Response(payload, { headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=0, s-maxage=1800'
  }});
  const edgeResponse = new Response(payload, { headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': `public, max-age=${RANKING_EDGE_CACHE_SECONDS}`
  }});
  ctx?.waitUntil(cache.put(cacheKey, edgeResponse));
  return cors(request, env, response);
}


// ---------------------------------------------------------------------
// YouTube — status ao vivo (V48.8.0)
//
// Conformidade (YouTube API Services Terms e Developer Policies):
// - a chave (YOUTUBE_API_KEY) é segredo do Worker e vai só no header
//   x-goog-api-key; nunca chega ao navegador nem ao repositório;
// - só dados públicos do canal; nada de dados de usuários (sem OAuth);
// - o snapshot guarda título, miniatura, início e espectadores por no máximo
//   2 h (TTL do KV) e a Home sempre abre o vídeo no próprio YouTube;
// - cota (10.000/dia): playlistItems (1) + videos.list (1). Nunca search.list
//   (100 por chamada). Com uma live já conhecida, só videos.list (1).
//
// Custo no Worker:
// - 1 consulta a cada ~8 min no máximo (marcador na Cache API, sem escrita KV);
// - o KV só é gravado quando algo muda (ao vivo/offline, vídeo, título) ou como
//   sinal de vida: 10 min durante a live, 30 min fora dela.
// ---------------------------------------------------------------------
function youtubeApiKey(env) {
  return String(env.YOUTUBE_API_KEY || '').trim();
}

function youtubeChannelId(env) {
  const configured = String(env.YOUTUBE_CHANNEL_ID || '').trim();
  return /^UC[A-Za-z0-9_-]{22}$/.test(configured) ? configured : YOUTUBE_DEFAULT_CHANNEL_ID;
}

function youtubeUploadsPlaylistId(channelId) {
  return `UU${channelId.slice(2)}`;
}

async function youtubeApiGet(env, resource, params) {
  const url = new URL(`${YOUTUBE_API}/${resource}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url.toString(), {
    headers: { 'x-goog-api-key': youtubeApiKey(env) }
  });

  if (!response.ok) {
    // Só o código HTTP: o corpo da resposta nunca vai para logs ou KV.
    throw new Error(`Falha ao consultar a API do YouTube (${response.status}).`);
  }

  return response.json();
}

function normalizeYoutubeLiveVideo(video, checkedAt) {
  const id = String(video?.id || '').trim();
  const details = video?.liveStreamingDetails || {};
  const isLive =
    YOUTUBE_VIDEO_ID_PATTERN.test(id) &&
    video?.snippet?.liveBroadcastContent === 'live' &&
    Boolean(details.actualStartTime) &&
    !details.actualEndTime;

  if (!isLive) return null;

  const thumbs = video.snippet?.thumbnails || {};
  const thumbnail = String(thumbs.high?.url || thumbs.medium?.url || thumbs.default?.url || '').trim();

  return {
    live: true,
    checkedAt,
    id,
    title: String(video.snippet?.title || '').trim(),
    gameName: '',
    viewerCount: Math.max(0, Number(details.concurrentViewers) || 0),
    startedAt: String(details.actualStartTime || '').trim(),
    thumbnail: thumbnail.startsWith('https://') ? thumbnail : '',
    url: `https://www.youtube.com/watch?v=${id}`
  };
}

async function youtubeFindLive(env, ids, checkedAt) {
  const list = ids.filter((id) => YOUTUBE_VIDEO_ID_PATTERN.test(id));
  if (!list.length) return null;

  const data = await youtubeApiGet(env, 'videos', {
    part: 'snippet,liveStreamingDetails',
    id: list.join(','),
    fields: 'items(id,snippet(title,thumbnails(default,medium,high),liveBroadcastContent),liveStreamingDetails(actualStartTime,actualEndTime,concurrentViewers))'
  });

  for (const video of Array.isArray(data?.items) ? data.items : []) {
    const normalized = normalizeYoutubeLiveVideo(video, checkedAt);
    if (normalized) return normalized;
  }

  return null;
}

async function fetchYoutubeLiveStatus(env, previous) {
  const checkedAt = Date.now();

  // Caminho barato: a live já conhecida (1 unidade de cota) .
  if (previous?.live && YOUTUBE_VIDEO_ID_PATTERN.test(String(previous.id || ''))) {
    const known = await youtubeFindLive(env, [previous.id], checkedAt);
    if (known) return known;
  }

  const playlist = await youtubeApiGet(env, 'playlistItems', {
    part: 'contentDetails',
    playlistId: youtubeUploadsPlaylistId(youtubeChannelId(env)),
    maxResults: '5',
    fields: 'items(contentDetails(videoId))'
  });
  const ids = (Array.isArray(playlist?.items) ? playlist.items : [])
    .map((item) => String(item?.contentDetails?.videoId || ''));
  const found = await youtubeFindLive(env, ids, checkedAt);

  return found || { live: false, checkedAt };
}

function youtubeLiveChanged(previous, next) {
  if (!previous) return true;
  if (Boolean(previous.live) !== Boolean(next.live)) return true;
  if (!next.live) return false;
  return previous.id !== next.id || previous.title !== next.title;
}

async function syncYoutubeLiveIfDue(env, options = {}) {
  if (!youtubeApiKey(env)) {
    return { updated: false, reason: 'not_configured' };
  }

  const cache = caches.default;
  const markerKey = new Request('https://cache.kamylisumire.internal/youtube-live-checked', { method: 'GET' });
  const force = options.force === true;

  if (!force && (await cache.match(markerKey))) {
    return { updated: false, reason: 'throttled' };
  }

  const previous = await getJSON(env, YOUTUBE_LIVE_KEY, null);
  const snapshot = await fetchYoutubeLiveStatus(env, previous);

  await cache.put(
    markerKey,
    new Response('1', { headers: { 'Cache-Control': `max-age=${YOUTUBE_LIVE_THROTTLE_SECONDS}` } })
  );

  const heartbeat = snapshot.live ? YOUTUBE_LIVE_HEARTBEAT_LIVE_MS : YOUTUBE_LIVE_HEARTBEAT_IDLE_MS;
  const previousAt = Math.max(0, Number(previous?.checkedAt) || 0);
  const changed = youtubeLiveChanged(previous, snapshot);
  const due = !previousAt || snapshot.checkedAt - previousAt >= heartbeat - 60 * 1000;

  if (changed || due) {
    await env.RANKINGS.put(YOUTUBE_LIVE_KEY, JSON.stringify(snapshot), {
      expirationTtl: YOUTUBE_LIVE_CACHE_TTL_SECONDS
    });
    await putKVIfChanged(env, YOUTUBE_LIVE_ERROR_KEY, '');
  }

  return {
    updated: changed || due,
    changed,
    live: Boolean(snapshot.live),
    checkedAt: snapshot.checkedAt
  };
}

function youtubeLiveIsFresh(snapshot, now = Date.now()) {
  const checkedAt = Math.max(0, Number(snapshot?.checkedAt) || 0);
  if (!checkedAt) return false;
  const limit = snapshot.live ? YOUTUBE_LIVE_STALE_LIVE_MS : YOUTUBE_LIVE_STALE_IDLE_MS;
  return now - checkedAt < limit;
}

function buildYoutubeLivePublicState(snapshot, now = Date.now()) {
  if (!snapshot || !youtubeLiveIsFresh(snapshot, now)) {
    return { platform: 'youtube', available: false, live: false };
  }

  const checkedAt = new Date(snapshot.checkedAt).toISOString();

  if (!snapshot.live) {
    return { platform: 'youtube', available: true, live: false, checkedAt };
  }

  return {
    platform: 'youtube',
    available: true,
    live: true,
    checkedAt,
    title: String(snapshot.title || '').trim(),
    gameName: '',
    viewerCount: Math.max(0, Number(snapshot.viewerCount) || 0),
    startedAt: String(snapshot.startedAt || '').trim(),
    thumbnail: String(snapshot.thumbnail || '').trim(),
    url: String(snapshot.url || '').trim()
  };
}

function buildTwitchLivePublicState(snapshot, now = Date.now()) {
  const checkedAt = twitchLiveSnapshotCheckedAt(snapshot);
  if (!snapshot || !checkedAt || now - checkedAt >= TWITCH_LIVE_STALE_AFTER_MS) {
    return { platform: 'twitch', available: false, live: false };
  }
  return { ...buildTwitchLivePublicPayload(snapshot), available: true };
}

// Uma única chamada da Home para as duas plataformas (2 leituras KV, 60 s de
// cache na borda). Só lê snapshots: nunca consulta Twitch nem YouTube.
async function handleLiveStatus(request, env, ctx) {
  const cache = caches.default;
  const cacheKey = publicCacheKey(request, '/live/status');
  const cached = await cache.match(cacheKey);

  if (cached) {
    return cors(request, env, cached);
  }

  const [twitchSnapshot, youtubeSnapshot] = await Promise.all([
    getTwitchLiveSnapshot(env),
    getJSON(env, YOUTUBE_LIVE_KEY, null)
  ]);
  const twitch = buildTwitchLivePublicState(twitchSnapshot);
  const youtube = buildYoutubeLivePublicState(youtubeSnapshot);
  const available = twitch.available || youtube.available;

  const response = new Response(
    JSON.stringify({ available, platforms: { twitch, youtube } }),
    {
      status: available ? 200 : 503,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': available
          ? `public, max-age=${LIVE_STATUS_EDGE_CACHE_SECONDS}`
          : 'no-store'
      }
    }
  );

  if (available) {
    ctx?.waitUntil(cache.put(cacheKey, response.clone()));
  }

  return cors(request, env, response);
}

async function handleDebugYoutubeLiveSync(request, url, env) {
  if (!isAdminAuthorized(request, url, env)) {
    return cors(request, env, new Response('Não autorizado', { status: 403 }));
  }

  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  };

  try {
    const result = await syncYoutubeLiveIfDue(env, { force: url.searchParams.get('force') === '1' });
    await caches.default.delete(new Request(new URL('/live/status', request.url).toString(), { method: 'GET' }));

    return cors(request, env, new Response(
      JSON.stringify({
        status: 'ok',
        ...result,
        checkedAt: result.checkedAt ? new Date(result.checkedAt).toISOString() : null
      }),
      { headers }
    ));
  } catch (error) {
    return cors(request, env, new Response(
      JSON.stringify({ status: 'error', message: error.message }),
      { status: 500, headers }
    ));
  }
}


// ---------------------------------------------------------------------
// Aviso de live no Discord (V48.8.1)
//
// Um webhook do Discord (segredo DISCORD_LIVE_WEBHOOK_URL), sem bot.
// Uma "sessão" de live vai do primeiro momento em que qualquer plataforma fica
// ao vivo até 25 min sem nenhuma ao vivo; cada sessão gera UMA mensagem, mesmo
// que Twitch e YouTube comecem em momentos diferentes. Formato:
//   <título da live>
//   @everyone            (LIVE_NOTIFY_MENTION; vazio = sem marcação)
//   <link da Twitch>
//   <link do YouTube>    (LIVE_NOTIFY_YOUTUBE_URL)
// KV: só é gravado enquanto há live (1 escrita por rodada, TTL de 24 h).
// ---------------------------------------------------------------------
function discordLiveWebhook(env) {
  const url = String(env.DISCORD_LIVE_WEBHOOK_URL || '').trim();
  return DISCORD_WEBHOOK_PATTERN.test(url) ? url : '';
}

function liveNotifyMention(env) {
  if (env.LIVE_NOTIFY_MENTION === undefined || env.LIVE_NOTIFY_MENTION === null) return '@everyone';
  return String(env.LIVE_NOTIFY_MENTION).trim();
}

function liveNotifyAllowedMentions(mention) {
  if (mention === '@everyone' || mention === '@here') return { parse: ['everyone'] };
  const role = /^<@&(\d+)>$/.exec(mention);
  return role ? { roles: [role[1]] } : { parse: [] };
}

function liveNotifyLinks(env) {
  const login = twitchChannelLogin(env);
  const youtube = String(env.LIVE_NOTIFY_YOUTUBE_URL || '').trim();
  return {
    twitch: login ? `https://www.twitch.tv/${login}` : '',
    youtube: /^https:\/\/(?:www\.)?youtube\.com\//.test(youtube) ? youtube : LIVE_NOTIFY_DEFAULT_YOUTUBE_URL
  };
}

function buildLiveNotifyMessage(env, title) {
  const links = liveNotifyLinks(env);
  const mention = liveNotifyMention(env);
  const lines = [
    String(title || '').replace(/@/g, '@\u200b').trim() || 'Kamyli está ao vivo!',
    mention,
    links.twitch,
    links.youtube
  ].filter(Boolean);

  return {
    content: lines.join('\n').slice(0, 1900),
    allowed_mentions: liveNotifyAllowedMentions(mention)
  };
}

async function postDiscordWebhook(env, payload) {
  const webhook = discordLiveWebhook(env);
  if (!webhook) throw new Error('DISCORD_LIVE_WEBHOOK_URL ausente ou inválida.');

  const response = await fetch(`${webhook}?wait=false`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, username: 'Kamyli ao vivo' })
  });

  if (!response.ok) {
    // Só o código HTTP: o corpo e o URL do webhook (segredo) nunca vão para logs.
    throw new Error(`Falha ao avisar no Discord (${response.status}).`);
  }
}

async function notifyLiveStartIfNeeded(env) {
  if (!discordLiveWebhook(env)) return { notified: false, reason: 'not_configured' };

  const now = Date.now();
  const [twitchSnapshot, youtubeSnapshot] = await Promise.all([
    getTwitchLiveSnapshot(env),
    getJSON(env, YOUTUBE_LIVE_KEY, null)
  ]);
  const twitch = buildTwitchLivePublicState(twitchSnapshot, now);
  const youtube = buildYoutubeLivePublicState(youtubeSnapshot, now);
  const live = [twitch, youtube].filter((item) => item.available && item.live);

  if (!live.length) return { notified: false, reason: 'offline' };

  const session = await getJSON(env, LIVE_NOTIFY_SESSION_KEY, null);
  const lastLiveAt = Math.max(0, Number(session?.lastLiveAt) || 0);
  const sameSession = lastLiveAt && now - lastLiveAt < LIVE_NOTIFY_SESSION_GAP_MS;

  if (!sameSession) {
    const title = live[0].title || live[1]?.title || '';
    await postDiscordWebhook(env, buildLiveNotifyMessage(env, title));
  }

  await env.RANKINGS.put(
    LIVE_NOTIFY_SESSION_KEY,
    JSON.stringify({ startedAt: sameSession ? session.startedAt : now, lastLiveAt: now }),
    { expirationTtl: LIVE_NOTIFY_SESSION_TTL_SECONDS }
  );
  await putKVIfChanged(env, LIVE_NOTIFY_ERROR_KEY, '');

  return { notified: !sameSession, reason: sameSession ? 'same_session' : 'sent' };
}

// Teste do webhook sem marcar ninguém (GET com Bearer).
async function handleDebugLiveNotifyTest(request, url, env) {
  if (!isAdminAuthorized(request, url, env)) {
    return cors(request, env, new Response('Não autorizado', { status: 403 }));
  }

  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

  try {
    const message = buildLiveNotifyMessage(
      { ...env, LIVE_NOTIFY_MENTION: '' },
      '✅ Teste do aviso de live (mensagem de teste, sem marcação)'
    );
    await postDiscordWebhook(env, message);
    return cors(request, env, new Response(JSON.stringify({ status: 'ok' }), { headers }));
  } catch (error) {
    return cors(request, env, new Response(
      JSON.stringify({ status: 'error', message: error.message }),
      { status: 500, headers }
    ));
  }
}
