// Reference pages for Spain, in Spanish: provinces, years, plate types and the latest plate.
import { ALIASES, DIPLO_CODES, PGC, CNP, CGPC, alphaKey } from '../../js/countries/es.js';

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const num = (n) => n.toLocaleString('es-ES', { useGrouping: 'always' });
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const lang = 'es';
export const base = 'espana';
export const name = 'España';

export function pages({ data: [national, provincial], api, t, dict }) {
  const out = []; const add = (path, title, description, crumb, html, sample) => out.push({ path, title, description, crumb, html, sample });
  const b = (x) => `<b>${x}</b>`;
  const table = (head, rows) => `<table><thead><tr>${head.map((h) => `<th${h.startsWith('#') ? ' class="n"' : ''}>${h.replace('#', '')}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${head[i].startsWith('#') ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const plate = (text, bg = 'white', fg = 'black') => `<span class="mini bg-${bg} fg-${fg}">${text}</span>`;
  const provinces = Object.entries(provincial.provinces).map(([c, p]) => ({ c, ...p, slug: slug(p.name) })).sort((a, z) => a.name.localeCompare(z.name, 'es'));
  const aliases = (c) => Object.entries(ALIASES).filter(([, to]) => to === c).map(([a]) => a);
  const NEWER = { GE: 'GI', PM: 'IB', OR: 'OU' };      // codes that changed during the 1990s
  const show = (c, a) => `${c}-${a.slice(0, 4)}-${a.slice(4)}`;
  const range = (text) => api.analyze(text)[0]?.date;
  const alphaYear = (p, y) => p.alpha[y - 1971]; const numYear = (p, y) => p.num[y - p.numFrom];

  // --- which years get a page ---
  const rowsOf = (y) => provinces.flatMap((p) => {
    const last = y >= 1971 ? alphaYear(p, y) : numYear(p, y);
    if (last == null) return [];
    const text = y >= 1971 ? show(p.c, last) : `${p.c}-${last}`;
    const d = range(text);
    return d && d.from === y && d.to === y && d.range ? [{ p, first: d.range.first, last: d.range.last }] : [];
  });
  const years = []; const byYear = {};
  for (let y = 1900; y < 2000; y++) { byYear[y] = rowsOf(y); if (byYear[y].length >= 40) years.push(y); }
  for (const y of Object.keys(national.monthEnd)) years.push(Number(y));
  const yearLink = (y, from) => (years.includes(y) ? `<a href="${from}anos/${y}.html">${y}</a>` : y);

  // --- provinces ---
  provinces.forEach((p, i) => {
    const rows = []; let prev = -1; let best = null; let gap = false;
    p.alpha.forEach((a, k) => {
      const y = 1971 + k; if (!a) { gap = true; return; }
      const key = alphaKey(Number(a.slice(0, 4)), a.slice(4)); const n = key - prev; prev = key;
      rows.push([yearLink(y, '../'), b(show(p.c, a)), gap || n <= 0 ? '' : num(n)]);
      if (!gap && y < 2000 && y > 1971 && (!best || n > best.n)) best = { y, n }; gap = false;
    });
    const lastK = p.alpha.reduce((m, a, k) => (a ? k : m), -1); const last = show(NEWER[p.c] || p.c, p.alpha[lastK]); const code = NEWER[p.c] ? `${NEWER[p.c]}, antes ${p.c}` : p.c;
    const old = p.num.map((n, k) => [p.numFrom + k, n]).filter(([, n]) => n != null).map(([y, n]) => [yearLink(y, '../'), b(`${p.c}-${n}`)]);
    const sib = [provinces[(i + provinces.length - 1) % provinces.length], provinces[(i + 1) % provinces.length]];
    const others = aliases(p.c).filter((a) => a !== NEWER[p.c]);
    add(`provincias/${p.slug}.html`, `Matrículas de ${p.name} (${code}): tabla por años hasta 2000`,
      `¿De qué año es una matrícula ${NEWER[p.c] || p.c} de ${p.name}? Última placa de cada año, de ${p.numFrom} a 2000, y buscador por matrícula.`, p.name,
      `<p>${NEWER[p.c] ? `La sigla de ${p.name} es ${b(NEWER[p.c])}, y antes fue ${b(p.c)}: la numeración siguió igual, y en la tabla usamos la antigua.` : `La sigla ${b(p.c)} es la de ${p.name}.`} Las matrículas provinciales se usaron hasta septiembre de 2000, y la última de ${p.name} fue la ${b(last)}. Desde entonces, la matrícula no indica la provincia.</p>
      <p>Para saber el año de una placa, busca en la tabla la primera matrícula igual o posterior a la tuya, o escríbela aquí.</p>
      {{lookup}}
      ${others.length ? `<p>En ${p.name} también verás la sigla ${others.map(b).join(' o ')}. La numeración es la misma.</p>` : ''}${p.c === 'TF' || p.c === 'GC' ? `<p>${t('nTE')}</p>` : ''}
      <h2>De 1971 a 2000: número y letras</h2>
      ${best ? `<p>El año con más matrículas fue ${best.y}: unas ${num(best.n)}.</p>` : ''}
      ${table(['Año', 'Última matrícula', '#Placas en el año'], rows)}
      <p>El recuento es aproximado: se calcula a partir de la última placa de cada año.</p>
      <h2>De ${p.numFrom} a 1971: solo números</h2>
      ${table(['Año', 'Última matrícula'], old)}
      <p>Otras provincias: ${sib.map((s) => `<a href="${s.slug}.html">${s.name}</a>`).join(', ')} y <a href="../">todas las demás</a>.</p>`, last);
  });

  // --- years ---
  years.forEach((y) => {
    const near = years.filter((o) => Math.abs(o - y) <= 3 && o !== y);
    const more = `<p>Otros años: ${near.map((o) => `<a href="${o}.html">${o}</a>`).join(', ')}. <a href="../">Ver todos</a>.</p>`;
    if (y >= 2000) {
      const list = national.monthEnd[y]; const known = list.map((s, m) => [s, m]).filter(([s]) => s);
      const lastS = known.at(-1)[0]; const d = range(`9999 ${lastS}`).range;
      const open = known.at(-1)[1] !== 11;
      const head = open ? `empiezan en la ${b(d.first)}` : `van de la ${b(d.first)} a la ${b(d.last)}`;
      add(`anos/${y}.html`, `Matrículas de ${y}: letras de cada mes`, `¿Qué letras llevan las matrículas de ${y}? ${open ? `Empiezan en ${d.first}` : `Van de ${d.first} a ${d.last}`}. Tabla con la última serie de cada mes.`, String(y),
        `<p>Las matrículas ordinarias de ${y} ${head}${y === 2000 ? '. El sistema actual empezó el 18 de septiembre de 2000; antes, las placas eran <a href="../">provinciales</a>' : ''}.</p>
        {{lookup}}
        <h2>Última serie de cada mes de ${y}</h2>
        ${table(['Mes', 'Última serie'], known.map(([s, m]) => [MONTHS[m], b(s)]))}
        <p>${open ? 'La tabla se completa cada mes. ' : ''}Tu matrícula es del primer mes de la tabla cuya serie sea igual o posterior a la tuya.</p>${more}`, d.first);
      return;
    }
    const rows = byYear[y]; const m = rows.find((r) => r.p.c === 'M') || rows[0];
    add(`anos/${y}.html`, `Matrículas de ${y} por provincia`, `Primera y última matrícula de ${y} en ${rows.length} provincias. En ${m.p.name}, de ${m.first} a ${m.last}.`, String(y),
      `<p>En ${y} cada provincia tenía su propia numeración. En ${m.p.name}, por ejemplo, las placas de ese año van de la ${b(m.first)} a la ${b(m.last)}.</p>
      {{lookup}}
      ${table(['Provincia', 'Primera', 'Última'], rows.map((r) => [`<a href="../provincias/${r.p.slug}.html">${r.p.name}</a>`, b(r.first), b(r.last)]))}${more}`, m.last);
  });

  // --- latest plate ---
  const ly = years.at(-1); const lm = national.monthEnd[ly].map((s, m) => [s, m]).filter(([s]) => s);
  const [cs, cm] = lm.at(-1);
  const flat = Object.entries(national.monthEnd).flatMap(([y, l]) => l.map((s, m) => ({ y, m, s }))).filter((x) => x.s).slice(-13);
  add('ultima-matricula.html', `Última matrícula en España: ${cs} (${MONTHS[cm]} de ${ly})`, `¿Por qué letra van las matrículas? La última serie conocida es ${cs}, de ${MONTHS[cm]} de ${ly}. Tabla de los últimos meses.`, 'Última matrícula',
    `<p>La última serie que conocemos es la ${b(cs)}, asignada en ${MONTHS[cm]} de ${ly}.</p><p>Cada serie de tres letras tiene 10.000 placas, de la 0000 a la 9999.</p>
    {{lookup}}
    <h2>Últimos meses</h2>${table(['Mes', 'Última serie'], [...flat].reverse().map((x) => [`${MONTHS[x.m]} de <a href="anos/${x.y}.html">${x.y}</a>`, b(x.s)]))}
    <p>Son datos de tablas publicadas por terceros, no de un registro oficial. La serie puede variar en una o dos letras.</p>`, `0000 ${cs}`);

  // --- plate types ---
  const region = new Intl.DisplayNames(['es'], { type: 'region' });
  const veh = (map) => Object.entries(map).map(([k, v]) => [b(k), dict.veh[v]]);
  const types = [
    ['diplomaticas', 'Matrículas diplomáticas: CD, CC, OI y TA', 'Qué país es cada código de las matrículas diplomáticas: rojas CD, verdes CC, azules OI y amarillas TA.', 'CD 11 010',
      `<p>Las placas de embajadas, consulados y organismos llevan dos letras, un código que identifica a la misión y un número de orden. No indican la fecha.</p>
      <ul><li>${plate('CD 11 010', 'red', 'white')} ${t('tCD')}</li><li>${plate('CC 50 074', 'green', 'white')} ${t('tCC')}</li><li>${plate('OI 303 073', 'blue', 'white')} ${t('tOI')}</li><li>${plate('TA 304 864', 'yellow')} ${t('tTA')}</li></ul>
      {{lookup}}<h2>Códigos de países y organismos</h2>${table(['Código', 'País u organismo'], Object.entries(DIPLO_CODES).map(([k, v]) => [b(k), v[0] === '=' ? v.slice(1) : region.of(v)]))}
      <p>Faltan los códigos que no hemos podido confirmar.</p>`],
    ['guardia-civil', 'Matrículas PGC de la Guardia Civil: qué significa la letra', 'PGC es el Parque de la Guardia Civil. La letra final indica el tipo de vehículo: aquí tienes la tabla.', 'PGC 1234 N',
      `<p>Los vehículos de la Guardia Civil llevan las letras ${b('PGC')}, cuatro cifras y una letra que indica el tipo o el uso del vehículo. ${t('wInt')}</p>{{lookup}}<h2>Significado de la letra</h2>${table(['Letra', 'Vehículo'], veh(PGC).sort((a, z) => a[0].localeCompare(z[0])))}`],
    ['policia-nacional', 'Matrículas CNP de la Policía Nacional', 'Las matrículas CNP son de la Policía Nacional. La primera cifra indica el tipo de vehículo.', 'CNP 2031 RP',
      `<p>Los vehículos de la Policía Nacional llevan ${b('CNP')} desde 2008; antes llevaban ${b('DGP')}. ${t('wInt')}</p><p>Si la primera letra del final es una R, el vehículo es de renting.</p>{{lookup}}<h2>Significado de la primera cifra</h2>${table(['Cifra', 'Vehículo'], veh(CNP))}`],
    ['policias-autonomicas', 'Matrículas de Mossos, Ertzaintza y Policía Canaria', 'Cómo reconocer las matrículas CME de los Mossos, E de la Ertzaintza y CGPC de la Policía Canaria.', 'CME 1234',
      `<ul><li>${plate('CME 1234')} Mossos d'Esquadra. La primera cifra indica la región policial.</li><li>${plate('E 1660')} Ertzaintza.</li><li>${plate('CGPC 3 012')} Policía Canaria, desde 2017. La primera cifra indica la isla.</li></ul><p>Usan numeraciones internas que no indican la fecha.</p>{{lookup}}<h2>Islas de la Policía Canaria</h2>${table(['Cifra', 'Isla'], Object.entries(CGPC).map(([k, v]) => [b(k), v]))}`],
    ['militares', 'Matrículas militares: ET, EA y FN', 'ET es el Ejército de Tierra, EA el Ejército del Aire y FN la Armada. También hay placas de la OTAN y de Estados Unidos.', 'ET 123456',
      `<ul>${[['ET 123456', 'tArmy'], ['EA 12343', 'tAir'], ['FN 12345', 'tNavy'], ['FAE 1234 A', 'tNato']].map(([p, k]) => `<li>${plate(p)} ${t(k)}</li>`).join('')}</ul><p>Usan numeraciones internas que no indican la fecha.</p>{{lookup}}`],
    ['estado', 'Matrículas PME: vehículos oficiales del Estado', 'PME es el Parque Móvil del Estado. Otras siglas oficiales: PMM, MF, MOP y MMA.', 'PME 1234 A',
      `<ul><li>${plate('PME 1234 A')} Parque Móvil del Estado</li><li>${b('PMM')}: Parque Móvil Ministerial</li><li>${b('MF')}: Ministerio de Fomento</li><li>${b('MOP')}: Ministerio de Obras Públicas</li><li>${b('MMA')}: Ministerio de Medio Ambiente</li></ul><p>Usan numeraciones internas que no indican la fecha.</p>{{lookup}}`],
    ['azules-taxi', 'Matrícula azul: taxis y VTC', 'La matrícula azul la llevan detrás los taxis y los coches con conductor (VTC). Se fecha igual que una matrícula normal.', '5000 KXB',
      `<p>${plate('5000 KXB', 'blue', 'white')}</p><p>${t('dTaxi')}</p><p>El número es el de una matrícula ordinaria, así que su fecha se busca igual que la de cualquier coche.</p>{{lookup}}`],
    ['rojas', 'Matrícula roja: qué significa cada una', 'Hay matrículas rojas de empresa (S y V), de remolque (R) y diplomáticas (CD). Aprende a distinguirlas.', 'S 6581 BCB',
      `<ul><li>${plate('S 6581 BCB', 'red', 'white')} ${t('tS')}</li><li>${plate('V 1234 BCB', 'red', 'white')} ${t('tV')}</li><li>${plate('R 0911 BCH', 'red')} ${t('tR')}</li><li>${plate('CD 11 010', 'red', 'white')} ${t('tCD')}: <a href="diplomaticas.html">códigos de cada país</a></li></ul><p>Las placas S y V son de la empresa y pasan de un vehículo a otro. Ninguna de las cuatro indica el año del vehículo.</p>{{lookup}}`],
    ['verdes', 'Matrícula verde: provisional o consular', 'La matrícula verde con P es un permiso temporal de particular. La verde con CC es de un consulado.', 'P 5755 BBX',
      `<ul><li>${plate('P 5755 BBX', 'green', 'white')} ${t('tP')}</li><li>${plate('CC 50 074', 'green', 'white')} ${t('tCC')}: <a href="diplomaticas.html">códigos de cada país</a></li></ul><p>${t('wTmp')}</p>{{lookup}}`],
    ['historicas', 'Matrícula histórica (H): de qué año es', 'Las matrículas con H son de vehículos históricos. No indican el año del coche: te explicamos por qué.', 'H 7010 BBD',
      `<p>${plate('H 7010 BBD')}</p><p>${t('wHist')}</p><p>Antes de este formato, las placas de vehículo histórico llevaban las letras VH y la sigla de la provincia.</p>{{lookup}}`],
    ['ciclomotores', 'Matrícula de ciclomotor (C): cómo es', 'Las matrículas amarillas que empiezan por C son de ciclomotores. Cómo se leen y qué indican.', 'C 1282 BVS',
      `<p>${plate('C 1282 BVS', 'yellow')}</p><p>Los ciclomotores llevan una placa amarilla con una C, cuatro cifras y tres letras. ${t('wSer')}</p>{{lookup}}`],
    ['tractores', 'Matrícula de tractor y vehículo especial (E)', 'Las matrículas con letras rojas y una E son de tractores y otros vehículos especiales.', 'E 2314 BGB',
      `<p>${plate('E 2314 BGB', 'white', 'red')}</p><p>Los tractores y otras máquinas llevan una E y caracteres rojos sobre fondo blanco. Las placas anteriores a 2000 llevaban la sigla de la provincia y las letras VE.</p><p>${t('wSer')}</p>{{lookup}}`],
  ];
  types.forEach(([s, title, d, sample, html]) => add(`tipos/${s}.html`, title, d, title.split(':')[0], html, sample));

  // --- hub ---
  out.unshift({ path: '', title: 'Matrículas de España: tablas por provincia y por año', description: `Tablas de matrículas españolas: ${provinces.length} provincias, año por año desde ${years[0]}, placas especiales y la última matrícula.`, crumb: name, sample: 'M-1234-GB', html: `
    <p>Escribe una matrícula para ver su año, o busca en las tablas. La última serie conocida es la <a href="ultima-matricula.html">${cs}, de ${MONTHS[cm]} de ${ly}</a>.</p>{{lookup}}
    <h2>Por provincia</h2><p>Matrículas hasta septiembre de 2000.</p><ul class="links">${provinces.map((p) => `<li><a href="provincias/${p.slug}.html">${p.name} (${p.c})</a></li>`).join('')}</ul>
    <h2>Por año</h2><ul class="links years">${[...years].reverse().map((y) => `<li><a href="anos/${y}.html">${y}</a></li>`).join('')}</ul>
    <h2>Matrículas especiales</h2><ul>${types.map(([s, title]) => `<li><a href="tipos/${s}.html">${title}</a></li>`).join('')}</ul>` });
  return out;
}
