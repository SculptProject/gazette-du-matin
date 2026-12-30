# La Gazette du matin

Un journal personnel au style rétro, installable sur iPhone. Chaque matin, Claude compose une édition en français à partir de la newsletter FirstFT reçue par mail ; le site se met à jour et le téléphone reçoit une notification.

## Installation

1. **Activer le site** : `Settings > Pages > Source : GitHub Actions`, puis `Actions > Publier > Run workflow`.
2. **Installer l'appli** : ouvrir l'adresse du site dans Safari, puis `Partager > Sur l'écran d'accueil`.
3. **Activer** : ouvrir La Gazette depuis son icône, choisir un mot de passe, accepter les notifications et copier le code.
4. **Relier** : créer le secret `GAZETTE` dans `Settings > Secrets and variables > Actions` et y coller le code.
5. **Vérifier** : `Actions > Installer > Run workflow`. Une notification d'essai arrive.

## Fonctionnement

| Élément | Rôle |
| --- | --- |
| `docs/` | L'appli, publiée par GitHub Pages |
| `docs/data/` | Les 60 dernières éditions, chiffrées |
| `docs/keys.json` | La clé publique, et la clé de lecture protégée par le mot de passe |
| `scripts/publier.mjs` | Contrôle et chiffre une édition |
| `scripts/notifier.mjs` | Envoie la notification |
| `REDACTION.md` | Les consignes de rédaction |

## Confidentialité

Le dépôt est public, mais les éditions sont chiffrées (AES-256-GCM, clé enveloppée en RSA-3072) : on ne voit que leur date. La clé de lecture n'est protégée que par le mot de passe (PBKDF2, 600 000 tours) : choisissez-le long. Le code d'installation ne doit aller que dans le secret `GAZETTE`.

## En cas de problème

- **Plus de notifications** : dans l'appli, `Réglages > Refaire le code des notifications`, puis mettre à jour le secret `GAZETTE`.
- **Mot de passe perdu** : remplacer le contenu de `docs/keys.json` par `null`, supprimer et réinstaller l'appli, puis reprendre à l'étape 3. Les anciennes éditions restent illisibles.

Polices : UnifrakturCook, Old Standard TT et Playfair Display (licence SIL OFL, dans `docs/fonts/`).
