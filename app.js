/* Rift of Rivals · lógica de la página. La configuración está en index.html. */
const RANK = {eternidad_oaa:'Eternidad', celestial:'Celestial', gran_maestro:'Gran Maestro', diamante:'Diamante', platino:'Platino', oro_o_menos:'Oro o menos', sin_ranked:'Sin ranked'};
const $ = (id) => document.getElementById(id);
const show = (id, on) => $(id).classList.toggle('hide', !on);
const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
let FMT = null, FMT_DAY = null;
try {
  FMT = new Intl.DateTimeFormat('es', {weekday:'short', day:'numeric', month:'short', hour:'numeric', minute:'2-digit'});
  FMT_DAY = new Intl.DateTimeFormat('es', {day:'numeric', month:'long', year:'numeric'});
} catch (e) {}
const fdate = (d) => FMT ? FMT.format(d).toUpperCase().replace(/\./g, '') : d.toISOString();
/* Fecha con las dos zonas de la comunidad: Chile y México */
function zonas(d) {
  const f = (tz, o) => { try { return new Intl.DateTimeFormat('es', { timeZone: tz, ...o }).format(d).replace(/\./g, ''); } catch (e) { return ''; } };
  const hora = (tz) => f(tz, { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?a\s?m/i, ' AM').replace(/\s?p\s?m/i, ' PM').replace(/\s+/g, ' ').trim();
  const dia = f('America/Santiago', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase();
  let mio = ''; try { mio = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
  const otra = mio && !/Santiago|Mexico_City|Monterrey|Merida|Matamoros|Bahia_Banderas/.test(mio) ? hora(mio) + ' tu hora' : '';
  return { dia, cl: hora('America/Santiago') + ' CL', mx: hora('America/Mexico_City') + ' MX', otra };
}
const ORG_COLOR = (o) => (o && o.color) || '#FFD600';
$('backup').href = CONFIG.FORM_RESPALDO;

const sb = (window.supabase && /^https:/.test(CONFIG.SUPABASE_URL)) ? supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY) : null;
let activos = [], ev = null, user = null, profile = null, mine = null, adminRows = [];
let myOrgs = [], orgEvents = [], editing = null, newImage = null;

function err(msg) { $('msg-err').textContent = msg; show('msg-err', !!msg); }
function state(s) { ['st-loading','st-none','st-out','st-form','st-in'].forEach(id => show(id, id === s)); }
const inscribeAqui = (e) => !e.external_link;

/* ---------------- Carrusel ---------------- */
let slides = [];
function buildCarousel() {
  const box = $('carousel');
  box.innerHTML = ''; slides = [];
  if (!activos.length) { box.append(el('p', 'muted', 'No hay eventos activos esta semana. Revisa el historial más abajo.')); return; }
  activos.forEach((e, i) => {
    const sl = el('div', 'slide'); const oc = ORG_COLOR(e.organizers); sl.style.setProperty('--org', oc);
    if (e.banner_url) { const im = el('img', 'banner'); im.src = e.banner_url; im.alt = e.title + ' ' + (e.subtitle || ''); sl.append(im); }
    else sl.append(el('div', 'ph', e.title));
    const org = e.organizers || {};
    const tags = el('div', 'tags');
    tags.append(el('span', 'tag org', 'EVENTO DE ' + (org.name || '').toUpperCase()));
    if (org.twitch_url) tags.append(el('span', 'tag', org.twitch_url.replace(/^https?:\/\//, '')));
    
    const h = el('h1'); h.append((e.title || '') + ' '); if (e.subtitle) h.append(el('span', null, e.subtitle));
    const facts = el('div', 'facts');
    const d = new Date(e.starts_at);
    const z = zonas(d);
    const f1 = el('div', 'fact'); f1.append(el('b', null, z.dia), el('small', null, z.otra || 'Sábado de eventos'));
    const f0 = el('div', 'fact'); f0.append(el('b', null, z.cl + ' · ' + z.mx), el('small', null, 'Hora de Chile · Hora de México'));
    facts.append(f1, f0);
    if (e.format_label) { const f2 = el('div', 'fact'); f2.append(el('b', null, e.format_label)); facts.append(f2); }
    if (e.prize_text) { const f3 = el('div', 'fact prize'); f3.append(el('b', null, e.prize_text), el('small', null, e.prize_note || '')); facts.append(f3); }
    sl.append(tags, h);
    if (e.description) sl.append(el('p', 'desc', e.description));
    sl.append(facts);
    const row = el('div', 'cta-row');
    const b = el('a', 'btn btn-yel btn-mega', inscribeAqui(e) ? '¡INSCRÍBETE GRATIS!' : 'VER EVENTO ↗');
    if (inscribeAqui(e)) { b.href = '#box'; b.onclick = () => pick(e.id); }
    else { b.href = e.external_link; b.target = '_blank'; b.rel = 'noopener'; }
    row.append(b);
    if (inscribeAqui(e)) row.append(el('span', 'muted', 'Entras con Discord · toma 1 minuto'));
    const cd = el('p', 'muted cd'); cd.dataset.utc = e.starts_at;
    sl.append(row, cd); box.append(sl); slides.push(sl);
  });
  box.classList.toggle('solo', activos.length === 1);
  show('snav', activos.length > 1);
  tick();
}
const step = (dir) => { const box = $('carousel'); const w = slides[0]?.offsetWidth || box.clientWidth; box.scrollBy({ left: dir * (w + 16), behavior: 'smooth' }); };
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
function tick() {
  document.querySelectorAll('.cd').forEach(p => {
    const ms = new Date(p.dataset.utc) - new Date();
    if (ms <= 0) { p.textContent = '¡Ya empezó! Pasa al stream.'; return; }
    const dd = Math.floor(ms/864e5), hh = Math.floor(ms/36e5)%24, mm = Math.floor(ms/6e4)%60;
    p.textContent = 'Empieza en ' + (dd ? dd + ' d ' : '') + hh + ' h ' + mm + ' min';
  });
}
setInterval(tick, 30000);

/* ---------------- Historial ---------------- */
async function loadHistory() {
  const { data, error } = await sb.from('events').select('*, organizers(name, color)').eq('status', 'terminado').order('starts_at', { ascending: false }).limit(30);
  const box = $('hist'); box.innerHTML = '';
  if (error || !data.length) { box.append(el('p', 'muted', error ? 'No se pudo cargar el historial.' : 'Aún no hay eventos pasados.')); return; }
  data.forEach(e => {
    const c = el('article', 'card'); c.style.borderColor = ORG_COLOR(e.organizers);
    if (e.banner_url) { const im = el('img'); im.src = e.banner_url; im.alt = ''; im.loading = 'lazy'; c.append(im); }
    const inn = el('div', 'in');
    inn.append(el('h3', null, (e.title || '') + (e.subtitle ? ' ' + e.subtitle : '')));
    inn.append(el('p', 'muted', (FMT_DAY ? FMT_DAY.format(new Date(e.starts_at)) : '') + ' · Organiza ' + (e.organizers?.name || '') + (e.format_label ? ' · ' + e.format_label : '')));
    if ((e.winners || []).length || e.result_note) {
      const w = el('div', 'win', '🏆 ' + (e.result_note ? e.result_note + (e.winners?.length ? ' — ' : '') : '') + (e.winners || []).join(', '));
      inn.append(w);
    }
    if ((e.attendees || []).length) {
      const det = el('details'); det.append(el('summary', null, 'Jugaron ' + e.attendees.length + ' personas'));
      det.append(el('p', 'muted', e.attendees.join(' · ')));
      inn.append(det);
    }
    c.append(inn); box.append(c);
  });
}

/* ---------------- Inscripción ---------------- */
async function loadActive() {
  const { data, error } = await sb.from('events').select('*, organizers(name, twitch_url, color)').eq('active', true).neq('status', 'terminado').order('starts_at');
  if (error) throw error;
  activos = data || [];
  buildCarousel();
  const propios = activos.filter(inscribeAqui);
  const pk = $('picker'); pk.innerHTML = '';
  if (propios.length > 1) propios.forEach(e => { const z = zonas(new Date(e.starts_at)); const b = el('button', null, (e.organizers?.name || '') + ' · ' + z.cl + ' / ' + z.mx); b.style.setProperty('--org', ORG_COLOR(e.organizers)); b.type = 'button'; b.dataset.id = e.id; b.onclick = () => pick(e.id); pk.append(b); });
  ev = propios[0] || null;
}
async function pick(id) {
  ev = activos.find(e => e.id === id) || ev;
  [...$('picker').children].forEach(b => b.classList.toggle('on', b.dataset.id === ev?.id));
  await refresh();
}
async function loadMine() {
  mine = null;
  if (!user || !ev) return;
  const { data, error } = await sb.from('registrations').select('id').eq('event_id', ev.id).eq('profile_id', user.id);
  if (error) { err('No se pudo revisar tu inscripción.'); return; }
  mine = data[0] || null;
  if (mine) {
    $('in-msg').textContent = '¡Estás inscrito en ' + (ev.title + ' ' + (ev.subtitle || '')).trim() + '!';
    $('in-detail').textContent = 'Te avisaremos en el Discord cuando se publiquen los equipos.';
  }
}

async function refresh() {
  err('');
  const { data: { session } } = await sb.auth.getSession();
  user = session?.user || null;
  if (user) {
    const { data } = await sb.from('profiles').select('*').eq('id', user.id).single();
    profile = data;
    const meta = user.user_metadata || {};
    $('me-name').textContent = meta.custom_claims?.global_name || profile?.discord_username || 'Tú';
    if (meta.avatar_url) $('me-avatar').src = meta.avatar_url; show('me-avatar', !!meta.avatar_url);
    show('me', true);
  } else show('me', false);
  [...$('picker').children].forEach(b => b.classList.toggle('on', b.dataset.id === ev?.id));
  if (ev) { const z = zonas(new Date(ev.starts_at)); $('box-ev').textContent = (ev.title + ' ' + (ev.subtitle || '')).trim() + ' · ' + z.dia + ' · ' + z.cl + ' / ' + z.mx; }
  else $('box-ev').textContent = '';
  const oc = ORG_COLOR(ev?.organizers); $('box').style.borderColor = oc;
  $('box-org').textContent = ev ? 'ORGANIZA ' + (ev.organizers?.name || '').toUpperCase() : ''; $('box-org').style.background = oc; show('box-org', !!ev);
  await loadMine();
  if (!ev) state('st-none');
  else if (!user) state('st-out');
  else if (mine) state('st-in');
  else {
    state('st-form');
    $('who-name').textContent = profile?.rivals_name || '—';
    const v = profile?.uid_verified === true ? '✅ UID verificado' : profile?.uid_verified === false ? '❌ UID no coincide' : '⚠️ UID sin verificar';
    $('who-meta').textContent = [profile?.rivals_uid ? 'UID ' + profile.rivals_uid : '', RANK[profile?.rank_peak] || '', v].filter(Boolean).join(' · ');
  }
  if (user && !perfilCompleto()) openOnb(false);
  if (user) await loadOrg();
}

$('login').onclick = () => sb.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: location.origin + location.pathname } });
$('logout').onclick = async () => { await sb.auth.signOut(); location.reload(); };

$('st-form').onsubmit = async (e) => {
  e.preventDefault(); err('');
  if (!perfilCompleto()) { openOnb(false); return; }
  if (profile?.uid_verified !== true) {
    $('send').disabled = true; $('send').textContent = 'COMPROBANDO TU UID…';
    let estado = null;
    try { const { data } = await sb.functions.invoke('verificar-uid', { method: 'POST' }); estado = data?.estado ?? null; } catch (x) {}
    $('send').disabled = false; $('send').textContent = '¡INSCRIBIRME!';
    await refresh();
    if (estado !== true) {
      openOnb(true);
      $('onb-err').textContent = estado === false
        ? 'Tu nombre y UID no coinciden con Marvel Rivals. Corrígelos para poder inscribirte.'
        : 'No pudimos comprobar tu UID en este momento. Intenta de nuevo en unos minutos.';
      show('onb-err', true); return;
    }
  }
  $('send').disabled = true;
  const { error } = await sb.from('registrations').insert({
    event_id: ev.id, profile_id: user.id, source: 'web',
    raw_discord: profile?.discord_username || null, raw_rivals: profile.rivals_name, raw_rank: profile.rank_peak,
    can_stream: $('f-stream').checked, footage_ok: true,
  });
  $('send').disabled = false;
  if (error) err(error.code === '23505' ? 'Ya estabas inscrito.' : 'No se pudo guardar. Intenta de nuevo o usa el formulario de respaldo.');
  await refresh();
};

/* ---------------- Perfil (primera vez) ---------------- */
const perfilCompleto = () => !!(profile?.rivals_name && profile?.rivals_uid && profile?.rank_peak && profile?.rules_accepted_at);
$('p-rules-link').href = CONFIG.REGLAS || '#';
function openOnb(cancelable) {
  $('p-name').value = profile?.rivals_name || ''; $('p-uid').value = profile?.rivals_uid || ''; $('p-rank').value = profile?.rank_peak || '';
  $('p-discord').checked = !!profile?.rules_accepted_at; $('p-rules').checked = !!profile?.rules_accepted_at;
  show('onb-close', cancelable); show('onb-err', false); show('onb', true); $('p-name').focus();
}
$('edit-me').onclick = () => openOnb(true);
$('onb-close').onclick = () => show('onb', false);
$('onb-form').onsubmit = async (e) => {
  e.preventDefault();
  const name = $('p-name').value.trim(), uid = $('p-uid').value.replace(/\D/g, ''), rank = $('p-rank').value;
  const bad = (m) => { $('onb-err').textContent = m; show('onb-err', true); };
  if (!/[A-Za-zÀ-ÿ]/.test(name)) return bad('Escribe tu nombre tal como sale en el juego.');
  if (uid.length < 6) return bad('El UID son solo números (lo ves en tu perfil del juego).');
  $('onb-save').disabled = true;
  const { error } = await sb.from('profiles').update({
    rivals_name: name, rivals_uid: uid, rank_peak: rank, rank_source: 'manual', rank_updated_at: new Date().toISOString(),
    rules_accepted_at: profile?.rules_accepted_at || new Date().toISOString(), footage_ok: true,
  }).eq('id', user.id);
  if (error) { $('onb-save').disabled = false; return bad(error.code === '23505' ? 'Ese UID ya está registrado con otra cuenta de Discord. Avísale a un organizador.' : 'No se pudo guardar. Intenta de nuevo.'); }
  $('onb-save').textContent = 'COMPROBANDO TU UID…'; $('onb-save').disabled = true;
  let estado = null;
  try { const { data } = await sb.functions.invoke('verificar-uid', { method: 'POST' }); estado = data?.estado ?? null; } catch (x) { estado = null; }
  $('onb-save').textContent = 'GUARDAR Y CONTINUAR'; $('onb-save').disabled = false;
  await refresh();
  if (estado === false) { show('onb', true); return bad('No encontramos ese nombre con ese UID en Marvel Rivals. Revisa que ambos estén escritos tal cual salen en el juego.'); }
  if (estado !== true) { show('onb', true); return bad('Guardamos tus datos, pero no pudimos comprobar tu UID en este momento. Intenta de nuevo en unos minutos.'); }
  show('onb', false);
};

$('cancel').onclick = async () => {
  if (!mine) return;
  const { error } = await sb.from('registrations').delete().eq('id', mine.id);
  if (error) err('No se pudo cancelar. Avísale a un admin en el Discord.');
  await refresh();
};

/* ---------------- Panel de organizador ---------------- */
async function loadOrg() {
  const { data: links } = await sb.from('organizer_admins').select('organizer_id, organizers(name)').eq('profile_id', user.id);
  myOrgs = (links || []).map(l => ({ id: l.organizer_id, name: l.organizers?.name || '' }));
  show('org', myOrgs.length > 0);
  if (!myOrgs.length) return;
  const os = $('o-org'); const keepOrg = os.value; os.innerHTML = '';
  myOrgs.forEach(o => { const op = el('option', null, o.name); op.value = o.id; os.append(op); });
  if (keepOrg) os.value = keepOrg;
  const { data } = await sb.from('events').select('*, organizers(name, color)').order('starts_at', { ascending: false }).limit(60);
  orgEvents = data || [];
  const es = $('o-ev'); const keep = editing?.id || es.value; es.innerHTML = '';
  const nw = el('option', null, '＋ Nuevo evento'); nw.value = ''; es.append(nw);
  orgEvents.forEach(e => { const mio = esMio(e); const op = el('option', null, (e.active ? '🟢 ' : e.status === 'terminado' ? '📁 ' : '⚪ ') + '[' + (e.organizers?.name || '') + '] ' + e.title + ' ' + (e.subtitle || '') + ' · ' + new Date(e.starts_at).toLocaleDateString('es') + (mio ? '' : ' (solo ver)')); op.value = e.id; es.append(op); });
  es.value = orgEvents.some(e => e.id === keep) ? keep : (orgEvents.find(esMio)?.id || '');
  fillOrgForm();
}
const esMio = (e) => myOrgs.some(o => o.id === e.organizer_id);
function localInput(iso) { const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth()+1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); }
function fillOrgForm() {
  editing = orgEvents.find(e => e.id === $('o-ev').value) || null;
  const e = editing || {};
  newImage = null; $('o-img').value = '';
  if (e.organizer_id && ![...$('o-org').options].some(o => o.value === e.organizer_id)) { const op = el('option', null, e.organizers?.name || 'Otro'); op.value = e.organizer_id; op.dataset.tmp = '1'; $('o-org').append(op); }
  if (e.organizer_id) $('o-org').value = e.organizer_id;
  $('o-org').disabled = !!editing;
  $('o-title').value = e.title || ''; $('o-sub').value = e.subtitle || '';
  $('o-when').value = e.starts_at ? localInput(e.starts_at) : '';
  $('o-format').value = e.format || 'arcade'; $('o-flabel').value = e.format_label || '';
  $('o-prize').value = e.prize_text || ''; $('o-pnote').value = e.prize_note || '';
  $('o-link').value = e.external_link || ''; $('o-desc').value = e.description || '';
  $('o-active').checked = !!e.active; $('o-done').checked = e.status === 'terminado';
  $('o-note').value = e.result_note || '';
  $('o-prev').src = e.banner_url || ''; show('o-prev', !!e.banner_url);
  $('o-msg').textContent = '';
  const ro = !!editing && !esMio(editing);
  show('o-ro', ro);
  [...$('o-form').elements].forEach(x => { x.disabled = ro; });
  loadAdminRows();
}
$('o-ev').onchange = fillOrgForm;
$('o-img').onchange = () => { newImage = $('o-img').files[0] || null; if (newImage) { $('o-prev').src = URL.createObjectURL(newImage); show('o-prev', true); } };
$('o-done').onchange = () => { if ($('o-done').checked) $('o-active').checked = false; };
$('o-active').onchange = () => { if ($('o-active').checked) $('o-done').checked = false; };
const lines = (id) => $(id).value.split('\n').map(s => s.trim()).filter(Boolean);
const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

$('o-form').onsubmit = async (e) => {
  e.preventDefault();
  const msg = $('o-msg'); msg.textContent = 'Guardando…'; $('o-save').disabled = true;
  try {
    let banner = editing?.banner_url || null;
    if (newImage) {
      if (newImage.size > 5e6) throw new Error('La imagen pesa más de 5 MB.');
      const path = Date.now() + '-' + slugify(newImage.name.replace(/\.[^.]+$/, '')) + '.' + (newImage.name.split('.').pop() || 'jpg').toLowerCase();
      const up = await sb.storage.from('banners').upload(path, newImage, { contentType: newImage.type, upsert: false });
      if (up.error) throw up.error;
      banner = sb.storage.from('banners').getPublicUrl(path).data.publicUrl;
    }
    const when = new Date($('o-when').value);
    const row = {
      title: $('o-title').value.trim(), subtitle: $('o-sub').value.trim() || null,
      starts_at: when.toISOString(), format: $('o-format').value, format_label: $('o-flabel').value.trim() || null,
      prize_text: $('o-prize').value.trim() || null, prize_note: $('o-pnote').value.trim() || null,
      external_link: $('o-link').value.trim() || null, description: $('o-desc').value.trim() || null,
      active: $('o-active').checked, status: $('o-done').checked ? 'terminado' : 'inscripciones',
      result_note: $('o-note').value.trim() || null,
      banner_url: banner,
    };
    let res;
    if (editing) res = await sb.from('events').update(row).eq('id', editing.id).select().single();
    else {
      const { data: season } = await sb.from('seasons').select('id').order('starts_at', { ascending: false }).limit(1).maybeSingle();
      res = await sb.from('events').insert({ ...row, organizer_id: $('o-org').value, season_id: season?.id || null,
        slug: slugify(row.title + ' ' + (row.subtitle || '')) + '-' + when.toISOString().slice(0, 10),
        team_size: 4, kind: 'semanal' }).select().single();
    }
    if (res.error) throw res.error;
    editing = res.data; msg.textContent = '✅ Guardado.';
    await loadActive(); await loadHistory(); await loadOrg();
  } catch (x) { msg.textContent = '❌ ' + (x.message || 'No se pudo guardar.'); console.error(x); }
  $('o-save').disabled = false;
};

async function loadAdminRows() {
  adminRows = []; const tb = $('admin-rows'); tb.innerHTML = '';
  if (!editing) return;
  const { data, error } = await sb.rpc('admin_inscritos', { p_slug: editing.slug });
  if (error) return;
  adminRows = data;
  const ro = !esMio(editing);
  data.forEach(r => {
    const tr = el('tr');
    const falto = r.estado === 'falto';
    const paint = () => { tr.classList.toggle('row-win', !!r.ganador && r.estado !== 'falto'); tr.classList.toggle('row-out', r.estado === 'falto'); };
    const box = (checked, label, onchange, disabled) => {
      const td = el('td', 'ck'); const c = el('input'); c.type = 'checkbox'; c.checked = checked; c.disabled = ro || disabled;
      c.setAttribute('aria-label', label + ' · ' + (r.rivals || r.discord)); c.onchange = () => onchange(c); td.append(c); return { td, c };
    };
    const guardar = async (f, g) => {
      const { error } = await sb.rpc('admin_marcar', { p_reg: r.reg_id, p_falto: f, p_gano: g });
      if (error) { alert('No se pudo guardar: ' + error.message); return false; }
      r.estado = f ? 'falto' : 'asistio'; r.ganador = f ? false : g; paint(); return true;
    };
    const L = box(!falto, 'Llegó', async (c) => { F.c.checked = !c.checked; W.c.disabled = ro || !c.checked; if (!c.checked) W.c.checked = false; await guardar(!c.checked, W.c.checked); });
    const F = box(falto, 'Faltó', async (c) => { L.c.checked = !c.checked; W.c.disabled = ro || c.checked; if (c.checked) W.c.checked = false; await guardar(c.checked, W.c.checked); });
    const W = box(!!r.ganador && !falto, 'Ganó', async (c) => { await guardar(false, c.checked); }, falto);
    const ver = r.uid_verificado === true ? ' ✅' : r.uid_verificado === false ? ' ❌' : (r.uid ? ' ⚠️' : '');
    tr.append(el('td', null, String(r.orden)), L.td, F.td, W.td);
    [r.discord, r.rivals, (r.uid || '—') + ver, RANK[r.rango] || '', r.stream ? 'Sí' : ''].forEach(v => tr.append(el('td', null, v ?? '')));
    const tdl = el('td');
    if (r.lista_negra) tdl.append(el('span', 'flag ' + (/flammer|baneo|[2-9]/.test(r.lista_negra) ? 'bad' : 'warn'), r.lista_negra));
    else { tdl.textContent = 'Limpio'; tdl.style.color = 'var(--ok)'; }
    tr.append(tdl);
    paint(); tb.append(tr);
  });
}
$('csv').onclick = () => {
  const head = ['orden','llego','gano','discord','rivals','uid','uid_verificado','rango','stream','lista_negra','inscrito'];
  const rows = adminRows.map(r => [r.orden, r.estado === 'falto' ? 'no' : 'si', r.ganador ? 'si' : '', r.discord, r.rivals, r.uid || '', r.uid_verificado === true ? 'si' : r.uid_verificado === false ? 'no' : 'pendiente', RANK[r.rango] || '', r.stream ? 'si' : 'no', r.lista_negra || '', r.inscrito]);
  const csv = [head, ...rows].map(r => r.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
  const a = el('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
  a.download = (editing?.slug || 'evento') + '_inscritos.csv'; a.click();
};
$('reload').onclick = loadAdminRows;

/* ---------------- Arranque ---------------- */
if (sb) sb.auth.onAuthStateChange((evt) => { if (evt === 'SIGNED_IN' || evt === 'SIGNED_OUT') refresh(); });
(async () => {
  try {
    if (!sb) throw new Error('sin conexión');
    await loadActive(); await refresh(); loadHistory();
  } catch (e) {
    state('st-out'); $('carousel').innerHTML = '';
    err('La página no pudo conectarse. Mientras tanto, inscríbete con el formulario de respaldo (abajo).'); console.error(e);
  }
})();
