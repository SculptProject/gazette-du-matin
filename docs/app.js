import { b64url, creerCles, ouvrirCle, dechiffrer } from './coffre.js';

const $ = i => document.getElementById(i);
let cles = null, privee = null, numeros = [], courant = null;

/* ---------- mémoire du téléphone ---------- */
const base = new Promise((ok, ko) => {
  const r = indexedDB.open('gazette', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('m');
  r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
});
const op = async (mode, f) => { const d = await base; return new Promise((ok, ko) => {
  const t = d.transaction('m', mode), r = f(t.objectStore('m')); t.oncomplete = () => ok(r.result); t.onerror = () => ko(t.error); }); };
const lire = k => op('readonly', s => s.get(k));
const garder = (k, v) => op('readwrite', s => s.put(v, k));
const oublier = k => op('readwrite', s => s.delete(k));

/* ---------- outils ---------- */
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c;
  if (x != null) e.textContent = String(x).replace(/« ?/g, '«\u00a0').replace(/ ?»/g, '\u00a0»').replace(/ ([:;!?%€$])/g, '\u00a0$1'); return e; };
const maj1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const jour = id => new Date(id + 'T12:00:00');
const longue = id => maj1(jour(id).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
const courte = id => maj1(jour(id).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }));
const aujourdhui = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const tab = x => Array.isArray(x) ? x.filter(Boolean) : [];
const json = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
const dire = (t, attente) => { $('etat').hidden = false; $('msg').textContent = t; $('etat').classList.toggle('presse', !!attente); $('maj').disabled = !!attente; };
const lien = (p, u, t) => { if (typeof u === 'string' && u.startsWith('https://')) {
  const w = el('p', 'lien'), a = el('a', '', t || 'Lire l’article d’origine'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; w.append(a); p.append(w); } };
const bouton = (c, t, f) => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };

/* ---------- le journal ---------- */
// Ouvre Claude avec une question déjà écrite sur la notion.
const versClaude = (terme, definition) => 'https://claude.ai/new?q=' + encodeURIComponent(`Je vise une carrière en finance de marché. Explique-moi en détail : « ${terme} ».${definition ? ` J'ai déjà lu ceci : ${definition}` : ''}\n\nVa plus loin : mécanisme pas à pas, exemple chiffré, formules utiles, usage en salle de marché, erreurs fréquentes et questions d'entretien possibles.`);
function article(a, tete) {
  const n = el(tete ? 'section' : 'article', tete ? 'manchette' : '');
  if (a.rubrique) n.append(el('p', 'rub', a.rubrique));
  n.append(el(tete ? 'h2' : 'h3', '', a.titre || ''));
  if (a.chapo) n.append(el('p', tete ? 'chapo' : 'texte', a.chapo));
  tab(a.paragraphes).forEach((t, i) => n.append(el('p', 'texte' + (i ? ' suite' : ''), t)));
  if (tab(a.points).length) { const l = el('ul', 'points'); tab(a.points).forEach(t => l.append(el('li', '', t))); n.append(l); }
  tab(a.liens).forEach(l => lien(n, l.url, l.texte));
  return n;
}
function rubrique(titre, rangs, rendu) {
  const s = el('section'), l = el('ul'); s.append(el('h3', '', titre));
  rangs.forEach(x => { const li = el('li'); rendu(li, x); l.append(li); }); s.append(l); return s;
}
function carnet(c) {
  const s = el('section', 'carnet');
  s.append(el('h3', '', 'Le carnet du trader'), el('p', '', 'Touchez une ligne pour l’ouvrir. Les explications vont au-delà de la newsletter et viennent de Claude.'));
  const ligne = (titre, anglais, rangs, plus, savoir) => {
    const d = el('details'), m = el('summary', '', titre), b = el('div', 'corps');
    if (anglais) m.append(' ', el('i', '', '(' + anglais + ')'));
    rangs.forEach(([t, v]) => { if (v) { const p = el('p'); if (t) p.append(el('strong', '', t + ' : ')); p.append(el('span', '', v)); b.append(p); } });
    if (plus) { const z = el('div', 'plus', plus), k = bouton('', 'Approfondir', () => { z.hidden = !z.hidden; k.textContent = z.hidden ? 'Approfondir' : 'Réduire'; }); z.hidden = true; b.append(k, z); }
    if (savoir) lien(b, versClaude(titre, savoir), 'En savoir plus avec Claude');
    d.append(m, b); s.append(d);
  };
  const bloc = (t, l, f) => { if (tab(l).length) { s.append(el('h4', '', t)); tab(l).forEach(f); } };
  bloc('Vocabulaire et notions', c.notions, n => ligne(n.terme || '', n.anglais, [['', n.definition], ['Dans l’actualité', n.actualite], ['À retenir', n.retenir]], n.plus, n.definition));
  bloc('Ce que l’actualité peut changer sur les marchés', c.marches, n => ligne(n.titre || '', '', [['', n.texte]], n.plus, n.texte));
  bloc('S’entraîner pour un entretien', c.questions, q => ligne(q.question || '', '', [['Éléments de réponse', q.reponse]]));
  return s;
}
function afficher(id, e) {
  courant = id; $('jour').textContent = longue(id);
  const u = $('une'); u.replaceChildren();
  if (e.note) u.append(el('p', 'note', e.note));
  if (e.manchette) u.append(article(e.manchette, true));
  const sujets = [], g = el('div', 'arts'), b = el('div', 'bas');
  tab(e.articles).forEach(a => { const n = article(a); sujets.push([a.titre, n]); g.append(n); });
  const bloc = (t, l, f) => { if (tab(l).length) { const s = rubrique(t, tab(l), f); sujets.push([t, s]); b.append(s); } };
  bloc('L’agenda', e.agenda, (li, x) => { li.append(el('strong', '', x.quand || ''), el('span', '', (x.quand ? ' : ' : '') + (x.quoi || ''))); lien(li, x.url, 'Lire'); });
  bloc('À lire aussi', e.lectures, (li, x) => { li.append(el('strong', '', x.titre || ''), el('div', '', x.texte || '')); lien(li, x.url, 'Lire'); });
  bloc('En bref', e.breves, (li, x) => { li.append(el('span', '', x.texte || '')); lien(li, x.url, 'Lire'); });
  tab(e.chiffres).forEach(c => { const s = el('section', 'chiffre'); s.append(el('span', '', 'Le chiffre'), el('b', '', c.valeur), el('span', '', c.legende || '')); b.append(s); });
  const c = e.carnet && carnet(e.carnet); if (c) sujets.push(['Le carnet du trader', c]);
  if (sujets.length > 2) {
    const n = el('nav', 'sommaire'), l = el('ol'); n.append(el('h3', '', 'Dans ce numéro'));
    sujets.forEach(([t, cible]) => { const li = el('li'); li.append(bouton('', t, () => cible.scrollIntoView({ block: 'start' }))); l.append(li); });
    n.append(l); u.append(n);
  }
  if (g.children.length) u.append(g);
  if (b.children.length) u.append(b);
  if (c) u.append(c);
  lien(u, e.mail, 'Lire la newsletter d’origine dans Gmail');
  archives();
}
function archives() {
  $('archives').hidden = numeros.length < 2;
  $('liste').replaceChildren(...numeros.map(id => { const b = bouton('', courte(id), () => ouvrir(id, true)); if (id === courant) b.setAttribute('aria-current', 'true'); return b; }));
}
async function ouvrir(id, haut) {
  try { afficher(id, await dechiffrer(privee, await json(`data/${id}.json`))); if (haut) scrollTo({ top: 0 }); return true; }
  catch { dire('Ce numéro ne s’ouvre pas. Vérifiez votre connexion, puis réessayez.'); return false; }
}
async function actualiser() {
  dire('On va chercher le journal', true);
  try { numeros = tab(await json('data/index.json')).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort().reverse(); }
  catch { dire('Pas de connexion. Réessayez dans un instant.'); return; }
  $('reglages').hidden = false; navigator.clearAppBadge?.()?.catch?.(() => {});
  if (!numeros.length) { $('jour').textContent = longue(aujourdhui()); const v = el('div', 'vide');
    v.append(el('h2', '', 'Le premier numéro est attendu'), el('p', '', 'Une notification vous préviendra dès sa parution.')); $('une').replaceChildren(v); dire('Aucun numéro pour l’instant.'); return; }
  if (await ouvrir(numeros[0])) dire(numeros[0] === aujourdhui() ? 'Le numéro du jour est arrivé.' : 'Voici le dernier numéro paru.');
}

/* ---------- installation ---------- */
const page = (...x) => { const a = el('section', 'accueil'); a.append(...x); $('une').replaceChildren(a); $('jour').textContent = longue(aujourdhui()); return a; };
const champ = (id, t, auto) => { const l = el('label', '', t), i = el('input'); l.htmlFor = i.id = id; i.type = 'password'; i.autocomplete = auto; return [l, i]; };
const installee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function guideInstallation() {
  const l = el('ol'); ['Ouvrez cette page dans Safari.', 'Touchez le bouton Partager (le carré avec une flèche).', 'Choisissez « Sur l’écran d’accueil », puis « Ajouter ».', 'Ouvrez La Gazette depuis sa nouvelle icône.'].forEach(t => l.append(el('li', '', t)));
  page(el('h2', '', 'Installez La Gazette'), el('p', '', 'Les notifications ne fonctionnent que si l’appli est sur l’écran d’accueil de l’iPhone.'), l, bouton('', 'Continuer dans le navigateur', () => demarrer(true)));
}

// Crée l'abonnement aux notifications. Doit partir directement d'un toucher (règle d'iOS).
async function abonner() {
  if (!('Notification' in window) || !('PushManager' in window)) throw new Error('Notifications indisponibles ici. Ouvrez l’appli depuis l’écran d’accueil (iOS 16.4 ou plus).');
  if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications refusées. Autorisez-les dans Réglages > Notifications > La Gazette, puis réessayez.');
  const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = await crypto.subtle.exportKey('raw', p.publicKey), sw = await navigator.serviceWorker.ready;
  await (await sw.pushManager.getSubscription())?.unsubscribe();
  const abonnement = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array(pub) });
  return { abonnement: abonnement.toJSON(), vapidPublique: b64url(pub), vapidPrivee: (await crypto.subtle.exportKey('jwk', p.privateKey)).d };
}

function montrerCode(code) {
  const z = el('textarea'); z.readOnly = true; z.value = code; z.setAttribute('aria-label', 'Code d’installation');
  const c = bouton('principal', 'Copier le code', async () => { try { await navigator.clipboard.writeText(code); c.textContent = 'Code copié'; } catch { z.select(); } });
  const l = el('ol'); ['Sur GitHub, ouvrez votre dépôt, puis Settings > Secrets and variables > Actions.', 'Créez ou mettez à jour le secret nommé GAZETTE, et collez-y le code.', 'Ouvrez l’onglet Actions, choisissez « Installer », puis « Run workflow ».', 'Une notification d’essai arrive sur ce téléphone. Touchez-la.'].forEach(t => l.append(el('li', '', t)));
  page(el('h2', '', 'Dernière étape'), el('p', '', 'Ce code relie votre téléphone à votre dépôt GitHub.'), c, z,
    el('p', 'faute', 'Collez-le uniquement dans le secret GitHub, jamais dans une conversation ni dans un fichier.'), l,
    bouton('', 'C’est fait, ouvrir le journal', async () => { await oublier('code'); demarrer(true); }));
}

function premiereFois() {
  const [l1, i1] = champ('mdp1', 'Mot de passe (14 caractères au moins)', 'new-password'), [l2, i2] = champ('mdp2', 'Le même, encore une fois', 'new-password'), f = el('p', 'faute'); f.setAttribute('role', 'alert');
  const b = bouton('principal', 'Activer mon journal', async () => {
    f.textContent = '';
    if (i1.value.length < 14) { f.textContent = 'Il faut au moins 14 caractères.'; return; }
    if (i1.value !== i2.value) { f.textContent = 'Les deux mots de passe sont différents.'; return; }
    b.disabled = true; b.textContent = 'Un instant…';
    try {
      const push = await abonner(), k = await creerCles(i1.value);
      await garder('privee', await ouvrirCle(k, i1.value)); await garder('publique', k.publique);
      const code = JSON.stringify({ cles: k, ...push }); await garder('code', code); montrerCode(code);
    } catch (e) { f.textContent = e.message || 'L’activation a échoué. Réessayez.'; b.disabled = false; b.textContent = 'Activer mon journal'; }
  });
  page(el('h2', '', 'Bienvenue'), el('p', '', 'Choisissez le mot de passe qui protège vos éditions. Une suite de quatre ou cinq mots sans rapport entre eux convient bien. S’il est perdu, il ne peut pas être retrouvé.'), l1, i1, l2, i2, f, b);
}

function deverrouiller() {
  const [l, i] = champ('mdp', 'Mot de passe', 'current-password'), f = el('p', 'faute'); f.setAttribute('role', 'alert');
  const b = bouton('principal', 'Ouvrir le journal', async () => {
    f.textContent = ''; b.disabled = true;
    try { privee = await ouvrirCle(cles, i.value); await garder('privee', privee); await garder('publique', cles.publique); actualiser(); }
    catch { f.textContent = 'Mot de passe incorrect.'; b.disabled = false; }
  });
  i.onkeydown = e => { if (e.key === 'Enter') b.click(); };
  page(el('h2', '', 'Votre journal est fermé à clé'), l, i, f, b);
}

async function demarrer(force) {
  $('etat').hidden = true;
  try { cles = await json('keys.json'); } catch { dire('Pas de connexion. Réessayez dans un instant.'); return; }
  const code = await lire('code');
  if (!cles) { if (code) return montrerCode(code); if (!installee() && !force) return guideInstallation(); return premiereFois(); }
  privee = await lire('publique') === cles.publique ? await lire('privee') : null;
  if (privee) { await oublier('code'); return actualiser(); }
  if (!installee() && !force) return guideInstallation();
  deverrouiller();
}

$('maj').onclick = () => privee ? actualiser() : demarrer();
$('renouveler').onclick = async () => {
  const b = $('renouveler'); b.disabled = true;
  try { montrerCode(JSON.stringify({ cles, ...await abonner() })); $('etat').hidden = true; scrollTo({ top: 0 }); } catch (e) { dire(e.message); }
  b.disabled = false;
};
navigator.serviceWorker?.register('sw.js').catch(() => {});
navigator.serviceWorker?.addEventListener('message', e => { if (e.data === 'actualiser' && privee) actualiser(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && privee && numeros[0] !== aujourdhui() && courant === (numeros[0] ?? null)) actualiser(); });
demarrer();
