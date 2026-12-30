// Envoie la notification au téléphone. Usage : node scripts/notifier.mjs edition|essai
import { readFile } from 'node:fs/promises';
import webpush from 'web-push';
import { lireCode } from './code.mjs';
const c = lireCode();
let texte = 'Les notifications fonctionnent. Touchez pour ouvrir votre journal.';
if (process.argv[2] === 'edition') {
  const [date] = JSON.parse(await readFile(new URL('../docs/data/index.json', import.meta.url), 'utf8'));
  if (!date) { console.log('Aucune édition, rien à envoyer.'); process.exit(0); }
  texte = 'Votre édition du ' + new Date(date + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }) + ' est prête.';
}
try {
  await webpush.sendNotification(c.abonnement, JSON.stringify({ titre: 'La Gazette du matin', texte }), {
    TTL: 12 * 3600, urgency: 'high',
    vapidDetails: { subject: `https://github.com/${process.env.GITHUB_REPOSITORY || 'gazette/gazette'}`, publicKey: c.vapidPublique, privateKey: c.vapidPrivee } });
  console.log('Notification envoyée.');
} catch (e) {
  const perdu = e.statusCode === 404 || e.statusCode === 410;
  console.error(perdu ? 'ERREUR : ce téléphone n’est plus abonné. Dans l’appli : Réglages > Refaire le code des notifications.' : `ERREUR : envoi refusé (${e.statusCode ?? e.message}).`);
  process.exit(1);
}
