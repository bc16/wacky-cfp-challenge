(function () {
  const config = window.WACKY_CONFIG || {};
  const LOCK_AT = Date.parse('2026-12-18T20:00:00-05:00');
  const adminEmails = (config.adminEmails || []).map(e => String(e).toLowerCase());
  const useSupabase = Boolean(config.supabaseUrl && config.supabaseAnonKey && window.supabase);
  const supabase = useSupabase ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey) : null;

  const local = {
    read(key, fallback) {
      try { return JSON.parse(localStorage.getItem('wacky:' + key)) ?? fallback; }
      catch { return fallback; }
    },
    write(key, value) { localStorage.setItem('wacky:' + key, JSON.stringify(value)); }
  };

  async function sha256(value) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function scoreBracket(picks, results) {
    let score = 0, correct = 0;
    for (const game of window.GAMES) {
      if (results[game.id] && picks?.[game.id] === results[game.id]) {
        score += game.points;
        correct++;
      }
    }
    return { score, correct };
  }

  function leaderboard(users, brackets, results) {
    const byUser = new Map(brackets.map(b => [b.userId || b.user_id, b]));
    return users.map(user => {
      const bracket = byUser.get(user.id) || { picks: {}, tiebreaker: null };
      const scored = scoreBracket(bracket.picks || {}, results);
      return {
        id: user.id,
        name: user.name,
        score: scored.score,
        correct: scored.correct,
        picksMade: Object.keys(bracket.picks || {}).length,
        champion: bracket.picks?.final ? window.TEAMS[bracket.picks.final]?.name : null,
        tiebreaker: bracket.tiebreaker ?? null
      };
    }).sort((a, b) => b.score - a.score || b.correct - a.correct || a.name.localeCompare(b.name));
  }

  async function localUser() {
    const email = local.read('session', null);
    if (!email) return null;
    const user = local.read('users', []).find(u => u.email === email);
    return user ? { id: user.id, name: user.name, email: user.email, isAdmin: adminEmails.includes(user.email) } : null;
  }

  async function supabaseUser() {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
    return {
      id: data.user.id,
      name: profile?.name || data.user.user_metadata?.name || data.user.email,
      email: data.user.email,
      isAdmin: adminEmails.includes(String(data.user.email).toLowerCase())
    };
  }

  async function ensureProfile(user, name) {
    if (!user) return;
    await supabase.from('profiles').upsert({
      id: user.id,
      name: name || user.user_metadata?.name || user.email,
      email: user.email
    });
    await supabase.from('brackets').upsert({ user_id: user.id, picks: {} }, { onConflict: 'user_id', ignoreDuplicates: true });
  }

  window.ChallengeData = {
    mode: useSupabase ? 'supabase' : 'local-demo',

    async loadState() {
      let user, users, brackets, results;
      if (useSupabase) {
        user = await supabaseUser();
        const [profilesRes, bracketsRes, resultsRes] = await Promise.all([
          supabase.from('profiles').select('*'),
          supabase.from('brackets').select('*'),
          supabase.from('results').select('*')
        ]);
        if (profilesRes.error) throw profilesRes.error;
        if (bracketsRes.error) throw bracketsRes.error;
        if (resultsRes.error) throw resultsRes.error;
        users = profilesRes.data || [];
        brackets = bracketsRes.data || [];
        results = Object.fromEntries((resultsRes.data || []).map(r => [r.game_id, r.winner_team_id]));
      } else {
        user = await localUser();
        users = local.read('users', []);
        brackets = local.read('brackets', []);
        results = local.read('results', {});
      }
      const mine = user ? brackets.find(b => (b.userId || b.user_id) === user.id) : null;
      return {
        user,
        teams: window.TEAMS,
        games: window.GAMES,
        results,
        picks: mine?.picks || {},
        tiebreaker: mine?.tiebreaker ?? null,
        leaderboard: leaderboard(users, brackets, results),
        lockAt: new Date(LOCK_AT).toISOString(),
        locked: Date.now() >= LOCK_AT,
        inviteRequired: Boolean(config.inviteCode),
        backendMode: this.mode
      };
    },

    async register({ name, email, password, inviteCode }) {
      email = String(email || '').trim().toLowerCase();
      if (config.inviteCode && inviteCode !== config.inviteCode) throw new Error('That invite code is not correct.');
      if (useSupabase) {
        const { data, error } = await supabase.auth.signUp({
          email, password, options: { data: { name } }
        });
        if (error) throw error;
        if (data.user) await ensureProfile(data.user, name);
        if (!data.session) throw new Error('Account created. Check your email to confirm it, then log in.');
        return;
      }
      const users = local.read('users', []);
      if (users.some(u => u.email === email)) throw new Error('An account with that email already exists. Log in instead.');
      const user = { id: crypto.randomUUID(), name, email, passwordHash: await sha256(email + ':' + password) };
      users.push(user);
      local.write('users', users);
      local.write('session', email);
    },

    async login({ email, password }) {
      email = String(email || '').trim().toLowerCase();
      if (useSupabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await ensureProfile(data.user);
        return;
      }
      const user = local.read('users', []).find(u => u.email === email);
      if (!user || user.passwordHash !== await sha256(email + ':' + password)) {
        throw new Error('Email or password is incorrect.');
      }
      local.write('session', email);
    },

    async logout() {
      if (useSupabase) await supabase.auth.signOut();
      else localStorage.removeItem('wacky:session');
    },

    async savePicks(picks, tiebreaker) {
      if (Date.now() >= LOCK_AT) throw new Error('Picks locked at the first kickoff.');
      const value = tiebreaker === '' || tiebreaker == null ? null : Number(tiebreaker);
      if (useSupabase) {
        const user = await supabaseUser();
        if (!user) throw new Error('Log in before saving picks.');
        const { error } = await supabase.from('brackets').upsert({
          user_id: user.id, picks, tiebreaker: value, updated_at: new Date().toISOString()
        });
        if (error) throw error;
        return;
      }
      const user = await localUser();
      if (!user) throw new Error('Log in before saving picks.');
      const brackets = local.read('brackets', []).filter(b => b.userId !== user.id);
      brackets.push({ userId: user.id, picks, tiebreaker: value, updatedAt: new Date().toISOString() });
      local.write('brackets', brackets);
    },

    async saveResult(gameId, winnerTeamId) {
      if (useSupabase) {
        if (!winnerTeamId) {
          const { error } = await supabase.from('results').delete().eq('game_id', gameId);
          if (error) throw error;
        } else {
          const { error } = await supabase.from('results').upsert({ game_id: gameId, winner_team_id: winnerTeamId });
          if (error) throw error;
        }
        return;
      }
      const results = local.read('results', {});
      if (winnerTeamId) results[gameId] = winnerTeamId;
      else delete results[gameId];
      local.write('results', results);
    }
  };
})();
