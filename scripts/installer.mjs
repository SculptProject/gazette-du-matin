// Écrit dans l'appli la clé publique et la clé privée protégée par le mot de passe.
import { writeFile } from 'node:fs/promises';
import { lireCode } from './code.mjs';
const { v, publique, sel, iv, tours, privee } = lireCode().cles;
await writeFile(new URL('../docs/keys.json', import.meta.url), JSON.stringify({ v, publique, sel, iv, tours, privee }) + '\n');
console.log('Clés enregistrées.');
