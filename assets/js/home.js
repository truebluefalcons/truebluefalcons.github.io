// Team homepage: hero (team photo), record, last result and next match, season leaders,
// latest results, Instagram posts and the squad. The full tables live on /stats/.
(function () {
  'use strict';
  const S = window.TBFStats;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const short = (p) => p.first.split(' ')[0] + ' ' + p.last;
  const initials = (p) => (p.first[0] + p.last[0]).toUpperCase();
  let config, players, season, fixtures, insta;

  const load = (p) => fetch(p, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(p + ': ' + r.status); return r.json(); });
  const tName = (id) => (config.tournaments.find((t) => t.id === id) || { short: id }).short;
  const ours = (t) => config.teamAliases.some((a) => String(t || '').toLowerCase().includes(a.toLowerCase()));
  const outcome = (m) => {
    const r = m.result || '';
    if (!/won|beat/i.test(r)) return { k: '–', cls: '' };
    return ours(r.split(/ won| beat/i)[0]) ? { k: 'W', cls: 'win' } : { k: 'L', cls: 'loss' };
  };
  const fmtDate = (iso, opts) => (iso ? new Date(iso + 'T12:00:00').toLocaleDateString(undefined, opts) : 'Date unknown');

  // ------------------------------------------------------------- hero photo
  // assets/img/team.jpg (config.teamPhoto) fills the hero when it exists; otherwise the
  // navy hero with the crest stays, so a missing photo never shows a broken image.
  function heroPhoto() {
    const img = $('team-photo');
    if (!config.teamPhoto) return img.remove();
    img.onload = () => $('home-hero').classList.remove('no-photo');
    img.onerror = () => img.remove();
    img.src = config.teamPhoto;
  }

  function igUrl(handle) { return 'https://www.instagram.com/' + encodeURIComponent(handle) + '/'; }

  // ------------------------------------------------------------- record
  function renderRecord(matches) {
    let w = 0, l = 0;
    matches.forEach((m) => { const o = outcome(m).k; if (o === 'W') w++; else if (o === 'L') l++; });
    const cell = (v, k) => '<div><dt>' + k + '</dt><dd class="num">' + v + '</dd></div>';
    $('hh-record').innerHTML = cell(matches.length, 'Played') + cell(w, 'Won') + cell(l, 'Lost') +
      cell(config.tournaments.length, 'Leagues');
  }

  // ------------------------------------------------------------- last result + next match
  function upcoming() {
    const now = Date.now();
    return (fixtures || [])
      .map((f) => ({ ...f, at: new Date(f.date + 'T' + (f.time || '12:00')), opponent: ours(f.teamOne) && !ours(f.teamTwo) ? f.teamTwo : f.teamOne }))
      .filter((f) => !isNaN(f.at) && f.at.getTime() + 4 * 3600e3 > now)
      .sort((a, b) => a.at - b.at);
  }

  function topOf(m) {
    const byId = new Map(players.map((p) => [p.id, p]));
    const name = (r) => { const p = byId.get(r.playerId); return esc(p ? short(p) : r.name); };
    const bat = m.players.filter((r) => r.bat).sort((a, b) => b.bat.runs - a.bat.runs || a.bat.balls - b.bat.balls)[0];
    const bowl = m.players.filter((r) => r.bowl && r.bowl.balls).sort((a, b) => b.bowl.wickets - a.bowl.wickets || a.bowl.runs - b.bowl.runs)[0];
    return {
      bat: bat ? name(bat) + ' <b class="num">' + bat.bat.runs + (bat.bat.notOut ? '*' : '') + '</b> <span class="muted">(' + bat.bat.balls + ')</span>' : '–',
      bowl: bowl ? name(bowl) + ' <b class="num">' + bowl.bowl.wickets + '/' + bowl.bowl.runs + '</b> <span class="muted">(' + esc(bowl.bowl.overs) + ')</span>' : '–',
    };
  }

  function renderNow(matches) {
    const last = matches[matches.length - 1];
    const next = upcoming()[0];
    let html = '';
    if (last) {
      const o = outcome(last), t = topOf(last);
      html += '<article class="card now-card">' +
        '<div class="now-top"><span class="kicker">Last result</span><span class="tbadge ' + esc(last.tournament) + '">' + esc(tName(last.tournament)) + '</span></div>' +
        '<div class="now-vs"><span class="fx-out ' + o.cls + '">' + o.k + '</span><span><small>vs</small> ' + esc(last.opponent || 'Opponent') + '</span></div>' +
        '<p class="now-res ' + o.cls + '">' + esc(last.result || '') + '</p>' +
        '<p class="now-meta">' + esc(fmtDate(last.date, { weekday: 'short', day: 'numeric', month: 'short' })) + '</p>' +
        '<div class="now-perf"><div><small>Top bat</small>' + t.bat + '</div><div><small>Top bowl</small>' + t.bowl + '</div></div>' +
        '</article>';
    }
    if (next) {
      html += '<article class="card now-card next">' +
        '<div class="now-top"><span class="kicker">Next match</span><span class="tbadge ' + esc(next.tournament) + '">' + esc(tName(next.tournament)) + '</span></div>' +
        '<div class="now-date"><span class="d num">' + next.at.getDate() + '</span><span class="m">' + esc(next.at.toLocaleDateString(undefined, { month: 'short' })) +
        '<small>' + esc(next.at.toLocaleDateString(undefined, { weekday: 'long' })) + '</small></span></div>' +
        '<div class="now-vs sm"><span><small>vs</small> ' + esc(next.opponent || 'TBC') + '</span></div>' +
        '<p class="now-meta">' + esc([next.time ? (next.timeLabel ? next.timeLabel + ' ' : '') + next.at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '', next.ground].filter(Boolean).join(' · ')) + '</p>' +
        '<a class="more" href="stats/#calendar">Season calendar →</a>' +
        '</article>';
    }
    $('now-grid').innerHTML = html;
    $('now-grid').classList.toggle('solo', !last || !next);
    $('now').hidden = !html;
  }

  // ------------------------------------------------------------- leaders
  function renderLeaders() {
    const lines = [...S.aggregate(season, players, 'all').lines.values()].filter((L) => L.matches > 0);
    const runs = lines.filter((L) => L.bat.runs > 0).sort((a, b) => b.bat.runs - a.bat.runs || a.bat.balls - b.bat.balls).slice(0, 3);
    const wkts = lines.filter((L) => L.bowl.wickets > 0).sort((a, b) => b.bowl.wickets - a.bowl.wickets || a.bowl.runs - b.bowl.runs).slice(0, 3);
    const card = (title, list, val, sub) => '<article class="card hl-card"><h3>' + title + '</h3>' +
      (list.length ? '<ol>' + list.map((L, i) =>
        '<li><span class="hl-rank">' + (i + 1) + '</span><span class="hl-av" aria-hidden="true">' + initials(L.player) + '</span>' +
        '<span class="hl-name">' + esc(short(L.player)) + '<small>' + sub(L) + '</small></span><span class="hl-v num">' + val(L) + '</span></li>').join('') + '</ol>'
        : '<p class="muted">No matches yet.</p>') + '</article>';
    $('hl-grid').innerHTML =
      card('Most runs', runs, (L) => L.bat.runs, (L) => L.bat.inns + ' inns · HS ' + L.bat.hs + (L.bat.hsNotOut ? '*' : '')) +
      card('Most wickets', wkts, (L) => L.bowl.wickets, (L) => (L.bowl.best ? 'Best ' + L.bowl.best.w + '/' + L.bowl.best.r : '') + (L.bowl.econ != null ? ' · Econ ' + L.bowl.econ.toFixed(1) : ''));
  }

  // ------------------------------------------------------------- matches tabs
  // Upcoming | Results, 4 each. The Last result and Next match cards above already show the
  // newest result and the next game, so the lists start one game further along.
  const TAB_ROWS = 4;
  function renderMatchTabs(matches) {
    const coming = upcoming().slice(1, 1 + TAB_ROWS);
    const past = matches.slice().reverse().slice(1, 1 + TAB_ROWS);
    const panel = $('mt-panel');
    const up = $('tab-up'), res = $('tab-res');

    const upRows = coming.map((f) =>
      '<li class="mt-row">' +
        '<span class="mt-date"><b class="num">' + f.at.getDate() + '</b><span>' + esc(f.at.toLocaleDateString(undefined, { month: 'short' })) +
          '<small>' + esc(f.at.toLocaleDateString(undefined, { weekday: 'short' })) + '</small></span></span>' +
        '<span class="mt-main"><span class="mt-opp"><small>vs</small> ' + esc(f.opponent || 'TBC') + '</span>' +
          '<span class="mt-sub">' + esc([f.time ? (f.timeLabel ? f.timeLabel + ' ' : '') + f.at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '', f.ground].filter(Boolean).join(' · ')) + '</span></span>' +
        '<span class="tbadge ' + esc(f.tournament) + '">' + esc(tName(f.tournament)) + '</span>' +
      '</li>').join('');

    const resRows = past.map((m) => {
      const o = outcome(m), t = topOf(m);
      return '<li><a class="mt-row" href="stats/#m-' + esc(String(m.id).replace(/[^\w-]/g, '')) + '">' +
        '<span class="fx-out sm ' + o.cls + '">' + o.k + '</span>' +
        '<span class="mt-main"><span class="mt-opp"><small>vs</small> ' + esc(m.opponent || 'Opponent') + '</span>' +
          '<span class="mt-sub ' + o.cls + '">' + esc(fmtDate(m.date, { day: 'numeric', month: 'short' })) + ' · ' + esc(m.result || '') + '</span>' +
          '<span class="mt-top"><span>' + t.bat + '</span><span class="dot-sep">·</span><span>' + t.bowl + '</span></span></span>' +
        '<span class="tbadge ' + esc(m.tournament) + '">' + esc(tName(m.tournament)) + '</span>' +
      '</a></li>';
    }).join('');

    const show = (which) => {
      const isUp = which === 'up';
      up.setAttribute('aria-selected', String(isUp)); up.setAttribute('aria-pressed', String(isUp));
      res.setAttribute('aria-selected', String(!isUp)); res.setAttribute('aria-pressed', String(!isUp));
      panel.setAttribute('aria-labelledby', isUp ? 'tab-up' : 'tab-res');
      const rows = isUp ? upRows : resRows;
      panel.innerHTML = rows ? '<ul class="mt-list">' + rows + '</ul>'
        : '<p class="mt-empty muted">' + (isUp ? 'No more games scheduled yet.' : 'No earlier results yet.') + '</p>';
    };
    up.onclick = () => show('up');
    res.onclick = () => show('res');
    // arrow keys move between the two tabs
    [up, res].forEach((b) => b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const other = b === up ? res : up; other.focus(); other.click();
    }));
    show(coming.length || !past.length ? 'up' : 'res');
  }

  // ------------------------------------------------------------- instagram
  // Posts listed in data/instagram.json are drawn with Instagram's own embed script.
  // Instagram offers no public feed, so new posts are added to that file (admin page → Instagram).
  function renderInstagram() {
    const handle = (insta && insta.handle) || 'truebluefalcons07';
    ['ig-cta', 'ig-follow', 'ig-handle', 'ig-foot'].forEach((id) => { if ($(id)) $(id).href = igUrl(handle); });
    $('ig-handle').textContent = '@' + handle;
    const posts = ((insta && insta.posts) || []).filter((u) => /^https:\/\/www\.instagram\.com\/(p|reel)\/[\w-]+\/?$/.test(u)).slice(0, 6);
    const grid = $('ig-grid');
    grid.innerHTML = posts.map((u) =>
      '<div class="ig-item"><blockquote class="instagram-media" data-instgrm-permalink="' + esc(u.replace(/\/?$/, '/')) + '?utm_source=ig_embed" data-instgrm-version="14">' +
      '<a href="' + esc(u) + '" target="_blank" rel="noopener">View this post on Instagram</a></blockquote></div>').join('') +
      '<a class="card ig-profile" href="' + esc(igUrl(handle)) + '" target="_blank" rel="noopener">' +
        '<img src="assets/logo.png" alt="" width="64" height="69"><b>@' + esc(handle) + '</b>' +
        '<span class="muted">Follow the club for team photos, match days and highlights.</span><span class="btn ig">Follow on Instagram</span></a>';
    if (!posts.length) return;
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.instagram.com/embed.js';
    s.onload = () => window.instgrm && window.instgrm.Embeds.process();
    document.body.appendChild(s);
  }

  // ------------------------------------------------------------- squad
  function renderSquad() {
    const played = new Set();
    (season.matches || []).forEach((m) => m.players.forEach((r) => r.playerId && played.add(r.playerId)));
    const squad = players.filter((p) => p.tier !== 'none' || played.has(p.id))
      .sort((a, b) => (a.first + a.last).localeCompare(b.first + b.last));
    $('squad-list').innerHTML = squad.map((p) =>
      '<li><span class="sq-av" aria-hidden="true">' + initials(p) + '</span><span>' + esc(p.first + ' ' + p.last) + '</span></li>').join('');
  }

  async function boot() {
    try {
      [config, { players }, season] = await Promise.all([load('data/config.json'), load('data/players.json'), load('data/season.json')]);
    } catch (e) {
      $('now-grid').innerHTML = '<div class="card empty"><strong>Could not load the season</strong>' + esc(e.message) + '</div>';
      return;
    }
    fixtures = await load('data/fixtures.json').then((d) => d.fixtures || []).catch(() => []);
    insta = await load('data/instagram.json').catch(() => null);
    heroPhoto();
    $('hh-eyebrow').textContent = 'Cricket club · Mississauga · Season ' + config.season;
    const matches = (season.matches || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    renderRecord(matches);
    renderNow(matches);
    renderLeaders();
    renderMatchTabs(matches);
    renderInstagram();
    renderSquad();
    if (season.generatedAt) $('updated').textContent = 'Updated ' + new Date(season.generatedAt).toLocaleDateString(undefined, { dateStyle: 'medium' });
  }

  boot();
})();
