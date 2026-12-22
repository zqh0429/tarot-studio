// Requires the local Astronomy Engine browser bundle. All calculations stay on device.
(function (root) {
  'use strict';
  const bodies = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
  const orbs = [[0, 8], [60, 4], [90, 6], [120, 6], [180, 8]];
  const HOUR = 3600000, DAY = 24 * HOUR, RAD = Math.PI / 180;
  const norm = x => (x % 360 + 360) % 360;
  const sign = x => Math.floor(x / 30);
  function fail(code, message) {
    throw Object.assign(new Error(message), { code });
  }

  // Treat calendar fields as UTC only for arithmetic. Split the surrounding UTC
  // timeline at offset changes, then intersect each segment with the local day.
  // Unlike adding 24 h to midnight this handles short, long, and skipped days.
  function localDay(date, time, zone) {
    const start = Date.parse(date + 'T00:00:00Z');
    if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) || date.startsWith('0000') ||
        !Number.isFinite(start) || new Date(start).toISOString().slice(0, 10) !== date)
      fail('DATE', '请输入有效的出生日期。');
    if (typeof time !== 'string' || (time !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))
      fail('TIME', '请输入有效的当地时间（00:00 至 23:59），或留空。');
    if (typeof zone !== 'string' || !zone || /^[+-]/.test(zone)) fail('ZONE', '请选择出生地的 IANA 时区。');
    let formatter;
    try {
      formatter = new Intl.DateTimeFormat('en-GB-u-ca-iso8601-nu-latn', {
        timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
      });
    } catch {
      fail('ZONE', '无法识别时区，请使用如 Asia/Shanghai 的 IANA 时区名称。');
    }
    function offset(ms) {
      const p = {};
      for (const { type, value } of formatter.formatToParts(ms)) p[type] = Number(value);
      const local = new Date(0);
      local.setUTCFullYear(p.year, p.month - 1, p.day);
      local.setUTCHours(p.hour % 24, p.minute, p.second);
      return local.getTime() - ms;
    }
    const segments = [];
    let from = start - DAY, delta = offset(from);
    function append(until) {
      const lo = Math.max(from, start - delta), hi = Math.min(until, start + DAY - delta);
      if (lo < hi) segments.push({ lo, hi, delta });
    }
    for (let t = from + HOUR; t <= start + 2 * DAY; t += HOUR) {
      const next = offset(t);
      if (next === delta) continue;
      let left = t - HOUR, right = t;
      while (right - left > 1000) {
        const mid = Math.floor((left + right) / 2000) * 1000;
        if (offset(mid) === delta) left = mid;
        else right = mid;
      }
      append(right);
      from = right;
      delta = next;
    }
    append(start + 2 * DAY);
    const wall = Date.parse(date + 'T' + (time || '12:00') + ':00Z');
    const matches = segments.map(({ lo, hi, delta }) => wall - delta >= lo && wall - delta < hi ? wall - delta : null)
      .filter(x => x !== null);
    if (!matches.length) fail('GAP', '时区或夏令时切换导致该当地时间不存在，请核对日期、时间和时区。');
    if (matches.length > 1) fail('OVERLAP', '该当地时间因时钟回拨出现两次，无法唯一确定。请核对时区或将时间留空。');
    return { instant: new Date(matches[0]), segments, offsetMinutes: (wall - matches[0]) / 60000 };
  }

  function transit(date) {
    const A = root.Astronomy;
    if (!A) fail('ENGINE', '本地天文库未加载，请检查页面文件。');
    if (!(date instanceof Date) || !Number.isFinite(date.getTime())) fail('DATE', '行运需要有效的日期时间。');
    const t = A.MakeTime(date), planets = {};
    for (const body of bodies) {
      // Apparent geocentric direction, true ecliptic and equinox of date.
      planets[body] = norm(A.Ecliptic(A.GeoVector(body, t, true)).elon);
    }
    return planets;
  }

  function axes(date, lat, lon) {
    if (!Number.isFinite(lat) || Math.abs(lat) >= 90 || !Number.isFinite(lon) || Math.abs(lon) > 180)
      fail('COORDS', '请核对出生地坐标：纬度须在南北极之间，经度须在 ±180° 内。');
    const A = root.Astronomy, t = A.MakeTime(date);
    const theta = (A.SiderealTime(t) * 15 + lon) * RAD, eps = A.e_tilt(t).tobl * RAD;
    const x = Math.cos(theta), y = Math.sin(theta), c = Math.cos(eps);
    const mc = norm(Math.atan2(y, x * c) / RAD);
    // Choose the eastern of the two horizon intersections, also at high latitudes.
    let asc = Math.atan2(x, -(y * c + Math.tan(lat * RAD) * Math.sin(eps)));
    const east = -y * Math.cos(asc) + x * c * Math.sin(asc);
    if (Math.abs(east) < 1e-12) fail('HORIZON', '此时此地的上升点无法唯一确定。');
    if (east < 0) asc += Math.PI;
    asc = norm(asc / RAD);
    return { asc, mc, houses: Array.from({ length: 12 }, (_, i) => norm((sign(asc) + i) * 30)) };
  }

  function aspectsOf(planets) {
    const aspects = [];
    bodies.forEach((a, i) => {
      for (const b of bodies.slice(i + 1)) {
        const arc = Math.abs(planets[a] - planets[b]);
        for (const [angle, limit] of orbs) {
          const orb = Math.abs(Math.min(arc, 360 - arc) - angle);
          if (orb <= limit) aspects.push({ a, b, angle, orb });
        }
      }
    });
    return aspects.sort((a, b) => a.orb - b.orb);
  }

  function uncertainBodies(segments, planets) {
    const changed = new Set();
    for (const { lo, hi } of segments) {
      // Include both ends and sample within the day to catch retrograde reversals.
      for (let ms = lo; ; ms = Math.min(ms + HOUR, hi - 1)) {
        const sample = transit(new Date(ms));
        for (const b of bodies) if (sign(sample[b]) !== sign(planets[b])) changed.add(b);
        if (ms === hi - 1) break;
      }
    }
    return bodies.filter(b => changed.has(b));
  }

  function natal({ date, time = '', zone, lat, lon }) {
    const { instant, segments, offsetMinutes } = localDay(date, time, zone);
    const planets = transit(instant);
    return {
      planets, ...(time ? axes(instant, lat, lon) : { asc: null, mc: null, houses: [] }),
      aspects: aspectsOf(planets), uncertain: time ? [] : uncertainBodies(segments, planets),
      utc: instant.toISOString(), offsetMinutes, timeKnown: !!time
    };
  }
  root.ArcanaAstro = Object.freeze({ natal, transit });
})(window);
