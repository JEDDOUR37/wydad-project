/* ===== Wydad live data (API-Football) ===== */
const FB = {
  key: "7ot_l_key_l7a9i9i_hna",
  base: "https://v3.football.api-sports.io",
  league: 200,    // Botola Pro (verifi-ha)
  team: 967,      // Wydad AC (verifi-ha)
  season: 2026,   // saison 2026/27
  cacheMin: 30
};
const FBD = { next: [], last: [], table: [] };

async function fbGet(path) {
  const ck = "fb_" + path;
  try {
    const c = JSON.parse(localStorage.getItem(ck) || "null");
    if (c && Date.now() - c.t < FB.cacheMin * 60000) return c.d;
  } catch (e) {}
  const res = await fetch(FB.base + path, { headers: { "x-apisports-key": FB.key } });
  if (!res.ok) throw new Error("API " + res.status);
  const json = await res.json();
  if (json.errors && Object.keys(json.errors).length) throw new Error(JSON.stringify(json.errors));
  localStorage.setItem(ck, JSON.stringify({ t: Date.now(), d: json.response }));
  return json.response;
}

const fbEsc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
const fbLocale = () => ({ en: "en-GB", fr: "fr-FR", ar: "ar-MA" }[document.documentElement.lang] || "en-GB");
const fbDate = iso => new Date(iso).toLocaleString(fbLocale(), {
  weekday: "short", day: "2-digit", month: "short",
  hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca"
});

function fbItem(m, score) {
  const h = m.teams.home, a = m.teams.away;
  const mid = score ? `${m.goals.home ?? 0} - ${m.goals.away ?? 0}` : "VS";
  return `<div class="lv-item">
    <span class="lv-date">${fbDate(m.fixture.date)}</span>
    <span class="lv-team"><img src="${h.logo}" alt="" width="22" height="22"> ${fbEsc(h.name)}</span>
    <strong class="lv-score">${mid}</strong>
    <span class="lv-team lv-away">${fbEsc(a.name)} <img src="${a.logo}" alt="" width="22" height="22"></span>
  </div>`;
}

function fbRender() {
  const $ = id => document.getElementById(id);

  if (FBD.last.length && $("resultsContainer"))
    $("resultsContainer").innerHTML = FBD.last.map(m => fbItem(m, true)).join("");

  if (FBD.next.length && $("fixturesContainer"))
    $("fixturesContainer").innerHTML = FBD.next.map(m => fbItem(m, false)).join("");

  if (FBD.table.length && $("x-st-body")) {
    $("x-st-body").innerHTML = FBD.table.map(r => `
      <tr class="${r.team.id === FB.team ? "x-me" : ""}">
        <td>${r.rank}</td>
        <td><img src="${r.team.logo}" alt="" width="20" height="20"> ${fbEsc(r.team.name)}</td>
        <td>${r.all.played}</td><td>${r.all.win}</td><td>${r.all.draw}</td><td>${r.all.lose}</td>
        <td>${r.all.goals.for}</td><td>${r.all.goals.against}</td>
        <td>${r.goalsDiff}</td><td class="x-pts">${r.points}</td>
      </tr>`).join("");
    if ($("x-st-updated")) $("x-st-updated").textContent = new Date().toLocaleString(fbLocale());
  }

  if (FBD.last.length && $("tickerText")) {
    $("tickerText").textContent = FBD.last.map(m =>
      `${m.teams.home.name} ${m.goals.home ?? 0}-${m.goals.away ?? 0} ${m.teams.away.name}`
    ).join("  •  ");
  }

  const n = FBD.next[0];
  if (n && $("mcHome")) {
    $("mcCompetition").textContent = n.league.name;
    $("mcHome").innerHTML = `<img src="${n.teams.home.logo}" alt="" width="64" height="64"><h3>${fbEsc(n.teams.home.name)}</h3>`;
    $("mcAway").innerHTML = `<img src="${n.teams.away.logo}" alt="" width="64" height="64"><h3>${fbEsc(n.teams.away.name)}</h3>`;
    $("mcDate").textContent = fbDate(n.fixture.date);
    $("mcVenue").textContent = n.fixture.venue && n.fixture.venue.name ? " · " + n.fixture.venue.name : "";
    fbCountdown(new Date(n.fixture.date).getTime());
  }
}

let fbTimer;
function fbCountdown(target) {
  clearInterval(fbTimer);
  const p = v => String(v).padStart(2, "0");
  const tick = () => {
    const d = Math.max(0, target - Date.now());
    document.getElementById("mcD").textContent = p(Math.floor(d / 864e5));
    document.getElementById("mcH").textContent = p(Math.floor(d % 864e5 / 36e5));
    document.getElementById("mcM").textContent = p(Math.floor(d % 36e5 / 6e4));
    document.getElementById("mcS").textContent = p(Math.floor(d % 6e4 / 1e3));
  };
  tick();
  fbTimer = setInterval(tick, 1000);
}

function fbShowError(msg) {
  let box = document.getElementById("fb-error");
  if (!box) {
    box = document.createElement("div");
    box.id = "fb-error";
    box.style.cssText = "position:fixed;left:10px;right:10px;bottom:10px;z-index:99999;background:#b00020;color:#fff;padding:12px 16px;border-radius:10px;font:14px/1.4 monospace;white-space:pre-wrap;max-height:40vh;overflow:auto";
    box.onclick = () => box.remove();
    document.body.appendChild(box);
  }
  box.textContent += msg + "\n";
}

async function fbLoad() {
  if (!FB.key || FB.key.includes("DKHOL")) {
    fbShowError("L key ma tbeddlatch: beddel DKHOL_KEY_DYALK_HNA f js/live-api.js");
    return;
  }
  try { FBD.next = await fbGet(`/fixtures?team=${FB.team}&next=5`); }
  catch (e) { fbShowError("next: " + e.message); }
  try { FBD.last = (await fbGet(`/fixtures?team=${FB.team}&last=5`)).reverse(); }
  catch (e) { fbShowError("last: " + e.message); }
  try {
    const r = await fbGet(`/standings?league=${FB.league}&season=${FB.season}`);
    if (!r.length) throw new Error("response khawi (league wla season ghalta)");
    FBD.table = r[0].league.standings[0];
  } catch (e) { fbShowError("table: " + e.message); }
  if (!FBD.next.length && !FBD.last.length && !FBD.table.length)
    fbShowError("Ta data ma jat mn API (chouf l messages lfo9)");
  fbRender();
}

document.addEventListener("DOMContentLoaded", () => {
  setTimeout(fbLoad, 800); // nsennou app.js o x-extras.js ykemlou
  setInterval(fbLoad, FB.cacheMin * 60000);
  document.querySelectorAll("[data-lang]").forEach(b =>
    b.addEventListener("click", () => setTimeout(fbRender, 400))
  );
});