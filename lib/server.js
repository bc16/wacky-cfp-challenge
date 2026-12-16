import crypto from 'node:crypto';
import { TEAMS, GAMES, GAME_BY_ID, LOCK_AT, possibleTeams, validatePicks, scoreBracket } from './bracket.js';
import { readJson, writeJson, listJson, deleteJson } from './store.js';

function send(res, status, data, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}

function fail(res, status, message) {
  send(res, status, { error: message });
}

async function bodyJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 100000) throw new Error('Request too large');
  }
  return raw ? JSON.parse(raw) : {};
}

const cleanEmail = value => String(value || '').trim().toLowerCase();
const validEmail = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const userPath = email => `users/${sha256(email)}.json`;
const sessionPath = token => `sessions/${sha256(token)}.json`;
const bracketPath = userId => `brackets/${userId}.json`;

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 120000, 32, 'sha256').toString('base64');
}

function cookieValue(req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function isHttps(req) {
  return req.headers['x-forwarded-proto'] === 'https' || process.env.VERCEL_ENV === 'production';
}

function sessionCookie(req, token) {
  return `session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 60 * 60}${isHttps(req) ? '; Secure' : ''}`;
}

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await writeJson(sessionPath(token), {
    userId,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  });
  return token;
}

async function currentUser(req) {
  const token = cookieValue(req, 'session');
  if (!token) return null;
  const session = await readJson(sessionPath(token));
  if (!session || Date.parse(session.expiresAt) <= Date.now()) return null;
  const users = await listJson('users/');
  const user = users.find(u => u.id === session.userId);
  return user ? publicUser(user) : null;
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, isAdmin: Boolean(user.isAdmin) };
}

async function getResults() {
  return (await readJson('results/results.json')) || {};
}

async function leaderboard(results) {
  const [users, brackets] = await Promise.all([listJson('users/'), listJson('brackets/')]);
  const byUser = new Map(brackets.map(b => [b.userId, b]));
  return users.map(user => {
    const bracket = byUser.get(user.id) || { picks: {}, tiebreaker: null };
    const scored = scoreBracket(bracket.picks, results);
    return {
      id: user.id,
      name: user.name,
      score: scored.score,
      correct: scored.correct,
      picksMade: Object.keys(bracket.picks || {}).length,
      champion: bracket.picks?.final ? TEAMS[bracket.picks.final]?.name : null,
      tiebreaker: bracket.tiebreaker ?? null,
      updatedAt: bracket.updatedAt || null,
    };
  }).sort((a, b) => b.score - a.score || b.correct - a.correct || a.name.localeCompare(b.name));
}

export async function handleApi(req, res, route) {
  try {
    if (route === 'register' && req.method === 'POST') {
      const body = await bodyJson(req);
      const name = String(body.name || '').trim().slice(0, 60);
      const email = cleanEmail(body.email);
      const password = String(body.password || '');
      if (name.length < 2) return fail(res, 400, 'Enter your name.');
      if (!validEmail(email)) return fail(res, 400, 'Enter a valid email address.');
      if (password.length < 8) return fail(res, 400, 'Use a password with at least 8 characters.');
      if (process.env.INVITE_CODE && String(body.inviteCode || '') !== process.env.INVITE_CODE) {
        return fail(res, 403, 'That invite code is not correct.');
      }
      if (await readJson(userPath(email))) return fail(res, 409, 'An account with that email already exists. Log in instead.');
      const salt = crypto.randomBytes(16).toString('base64');
      const adminEmails = String(process.env.ADMIN_EMAILS || '').split(',').map(cleanEmail).filter(Boolean);
      const user = {
        id: crypto.randomUUID(),
        name,
        email,
        passwordSalt: salt,
        passwordHash: hashPassword(password, salt),
        isAdmin: adminEmails.includes(email),
        createdAt: new Date().toISOString(),
      };
      await writeJson(userPath(email), user);
      await writeJson(bracketPath(user.id), { userId: user.id, picks: {}, tiebreaker: null, updatedAt: null });
      const token = await createSession(user.id);
      return send(res, 201, { user: publicUser(user) }, { 'set-cookie': sessionCookie(req, token) });
    }

    if (route === 'login' && req.method === 'POST') {
      const body = await bodyJson(req);
      const email = cleanEmail(body.email);
      const user = await readJson(userPath(email));
      if (!user) return fail(res, 401, 'Email or password is incorrect.');
      const candidate = Buffer.from(hashPassword(String(body.password || ''), user.passwordSalt));
      const expected = Buffer.from(user.passwordHash);
      if (candidate.length !== expected.length || !crypto.timingSafeEqual(candidate, expected)) {
        return fail(res, 401, 'Email or password is incorrect.');
      }
      const token = await createSession(user.id);
      return send(res, 200, { user: publicUser(user) }, { 'set-cookie': sessionCookie(req, token) });
    }

    if (route === 'logout' && req.method === 'POST') {
      const token = cookieValue(req, 'session');
      if (token) await deleteJson(sessionPath(token));
      return send(res, 200, { ok: true }, {
        'set-cookie': `session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps(req) ? '; Secure' : ''}`,
      });
    }

    if (route === 'state' && req.method === 'GET') {
      const [user, results] = await Promise.all([currentUser(req), getResults()]);
      const bracket = user ? await readJson(bracketPath(user.id)) : null;
      return send(res, 200, {
        appName: process.env.APP_NAME || 'Playoff Bracket Challenge',
        user,
        teams: TEAMS,
        games: GAMES,
        results,
        picks: bracket?.picks || {},
        tiebreaker: bracket?.tiebreaker ?? null,
        leaderboard: await leaderboard(results),
        lockAt: new Date(LOCK_AT).toISOString(),
        locked: Date.now() >= LOCK_AT,
        inviteRequired: Boolean(process.env.INVITE_CODE),
        scoring: { firstRound: 1, quarterfinals: 2, semifinals: 4, championship: 8, total: 28 },
      });
    }

    if (route === 'picks' && req.method === 'PUT') {
      const user = await currentUser(req);
      if (!user) return fail(res, 401, 'Log in before saving picks.');
      if (Date.now() >= LOCK_AT) return fail(res, 403, 'Picks locked at the first kickoff.');
      const body = await bodyJson(req);
      const validation = validatePicks(body.picks || {});
      if (validation) return fail(res, 400, validation);
      const tiebreaker = body.tiebreaker === '' || body.tiebreaker == null ? null : Number(body.tiebreaker);
      if (tiebreaker !== null && (!Number.isInteger(tiebreaker) || tiebreaker < 0 || tiebreaker > 200)) {
        return fail(res, 400, 'Tiebreaker must be a whole number from 0 to 200.');
      }
      const bracket = { userId: user.id, picks: body.picks, tiebreaker, updatedAt: new Date().toISOString() };
      await writeJson(bracketPath(user.id), bracket);
      return send(res, 200, { ok: true, picks: bracket.picks, tiebreaker });
    }

    if (route === 'admin-result' && req.method === 'POST') {
      const user = await currentUser(req);
      if (!user?.isAdmin) return fail(res, 403, 'Admin access required.');
      const body = await bodyJson(req);
      const gameId = String(body.gameId || '');
      const winner = String(body.winnerTeamId || '');
      if (!GAME_BY_ID[gameId]) return fail(res, 400, 'Unknown game.');
      const results = await getResults();
      if (!winner) {
        delete results[gameId];
      } else {
        if (!TEAMS[winner]) return fail(res, 400, 'Unknown team.');
        if (!possibleTeams(gameId, results).includes(winner)) {
          return fail(res, 400, `${TEAMS[winner].name} cannot win that game based on the results entered so far.`);
        }
        results[gameId] = winner;
      }
      await writeJson('results/results.json', results);
      return send(res, 200, { ok: true, results });
    }

    return fail(res, 404, 'Not found.');
  } catch (err) {
    console.error(err);
    return fail(res, 500, 'Something went wrong. Please try again.');
  }
}
