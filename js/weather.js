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
      '&current=temperature_2m,apparent_temperature,weather_code&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m&forecast_days=16&timezone=auto';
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

  function words(c) {
    return c === 0 ? 'Clear' : c <= 2 ? 'Partly cloudy' : c === 3 ? 'Overcast' : c <= 48 ? 'Foggy' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' :
      c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Thunderstorms';
  }
  function iso(d) { function p(n) { return (n < 10 ? '0' : '') + n; } return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }

  // Looks at the waking hours that are still ahead, not just this minute.
  function day(data, want) {
    var fresh = Date.now() - data.at < 3 * 36e5, h = data.hourly, today = fresh ? data.current.time.slice(0, 10) : iso(new Date());
    var dates = [], i, dt, hr, now = fresh ? +data.current.time.slice(11, 13) : new Date().getHours(), from, to, n = 0, sum = 0, tsum = 0;
    var r = { lo: 99, hi: -99, chance: 0, mm: 0, wind: 0, snow: false }, codes = {}, top = 0, sun = 0;
    for (i = 0; i < h.time.length; i++) { dt = h.time[i].slice(0, 10); if (dates.indexOf(dt) < 0) dates.push(dt); }
    if (dates.indexOf(want) < 0) return null;
    dt = want; var other = data.history || want !== today; from = other ? 8 : Math.min(Math.max(8, now), 21); to = other ? 21 : Math.max(21, Math.min(23, now + 2));
    for (i = 0; i < h.time.length; i++) {
      hr = +h.time[i].slice(11, 13);
      if (h.time[i].slice(0, 10) !== dt || hr < from || hr > to || h.apparent_temperature[i] == null) continue;
      n++; sum += h.apparent_temperature[i]; tsum += h.temperature_2m[i];
      r.lo = Math.min(r.lo, h.apparent_temperature[i]); r.hi = Math.max(r.hi, h.apparent_temperature[i]);
      r.chance = Math.max(r.chance, h.precipitation_probability[i] || 0); r.mm += h.precipitation[i] || 0; r.wind = Math.max(r.wind, h.wind_speed_10m[i] || 0);
      var c = h.weather_code[i]; codes[c] = (codes[c] || 0) + 1; if (codes[c] > (codes[top] || 0)) top = c;
      if (c <= 1) sun++; if ((c >= 71 && c <= 77) || c === 85 || c === 86) r.snow = true;
    }
    if (!n) return null;
    r.feels = sum / n; r.temp = tsum / n; r.rain = !r.snow && (r.chance >= 50 || r.mm >= 1); r.sunny = sun / n > 0.4;
    r.history = !!data.history; r.words = words(top); r.stale = Date.now() - data.at > 6 * 36e5;
    return r;
  }
  return { fetchFor: fetchFor, lastYear: lastYear, search: search, day: day };
})();
