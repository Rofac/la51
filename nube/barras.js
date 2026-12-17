/* Código de barras Code 128 en SVG (traducción de barras.py). Lo lee cualquier lector USB. */
(function () {
  const P = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 ' +
    '223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 ' +
    '112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 ' +
    '311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 ' +
    '122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
    '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
  function codigos(texto) {
    const t = String(texto); let vals;
    if (/^\d+$/.test(t) && t.length % 2 === 0 && t.length >= 2) { vals = [105]; for (let i = 0; i < t.length; i += 2) vals.push(+t.slice(i, i + 2)); }
    else { vals = [104]; for (const ch of t) { let o = ch.charCodeAt(0); if (o < 32 || o > 126) o = 63; vals.push(o - 32); } }
    const chk = (vals[0] + vals.reduce((a, v, i) => a + (i ? i * v : 0), 0)) % 103;
    return vals.concat([chk, 106]);
  }
  function svg(texto, alto = 40, modulo = 1.6) {
    let x = 10 * modulo; const rects = [];
    for (const v of codigos(texto)) { let barra = true; for (const w of P[v]) { const a = +w * modulo; if (barra) rects.push(`<rect x="${x.toFixed(2)}" y="0" width="${a.toFixed(2)}" height="${alto}"/>`); x += a; barra = !barra; } }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${(x + 10 * modulo).toFixed(2)} ${alto}" preserveAspectRatio="none" class="cb">${rects.join('')}</svg>`;
  }
  window.BARRAS = { svg, codigos };
})();
