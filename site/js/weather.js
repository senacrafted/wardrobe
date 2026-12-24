/* Weather from Open-Meteo. The second address is a pass-through that exists only when hosted on Netlify. */
var Weather = (function () {
  'use strict';
  function get(urls, cb) {
    var url = urls[0], x = new XMLHttpRequest(), done = false;
    function next() { if (done) return; done = true; if (urls.length > 1) get(urls.slice(1), cb); else cb(new Error('No connection to the weather service.')); }
    x.open('GET', url, true); x.timeout = 12000;
    x.onload = function () {
      var j; if (done) return;
      try { j = JSON.parse(x.responseText); } catch (e) { return next(); }
      if (x.status !== 200) return next();
      done = true; cb(null, j);
    };
    x.onerror = x.ontimeout = next;
    x.send();
  }

  function fetchFor(place, cb) {
    // One decimal is about 10 km: enough for weather without sending an exact position.
    var q = '?latitude=' + place.lat.toFixed(1) + '&longitude=' + place.lon.toFixed(1) +
      '&current=temperature_2m,apparent_temperature,weather_code,is_day&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,is_day&forecast_days=16&timezone=auto';
    get(['https://api.open-meteo.com/v1/forecast' + q, 'api/weather' + q], function (err, j) {
      if (err) return cb(err);
      if (!j.hourly || !j.hourly.time || !j.current) return cb(new Error('The weather service sent an unexpected answer.'));
      cb(null, { at: Date.now(), current: j.current, hourly: j.hourly });
    });
  }

  // For trips too far ahead to forecast: the same days last year, moved to this year's dates.
  function lastYear(place, from, to, cb) {
    function back(k) { return (+k.slice(0, 4) - 1) + (k.slice(5) === '02-29' ? '-02-28' : k.slice(4)); }
    var a = back(from), b = back(to);
    get(['https://archive-api.open-meteo.com/v1/archive?latitude=' + place.lat.toFixed(1) + '&longitude=' + place.lon.toFixed(1) + '&start_date=' + a + '&end_date=' + b + '&hourly=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=auto'], function (err, j) {
      if (err || !j.hourly || !j.hourly.time) return cb(err || new Error('No weather history for this place.'));
      var h = j.hourly; h.precipitation_probability = [];
      h.time = h.time.map(function (t, i) { return Track.add(from, Math.floor(i / 24)) + t.slice(10); });
      cb(null, { at: Date.now(), history: true, current: { time: from + 'T00:00' }, hourly: h });
    });
  }

  function search(name, cb) {
    var q = '?count=6&language=en&format=json&name=' + encodeURIComponent(name);
    get(['https://geocoding-api.open-meteo.com/v1/search' + q, 'api/places' + q], function (err, j) {
      if (err) return cb(err);
      cb(null, (j.results || []).map(function (r) { return { name: r.name, region: [r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude }; }));
    });
  }

  // The sky behind a weather code: sun, partly, cloud, fog, drizzle, rain, storm or snow.
  function kind(c) {
    return c <= 1 ? 'sun' : c === 2 ? 'partly' : c === 3 ? 'cloud' : c <= 48 ? 'fog' : c <= 57 ? 'drizzle' : c <= 67 ? 'rain' :
      c <= 77 ? 'snow' : c <= 82 ? 'rain' : c <= 86 ? 'snow' : 'storm';
  }
  var NAMES = { sun: 'Sunny', partly: 'Partly cloudy', cloud: 'Cloudy', fog: 'Foggy', drizzle: 'Drizzle', rain: 'Rain', storm: 'Storms', snow: 'Snow' };
  function name(k, night) { return night && k === 'sun' ? 'Clear' : NAMES[k]; }
  function isWet(k) { return k === 'drizzle' || k === 'rain' || k === 'storm' || k === 'snow'; }

  // One line about the day: what it is like now and what is coming. clock turns an hour into words.
  function say(c, clock) {
    var w = c.wet, n = c.now, low = c.words.toLowerCase(), same, when;
    if (!w) return !n || n.words === c.words ? c.words : n.words + ' now, ' + low + ' later';
    when = w.all ? ' all day' : w.gaps || w.start && w.end ? ' on and off' : w.start ? ' until ' + clock(w.to) : w.end ? ' from ' + clock(w.from) : w.to - w.from === 1 ? ' around ' + clock(w.from) : ' from ' + clock(w.from) + ' to ' + clock(w.to);
    same = !n || isWet(n.kind) && (w.start || w.all);
    return same ? c.words + when : n.words + ' now, ' + low + when;
  }
  function iso(d) { function p(n) { return (n < 10 ? '0' : '') + n; } return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }

  // Looks at the waking hours that are still ahead, not just this minute.
  function day(data, want) {
    var fresh = Date.now() - data.at < 3 * 36e5, h = data.hourly, today = fresh ? data.current.time.slice(0, 10) : iso(new Date());
    var dates = [], i, dt, hr, now = fresh ? +data.current.time.slice(11, 13) : new Date().getHours(), from, to, n = 0, sum = 0, tsum = 0;
    var r = { lo: 99, hi: -99, high: -99, chance: 0, mm: 0, wind: 0, snow: false }, hours = [], c, k, lit, light, dull = 0, fog = 0, sun = 0, wet, kinds, next, a, z;
    for (i = 0; i < h.time.length; i++) { dt = h.time[i].slice(0, 10); if (dates.indexOf(dt) < 0) dates.push(dt); }
    if (dates.indexOf(want) < 0) return null;
    dt = want; var other = data.history || want !== today; from = other ? 8 : Math.min(Math.max(8, now), 21); to = other ? 21 : Math.max(21, Math.min(23, now + 2));
    for (i = 0; i < h.time.length; i++) {
      hr = +h.time[i].slice(11, 13);
      if (h.time[i].slice(0, 10) === dt && h.temperature_2m[i] != null) r.high = Math.max(r.high, h.temperature_2m[i]); // the whole day's high, hours already gone included
      if (h.time[i].slice(0, 10) !== dt || hr < from || hr > to || h.apparent_temperature[i] == null) continue;
      n++; sum += h.apparent_temperature[i]; tsum += h.temperature_2m[i];
      r.lo = Math.min(r.lo, h.apparent_temperature[i]); r.hi = Math.max(r.hi, h.apparent_temperature[i]);
      // Rain amounts and chances are given for the hour before each time, so this hour's are in the next row.
      next = i + 1 < h.time.length ? i + 1 : i; c = h.weather_code[i]; k = kind(c == null ? 3 : c);
      lit = h.is_day && h.is_day[i] != null ? !!h.is_day[i] : hr >= 7 && hr < 19;
      a = h.precipitation_probability[next] || 0; z = h.precipitation[next] || 0;
      r.chance = Math.max(r.chance, a); r.mm += z; r.wind = Math.max(r.wind, h.wind_speed_10m[i] || 0);
      if (k === 'snow') r.snow = true;
      hours.push({ hr: hr, k: k, lit: lit, wet: isWet(k) || a >= 50 || z >= 0.2, any: z > 0 });
    }
    if (!n) return null;
    r.feels = sum / n; r.temp = tsum / n; r.rain = !r.snow && (r.chance >= 50 || r.mm >= 1);
    // The sky is judged by daylight, while there is some left.
    light = hours.filter(function (x) { return x.lit; }); r.night = !light.length; if (r.night) light = hours;
    light.forEach(function (x) { if (x.k === 'sun') sun++; else if (x.k === 'fog') fog++; dull += x.k === 'sun' ? 0 : x.k === 'partly' ? 0.5 : 1; });
    r.sunny = !r.night && sun / light.length > 0.4; dull /= light.length;
    r.kind = fog / light.length >= 0.5 ? 'fog' : dull < 0.3 ? 'sun' : dull < 0.75 ? 'partly' : 'cloud';
    if (r.rain || r.snow) {
      wet = hours.filter(function (x) { return x.wet; }); if (!wet.length) wet = hours.filter(function (x) { return x.any; });
      kinds = wet.map(function (x) { return x.k; });
      r.kind = r.snow ? 'snow' : kinds.indexOf('storm') >= 0 ? 'storm' : kinds.indexOf('drizzle') >= 0 && kinds.indexOf('rain') < 0 && r.mm < 2 ? 'drizzle' : 'rain';
      if (wet.length) { a = wet[0].hr; z = wet[wet.length - 1].hr; r.wet = { from: a, to: z + 1, start: a === hours[0].hr, end: z === hours[n - 1].hr, all: wet.length >= n * 0.85, gaps: wet.length < (z - a + 1) * 0.6 }; }
    }
    r.words = r.snow && kinds.some(function (x) { return x === 'rain' || x === 'storm'; }) ? 'Rain and snow' : name(r.kind, r.night);
    r.windy = r.wind >= 35;
    if (!other && Date.now() - data.at < 90 * 6e4 && data.current.weather_code != null) {
      c = data.current; k = kind(c.weather_code); lit = c.is_day != null ? !!c.is_day : now >= 7 && now < 19;
      r.now = { kind: k, night: !lit, words: name(k, !lit), temp: c.temperature_2m, feels: c.apparent_temperature };
    }
    if (r.now) r.high = Math.max(r.high, r.now.temp);
    r.history = !!data.history; r.stale = Date.now() - data.at > 6 * 36e5;
    return r;
  }
  return { fetchFor: fetchFor, lastYear: lastYear, search: search, day: day, say: say, name: name, isWet: isWet };
})();
