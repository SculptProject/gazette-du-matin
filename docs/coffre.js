// Chiffrement : utilisé par l'appli (navigateur) et par les scripts (Node).
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };
const S = globalThis.crypto.subtle;
export const b64 = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); };
export const de64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
export const b64url = b => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hasard = n => crypto.getRandomValues(new Uint8Array(n));

async function cleMotDePasse(mdp, sel, tours) {
  const k = await S.importKey('raw', new TextEncoder().encode(mdp.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: tours }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// Clé publique (pour écrire) + clé privée enfermée sous le mot de passe (pour lire).
export async function creerCles(mdp) {
  const p = await S.generateKey({ ...RSA, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt']);
  const sel = hasard(16), iv = hasard(12), tours = 600000;
  const prive = await S.exportKey('pkcs8', p.privateKey);
  const cadenas = await S.encrypt({ name: 'AES-GCM', iv }, await cleMotDePasse(mdp, sel, tours), prive);
  return { v: 1, publique: b64(await S.exportKey('spki', p.publicKey)), sel: b64(sel), iv: b64(iv), tours, privee: b64(cadenas) };
}

// Rend une clé de lecture non exportable ; échoue si le mot de passe est faux.
export async function ouvrirCle(cles, mdp) {
  const k = await cleMotDePasse(mdp, de64(cles.sel), cles.tours);
  const prive = await S.decrypt({ name: 'AES-GCM', iv: de64(cles.iv) }, k, de64(cles.privee));
  return S.importKey('pkcs8', prive, RSA, false, ['decrypt']);
}

export async function chiffrer(publique, objet) {
  const pub = await S.importKey('spki', de64(publique), RSA, false, ['encrypt']);
  const brute = hasard(32), iv = hasard(12);
  const k = await S.importKey('raw', brute, 'AES-GCM', false, ['encrypt']);
  const d = await S.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(objet)));
  return { v: 1, k: b64(await S.encrypt(RSA, pub, brute)), iv: b64(iv), d: b64(d) };
}

export async function dechiffrer(privee, c) {
  const brute = await S.decrypt(RSA, privee, de64(c.k));
  const k = await S.importKey('raw', brute, 'AES-GCM', false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await S.decrypt({ name: 'AES-GCM', iv: de64(c.iv) }, k, de64(c.d))));
}
