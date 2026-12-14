/* CronoTaco · motor de cálculo de la indemnización por paralización
   Reglas programadas y verificables. Sin IA. Mismo archivo en la web y en las pruebas.
   Fuente: art. 22 de la Ley 15/2009, del contrato de transporte terrestre de mercancías (BOE-A-2009-18004),
   IPREM de la Ley 31/2022 de PGE 2023, prorrogada. Revisado el 14/12/2026. */
(function (root) {
  'use strict';
  /* Tabla de IPREM diario por fecha de inicio de la espera.
     Para actualizar: añade una fila con la fecha desde la que rige y la norma que lo fija. No borres las anteriores:
     una espera se calcula con el IPREM vigente el día en que empezó. */
  var IPREM = [
    { desde: '2022-01-01', dia: 19.30, norma: 'Ley 22/2021, de PGE para 2022' },
    { desde: '2023-01-01', dia: 20.00, norma: 'Ley 31/2022, de PGE para 2023 (prorrogada en 2024, 2025 y 2026)' }
  ];
  var REGLAS = {
    revision: '2026-12-14',
    franquiciaMin: 60,      /* la primera hora no se indemniza (art. 22.1 y 22.3) */
    maxHorasDia: 10,        /* máximo de 10 horas indemnizables por día (art. 22.3) */
    factorDia: [1, 1.25, 1.5], /* 1.er día, 2.º día +25 %, 3.º y siguientes +50 % (art. 22.3) */
    multiploIPREM: 2,       /* el doble del IPREM/día por hora o fracción (art. 22.3) */
    maxDiasRazonables: 30,
    toleranciaFuturoMin: 10
  };
  var RE_DT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

  function parseDT(s) {
    if (typeof s !== 'string') return null;
    var m = RE_DT.exec(s);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5];
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
    var dt = new Date(y, mo - 1, d, h, mi, 0, 0);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null; /* 31/02, etc. */
    return dt;
  }
  function ymd(dt) { var p = function (n) { return String(n).padStart(2, '0'); }; return dt.getFullYear() + '-' + p(dt.getMonth() + 1) + '-' + p(dt.getDate()); }
  function ipremEn(fecha) {
    var f = typeof fecha === 'string' ? fecha.slice(0, 10) : ymd(fecha);
    var v = null;
    for (var i = 0; i < IPREM.length; i++) if (IPREM[i].desde <= f) v = IPREM[i];
    return v || IPREM[0];
  }
  function r2(n) { return Math.round(n * 100) / 100; }

  /* c: {lleg, fin, cita?, pacto?}  fechas en formato AAAA-MM-DDTHH:MM (hora local)
     opt.ahora: Date para validar fechas futuras (por defecto, ahora) */
  function calcular(c, opt) {
    opt = opt || {};
    var out = { ok: false, min: 0, total: 0, filas: [], avisos: [], errores: [], ini: null, iprem: null, tarifaBase: 0 };
    if (!c || !c.lleg || !c.fin) { out.errores.push('faltan'); return out; }
    var lleg = parseDT(c.lleg), fin = parseDT(c.fin);
    if (!lleg || !fin) { out.errores.push('formato'); return out; }
    var ahora = opt.ahora || new Date();
    if (fin - ahora > REGLAS.toleranciaFuturoMin * 60000) { out.errores.push('futuro'); return out; }
    var ini = lleg;
    if (c.cita) {
      var ci = parseDT(c.cita);
      if (ci) {
        if (lleg < ci) { ini = ci; out.avisos.push('Llegaste antes de la cita: se cuenta desde la hora de la cita.'); }
        else if (lleg - ci > 15 * 60000) out.avisos.push('Llegaste más de 15 min tarde a la cita: pueden discutir desde cuándo se cuenta.');
      }
    }
    if (fin <= ini) { out.errores.push('orden'); return out; }
    var min = Math.round((fin - ini) / 60000);
    if (min > REGLAS.maxDiasRazonables * 1440) out.avisos.push('La espera supera 30 días: revisa las fechas.');
    var ip = ipremEn(ini);
    out.iprem = ip; out.tarifaBase = REGLAS.multiploIPREM * ip.dia;
    out.ini = c.cita && ini !== lleg ? c.cita : c.lleg;
    out.min = min; out.ok = true;
    if (min <= REGLAS.franquiciaMin) return out;
    var pacto = +c.pacto || 0, rest = min - REGLAS.franquiciaMin, day = 0;
    while (rest > 0) {
      var blk = Math.min(rest, day === 0 ? 1440 - REGLAS.franquiciaMin : 1440);
      var hs = Math.ceil(blk / 60), h = Math.min(REGLAS.maxHorasDia, hs);
      var f = REGLAS.factorDia[Math.min(day, REGLAS.factorDia.length - 1)];
      var rate = r2(Math.max(out.tarifaBase * f, pacto));
      out.filas.push({ d: day + 1, min: blk, h: h, rate: rate, imp: r2(h * rate), cap: hs > REGLAS.maxHorasDia });
      rest -= blk; day++;
    }
    out.total = r2(out.filas.reduce(function (a, x) { return a + x.imp; }, 0));
    if (pacto > out.tarifaBase) out.avisos.push('Se aplica la tarifa pactada de ' + pacto.toLocaleString('es-ES') + ' €/h: guarda el documento del pacto.');
    return out;
  }

  /* Plazo de prescripción (art. 79 Ley 15/2009): un año, contado desde que pasan tres meses
     de la celebración del contrato o desde que pudo ejercitarse la acción, si es posterior. */
  function plazo(c) {
    var esp = (c.fin || c.lleg || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(esp)) return null;
    var base = (c.fcon && /^\d{4}-\d{2}-\d{2}$/.test(c.fcon)) ? c.fcon : esp;
    var a = new Date(base + 'T12:00'); var d0 = a.getDate(); a.setMonth(a.getMonth() + 3); if (a.getDate() !== d0) a.setDate(0);
    var b = new Date(esp + 'T12:00');
    var st = a > b ? a : b; st.setFullYear(st.getFullYear() + 1);
    return { fecha: ymd(st), supuesto: !c.fcon };
  }

  /* Quién puede reclamar: la acción corresponde al porteador (el transportista que contrató el porte). */
  var QUIEN = {
    autonomo: { t: 'Autónomo con vehículo propio', puede: true },
    empresa: { t: 'Empresa de transporte', puede: true },
    asalariado: { t: 'Conductor asalariado', puede: false }
  };

  var api = { calcular: calcular, plazo: plazo, ipremEn: ipremEn, parseDT: parseDT, IPREM: IPREM, REGLAS: REGLAS, QUIEN: QUIEN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CTM = api;
})(this);
