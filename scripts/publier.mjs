// Chiffre une édition et l'ajoute au journal.
// Usage : node scripts/publier.mjs edition.json [AAAA-MM-JJ]
import { readFile, writeFile, rm } from 'node:fs/promises';
import { chiffrer } from '../docs/coffre.js';

const GARDES = 60;
const D = new URL('../docs/', import.meta.url);
const [fichier, date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())] = process.argv.slice(2);
const stop = m => { console.error('ERREUR : ' + m); process.exit(1); };
if (!fichier) stop('indiquez le fichier de l’édition.');
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) stop('date invalide : ' + date);

const cles = JSON.parse(await readFile(new URL('keys.json', D), 'utf8'));
if (!cles?.publique) stop('l’appli n’est pas encore reliée (docs/keys.json est vide). Lancez d’abord le workflow « Installer ».');

const e = JSON.parse(await readFile(fichier, 'utf8'));
const fautes = [];
const texte = (v, ou) => { if (typeof v !== 'string' || !v.trim()) fautes.push(ou + ' : texte manquant'); };
const liste = (v, ou) => { if (v == null) return []; if (!Array.isArray(v)) { fautes.push(ou + ' : une liste est attendue'); return []; } return v; };
const sujet = (a, ou) => {
  texte(a?.titre, ou + '.titre');
  liste(a?.paragraphes, ou + '.paragraphes').forEach((p, i) => texte(p, `${ou}.paragraphes[${i}]`));
  liste(a?.points, ou + '.points').forEach((p, i) => texte(p, `${ou}.points[${i}]`));
};
sujet(e.manchette, 'manchette');
if (!e.manchette?.paragraphes?.length) fautes.push('manchette.paragraphes : vide');
liste(e.articles, 'articles').forEach((a, i) => sujet(a, `articles[${i}]`));
for (const r of ['agenda', 'lectures', 'breves', 'chiffres']) liste(e[r], r);
if (!e.carnet?.notions?.length) fautes.push('carnet.notions : vide');
liste(e.carnet?.notions, 'carnet.notions').forEach((n, i) => { for (const c of ['terme', 'definition', 'plus']) texte(n?.[c], `carnet.notions[${i}].${c}`); });
liste(e.carnet?.marches, 'carnet.marches').forEach((n, i) => { for (const c of ['titre', 'texte', 'plus']) texte(n?.[c], `carnet.marches[${i}].${c}`); });
liste(e.carnet?.questions, 'carnet.questions').forEach((n, i) => { for (const c of ['question', 'reponse']) texte(n?.[c], `carnet.questions[${i}].${c}`); });
(function urls(o, ou) {
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) {
    if ((k === 'url' || k === 'mail') && v != null && !(typeof v === 'string' && v.startsWith('https://'))) fautes.push(`${ou}.${k} : lien https attendu, ou null`);
    urls(v, `${ou}.${k}`);
  }
})(e, 'edition');
if (fautes.length) stop('édition incomplète :\n- ' + fautes.join('\n- '));

await writeFile(new URL(`data/${date}.json`, D), JSON.stringify(await chiffrer(cles.publique, e)));
const index = new URL('data/index.json', D);
const tous = [...new Set([date, ...JSON.parse(await readFile(index, 'utf8'))])].sort().reverse();
for (const vieux of tous.slice(GARDES)) await rm(new URL(`data/${vieux}.json`, D), { force: true });
await writeFile(index, JSON.stringify(tous.slice(0, GARDES)) + '\n');
console.log(`Édition du ${date} chiffrée et ajoutée.`);
