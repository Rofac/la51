/* Ed25519 (RFC 8032): sólo VERIFICAR firmas de licencia. Es la misma cuenta que ed25519_puro.py del programa de PC.
   Este archivo tiene la clave PÚBLICA: sirve para comprobar licencias pero no para fabricarlas. */
(function () {
  'use strict';
  const p = 2n ** 255n - 19n;
  const L = 2n ** 252n + 27742317777372353535851937790883648493n;
  const mod = (a, m = p) => { const r = a % m; return r >= 0n ? r : r + m; };
  const pow = (b, e, m = p) => { let r = 1n; b = mod(b, m); while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; };
  const inv = x => pow(x, p - 2n);
  const d = mod(-121665n * inv(121666n));
  const I = pow(2n, (p - 1n) / 4n);
  function xrec(y, signo) {
    const x2 = mod((y * y - 1n) * inv(d * y * y + 1n));
    let x = pow(x2, (p + 3n) / 8n);
    if (mod(x * x - x2) !== 0n) x = mod(x * I);
    if (mod(x * x - x2) !== 0n) throw new Error('punto inválido');
    if ((x & 1n) !== BigInt(signo)) x = p - x;
    return x;
  }
  const By = mod(4n * inv(5n));
  const Bx = xrec(By, 0);
  const B = [Bx, By, 1n, mod(Bx * By)];
  function suma(P, Q) {
    const A = mod((P[1] - P[0]) * (Q[1] - Q[0])), Bb = mod((P[1] + P[0]) * (Q[1] + Q[0]));
    const C = mod(2n * P[3] * Q[3] * d), D = mod(2n * P[2] * Q[2]);
    const E = Bb - A, F = D - C, G = D + C, H = Bb + A;
    return [mod(E * F), mod(G * H), mod(F * G), mod(E * H)];
  }
  function mul(s, P) { let Q = [0n, 1n, 1n, 0n]; while (s > 0n) { if (s & 1n) Q = suma(Q, P); P = suma(P, P); s >>= 1n; } return Q; }
  const igual = (P, Q) => mod(P[0] * Q[2] - Q[0] * P[2]) === 0n && mod(P[1] * Q[2] - Q[1] * P[2]) === 0n;
  const leInt = b => { let n = 0n; for (let i = b.length - 1; i >= 0; i--) n = (n << 8n) + BigInt(b[i]); return n; };
  function dec(s) {
    if (s.length !== 32) throw new Error('largo inválido');
    let y = leInt(s); const signo = Number(y >> 255n); y &= (1n << 255n) - 1n;
    if (y >= p) throw new Error('punto inválido');
    const x = xrec(y, signo);
    return [x, y, 1n, mod(x * y)];
  }
  const sha512 = async b => new Uint8Array(await crypto.subtle.digest('SHA-512', b));
  async function verificar(pub, msg, firma) {
    try {
      if (firma.length !== 64) return false;
      const A = dec(pub), R = dec(firma.slice(0, 32)), s = leInt(firma.slice(32));
      if (s >= L) return false;
      const k = mod(leInt(await sha512(new Uint8Array([...firma.slice(0, 32), ...pub, ...msg]))), L);
      return igual(mul(s, B), suma(R, mul(k, A)));
    } catch (e) { return false; }
  }
  function b32(t) {
    const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    t = t.replace(/=+$/, ''); let bits = 0, v = 0; const out = [];
    for (const c of t) { const i = AB.indexOf(c); if (i < 0) throw new Error('base32'); v = (v << 5) | i; bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
    return new Uint8Array(out);
  }
  const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const CLAVE_PUBLICA = 'djtdoL2m0O5hSBmfjDITNqEHq88qscl4Kj+x2/r6hIs=';      // la misma del programa de PC (GYM)
  window.ED25519 = {
    async verificarLicencia(texto, datos, pubPrueba) {
      let firma;
      try { firma = b32(texto.replace(/-/g, '')); } catch (e) { return false; }
      return verificar(b64(pubPrueba || CLAVE_PUBLICA), new TextEncoder().encode(datos), firma);
    },
  };
})();
