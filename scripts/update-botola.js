const fs = require('fs');

async function api(path) {
  const r = await fetch('https://soccer.highlightly.net' + path, {
    headers: { 'x-rapidapi-key': process.env.HIGHLIGHTLY_API_KEY }
  });
  if (!r.ok) throw new Error(r.status + ' ' + await r.text());
  return r.json();
}

const isWydad = n => {
  const s = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return /wydad|widad/i.test(s) && !/temara|fes/i.test(s);
};
const name = n => isWydad(n) ? 'Wydad' : n;
const round = r => Number(String(r).match(/\d+$/)?.[0]) || null;
const day = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' });
const save = (file, data) =>
  fs.writeFileSync('data/' + file, JSON.stringify(data, null, 2) + '\n');

(async () => {
  const leagues = (await api('/leagues?countryCode=MA')).data;
  const league = leagues.find(l => /^botola( pro)?( 1)?$/i.test(l.name));
  if (!league) throw new Error('Leagues: ' + leagues.map(l => l.name).join(', '));
  const q = `leagueId=${league.id}&season=2026`;

  let all = [], offset = 0, total = 1;
  while (offset < total && offset < 500) {
    const page = await api(`/matches?${q}&limit=100&offset=${offset}`);
    all.push(...page.data);
    total = page.pagination.totalCount;
    offset += 100;
  }
  const table = (await api(`/standings?${q}`)).groups[0]?.standings || [];

  const mine = all
    .filter(m => isWydad(m.homeTeam.name) || isWydad(m.awayTeam.name))
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  if (!table.length || !mine.length) throw new Error('Data khawya');

  const results = mine
    .filter(m => /^(Finished|Awarded)/.test(m.state.description) && m.state.score.current)
    .slice(-5).reverse()
    .map(m => {
      const [h, a] = m.state.score.current.split('-').map(Number);
      const diff = isWydad(m.homeTeam.name) ? h - a : a - h;
      return {
        round: round(m.round), home: name(m.homeTeam.name), away: name(m.awayTeam.name),
        score: `${h} – ${a}`, result: diff > 0 ? 'win' : diff < 0 ? 'loss' : 'draw',
        comp: 'Botola Pro', date: day(m.date)
      };
    });

  const fixtures = mine
    .filter(m => ['Not started', 'To be announced', 'Postponed'].includes(m.state.description)
      && new Date(m.date) > new Date())
    .slice(0, 5)
    .map(m => ({
      home: name(m.homeTeam.name), away: name(m.awayTeam.name),
      competition: 'Botola Pro', round: round(m.round), dateISO: m.date
    }));

  const rows = table.map(s => ({
    pos: s.position, team: isWydad(s.team.name) ? 'Wydad Casablanca' : s.team.name,
    p: s.total.games, w: s.total.wins, d: s.total.draws, l: s.total.loses,
    gf: s.total.scoredGoals, ga: s.total.receivedGoals, pts: s.points
  })).sort((a, b) => a.pos - b.pos);

  if (results.length) save('results.json', results);
  save('fixtures.json', fixtures);

  let old = {};
  try { old = JSON.parse(fs.readFileSync('data/standings.json', 'utf8')); } catch {}
  if (JSON.stringify(old.table) !== JSON.stringify(rows))
    save('standings.json', { updated: day(Date.now()), source: 'Highlightly', table: rows });
})().catch(e => { console.error(e.message); process.exit(1); });
