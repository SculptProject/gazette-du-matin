// Lit le secret GitHub GAZETTE, collé depuis le téléphone. Ne l'affiche jamais.
export function lireCode() {
  const stop = m => { console.error('ERREUR : ' + m); process.exit(1); };
  if (!process.env.GAZETTE) stop('le secret GAZETTE n’existe pas. Créez-le dans Settings > Secrets and variables > Actions.');
  let c; try { c = JSON.parse(process.env.GAZETTE); } catch { stop('le secret GAZETTE est incomplet. Recopiez le code en entier depuis l’appli.'); }
  if (!c?.cles?.publique || !c.cles.privee || !c.abonnement?.endpoint || !c.vapidPublique || !c.vapidPrivee) stop('le secret GAZETTE est incomplet. Recopiez le code en entier depuis l’appli.');
  return c;
}
