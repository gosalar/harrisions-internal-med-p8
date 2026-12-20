/* Chapter 315, page 1: 1992 SIRS screen and Figure 315-2 panels A–H. */
Site.ready(() => {
  const { h } = Site;

  function clamp(n, min, max, fallback) {
    const x = Number(n);
    if (!Number.isFinite(x)) return fallback;
    return Math.max(min, Math.min(max, x));
  }

  function grouped(n) {
    const s = String(Math.round(n));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function wavePath(amp) {
    const a = Math.max(6, Math.min(34, amp));
    const base = 64;
    const peak = Math.max(6, base - a);
    const cycles = 4;
    const span = 360 / cycles;
    let d = 'M0 ' + base;
    for (let c = 0; c < cycles; c++) {
      const x = Math.max(0, c * span);
      const up = Math.max(0, x + span * 0.28);
      const down = Math.max(0, x + span * 0.62);
      d += ' L' + up.toFixed(1) + ' ' + peak.toFixed(1);
      d += ' L' + down.toFixed(1) + ' ' + base.toFixed(1);
    }
    return d + ' L360 ' + base;
  }

  function svgWave(label) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 360 88');
    svg.setAttribute('class', 'mon-wave w-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    svg.append(path);
    return { svg, path };
  }

  function rangeRow(id, label, min, max, step, value) {
    const input = h('input', {
      id: id, type: 'range', min: String(min), max: String(max), step: String(step), value: String(value)
    });
    const out = h('output', { for: id }, String(value));
    const row = h('div', { class: 'w-row' },
      h('label', { for: id }, label),
      out,
      input);
    return { row, input, out };
  }

  function yesNo(label, initial) {
    let value = initial;
    const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': label });
    const yes = h('button', { type: 'button', 'aria-pressed': initial ? 'true' : 'false' }, 'Yes');
    const no = h('button', { type: 'button', 'aria-pressed': initial ? 'false' : 'true' }, 'No');
    function set(v) {
      value = !!v;
      yes.setAttribute('aria-pressed', value ? 'true' : 'false');
      no.setAttribute('aria-pressed', value ? 'false' : 'true');
    }
    yes.addEventListener('click', () => { set(true); paintSirs(); });
    no.addEventListener('click', () => { set(false); paintSirs(); });
    box.append(yes, no);
    return {
      row: h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, label), box),
      set: set,
      get: () => value
    };
  }

  function markVital(node, kind) {
    node.classList.remove('is-alarm', 'is-warn');
    if (kind) node.classList.add(kind);
  }

  /* ----- 1992 SIRS screen ----- */
  const sirsRoot = document.querySelector('#w-sirs .w-body');
  let paintSirs = function () {};
  if (sirsRoot) {
    const temp = rangeRow('sirs-temp', 'Temperature (°C)', 34, 42, 0.1, 37);
    const hr = rangeRow('sirs-hr', 'Heart rate (beats/min)', 40, 180, 1, 78);
    const rr = rangeRow('sirs-rr', 'Respiratory rate (breaths/min)', 8, 44, 1, 14);
    const paco = rangeRow('sirs-paco', 'PaCO₂ (mmHg)', 20, 50, 1, 40);
    const wbc = rangeRow('sirs-wbc', 'Leukocytes (/µL)', 1000, 40000, 500, 8000);
    const bands = rangeRow('sirs-bands', 'Bands (%)', 0, 40, 1, 3);
    const sbp = rangeRow('sirs-sbp', 'Systolic pressure (mmHg)', 60, 180, 1, 122);
    const base = rangeRow('sirs-base', 'Baseline systolic (mmHg)', 70, 180, 1, 122);
    const infection = yesNo('Suspected infection', true);
    const volume = yesNo('Adequate volume already given', false);
    const other = yesNo('Another cause of hypotension', false);

    const olig = h('input', { type: 'checkbox', id: 'sirs-olig' });
    const ams = h('input', { type: 'checkbox', id: 'sirs-ams' });
    const lact = h('input', { type: 'checkbox', id: 'sirs-lact' });
    const checks = h('div', { class: 'checks' },
      h('p', { class: 'w-note' }, '1992 examples of hypoperfusion or end-organ dysfunction'),
      h('label', { class: 'w-check' }, olig, 'Oliguria'),
      h('label', { class: 'w-check' }, ams, 'Acute alteration in mental status'),
      h('label', { class: 'w-check' }, lact, 'Lactic acidosis'));

    const wave = svgWave('Sketch of how many 1992 SIRS criteria are met. Not a patient tracing.');
    const vCount = h('b', {}, '0');
    const vLabel = h('b', {}, '–');
    const vSbp = h('b', {}, '122');
    const tCount = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'SIRS'), vCount, h('small', {}, 'of 4 criteria'));
    const tLabel = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, '1992'), vLabel, h('small', {}, 'label'));
    const tSbp = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'SBP'), vSbp, h('small', {}, 'mmHg'));
    const state = h('span', { class: 'mon-state' }, 'Not sepsis');
    const alarm = h('p', { class: 'mon-alarm is-ok', 'aria-live': 'polite' });

    const presets = h('div', { class: 'w-choices presets', role: 'group', 'aria-label': 'Example patients from the 1992 rules' });
    const examples = [
      { id: 'quiet', label: 'Quiet vitals', temp: 37, hr: 78, rr: 14, paco: 40, wbc: 8000, bands: 3, sbp: 122, base: 122, infection: true, volume: false, other: false, olig: false, ams: false, lact: false },
      { id: 'sepsis', label: '1992 sepsis', temp: 38.6, hr: 108, rr: 18, paco: 40, wbc: 9000, bands: 3, sbp: 118, base: 120, infection: true, volume: false, other: false, olig: false, ams: false, lact: false },
      { id: 'severe', label: 'Severe sepsis', temp: 38.6, hr: 108, rr: 22, paco: 40, wbc: 14000, bands: 4, sbp: 100, base: 120, infection: true, volume: true, other: false, olig: true, ams: false, lact: false },
      { id: 'shock', label: 'Septic shock', temp: 39, hr: 124, rr: 26, paco: 30, wbc: 18000, bands: 12, sbp: 82, base: 124, infection: true, volume: true, other: false, olig: true, ams: false, lact: true }
    ];
    function clearPresets() {
      presets.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    }
    examples.forEach((p) => {
      const b = h('button', { type: 'button', 'data-preset': p.id, 'aria-pressed': 'false' }, p.label);
      b.addEventListener('click', () => {
        temp.input.value = String(p.temp);
        hr.input.value = String(p.hr);
        rr.input.value = String(p.rr);
        paco.input.value = String(p.paco);
        wbc.input.value = String(p.wbc);
        bands.input.value = String(p.bands);
        sbp.input.value = String(p.sbp);
        base.input.value = String(p.base);
        infection.set(p.infection);
        volume.set(p.volume);
        other.set(p.other);
        olig.checked = p.olig;
        ams.checked = p.ams;
        lact.checked = p.lact;
        clearPresets();
        b.setAttribute('aria-pressed', 'true');
        paintSirs();
      });
      presets.append(b);
    });

    paintSirs = function () {
      const t = Math.round(clamp(temp.input.value, 34, 42, 37) * 10) / 10;
      const heart = Math.round(clamp(hr.input.value, 40, 180, 78));
      const rate = Math.round(clamp(rr.input.value, 8, 44, 14));
      const co2 = Math.round(clamp(paco.input.value, 20, 50, 40));
      const cells = Math.round(clamp(wbc.input.value, 1000, 40000, 8000));
      const band = Math.round(clamp(bands.input.value, 0, 40, 3));
      const sys = Math.round(clamp(sbp.input.value, 60, 180, 122));
      const from = Math.round(clamp(base.input.value, 70, 180, 122));
      temp.out.textContent = t.toFixed(1);
      hr.out.textContent = String(heart);
      rr.out.textContent = String(rate);
      paco.out.textContent = String(co2);
      wbc.out.textContent = grouped(cells);
      bands.out.textContent = String(band);
      sbp.out.textContent = String(sys);
      base.out.textContent = String(from);

      const cTemp = t < 36 || t > 38;
      const cHr = heart > 90;
      const cResp = rate > 20 || co2 < 32;
      const cWbc = cells < 4000 || cells > 12000 || band > 10;
      const n = [cTemp, cHr, cResp, cWbc].filter(Boolean).length;
      const names = [];
      if (cTemp) names.push('temperature');
      if (cHr) names.push('heart rate');
      if (cResp) names.push(rate > 20 ? 'respiratory rate' : 'PaCO₂');
      if (cWbc) names.push(band > 10 && cells >= 4000 && cells <= 12000 ? 'bands' : 'leukocyte count');
      const named = names.length ? names.join(', ') : 'no criterion';
      const drop = from - sys;
      const lowPressure = sys < 90 || drop >= 40;
      const organ = olig.checked || ams.checked || lact.checked;
      const infected = infection.get();
      const filled = volume.get();
      const otherCause = other.get();
      const isSepsis = infected && n >= 2;
      const isShock = isSepsis && lowPressure && filled && !otherCause;
      const isSevere = isSepsis && organ && !isShock;

      let label = 'Clear';
      let kind = 'ok';
      if (isShock) { label = 'Shock'; kind = 'alarm'; }
      else if (isSevere) { label = 'Severe'; kind = 'alarm'; }
      else if (isSepsis) { label = 'Sepsis'; kind = 'warn'; }
      else if (n >= 2) { label = 'SIRS'; kind = 'warn'; }

      const pressureBit = sys < 90
        ? 'systolic pressure ' + sys + ' mmHg is under 90'
        : 'systolic pressure fell ' + drop + ' mmHg from baseline (the rule is at least 40)';
      let why = n + ' of 4 SIRS criteria (' + named + '). ';
      if (!infected && n >= 2) {
        why += '1992 sepsis required suspected infection plus two or more criteria. ';
      } else if (isShock) {
        why += 'Septic shock: sepsis-induced hypotension (' + pressureBit + '), absent other causes, despite adequate volume. ';
        if (organ) why += 'Oliguria, mental-status change, or lactic acidosis is also marked. ';
      } else if (isSevere) {
        why += 'Severe sepsis: 1992 sepsis plus hypoperfusion or end-organ dysfunction (oliguria, acute mental-status change, or lactic acidosis). ';
      } else if (isSepsis) {
        why += '1992 sepsis: suspected infection and at least two SIRS criteria, without the organ-dysfunction examples and without shock. ';
      } else {
        why += 'Fewer than two criteria, so this is not 1992 sepsis even if infection is suspected. ';
      }
      if (isSepsis && lowPressure && !isShock) {
        if (!filled) why += 'Pressure meets the hypotension rule, but shock required adequate volume first. ';
        if (otherCause) why += 'Another cause of hypotension is marked, so the definition does not call this septic shock. ';
      }
      why += 'Sepsis-3 abandoned this screen and eliminated severe sepsis.';

      vCount.textContent = String(n);
      vLabel.textContent = label;
      vSbp.textContent = String(sys);
      state.textContent = label;
      state.className = 'mon-state' + (kind === 'alarm' ? ' is-alarm' : kind === 'warn' ? ' is-warn' : '');
      alarm.textContent = why;
      alarm.className = 'mon-alarm' + (kind === 'alarm' ? ' is-alarm' : kind === 'ok' ? ' is-ok' : '');
      const vitalKind = kind === 'alarm' ? 'is-alarm' : kind === 'warn' ? 'is-warn' : '';
      markVital(tCount, vitalKind);
      markVital(tLabel, vitalKind);
      markVital(tSbp, lowPressure ? 'is-alarm' : '');
      wave.path.setAttribute('d', wavePath(8 + n * 6 + (isShock ? 8 : 0)));
      wave.path.classList.toggle('is-alarm', kind === 'alarm');
    };

    [temp, hr, rr, paco, wbc, bands, sbp, base].forEach((r) => {
      r.input.addEventListener('input', () => { clearPresets(); paintSirs(); });
    });
    [olig, ams, lact].forEach((box) => {
      box.addEventListener('change', () => { clearPresets(); paintSirs(); });
    });

    const screen = h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'SIRS'), state),
      wave.svg,
      h('div', { class: 'mon-vitals' }, tCount, tLabel, tSbp),
      alarm);

    sirsRoot.append(
      h('div', { class: 'w-grid' },
        h('div', {},
          presets,
          infection.row,
          temp.row, hr.row, rr.row, paco.row, wbc.row, bands.row,
          checks,
          sbp.row, base.row,
          volume.row, other.row),
        screen));
    paintSirs();
  }

  /* ----- Figure 315-2 panels ----- */
  const pathRoot = document.querySelector('#w-path .w-body');
  if (pathRoot) {
    const panels = [
      { id: 'A', title: 'Local damage', text: 'Invading pathogens and tissue-resident and recruited leukocytes induce localized cell damage. This is still a local infection, not the systemic illness.' },
      { id: 'B', title: 'PAMPs and DAMPs', text: 'Systemic damage is mediated by PAMPs, DAMPs, cytokines, and chemokines. They activate pattern recognition receptors on circulating monocytes and neutrophils.' },
      { id: 'C', title: 'Microthrombi', text: 'Tissue factor on endothelium and leukocytes triggers clotting and fibrin. Neutrophil extracellular traps, leukocytes, fibrin, and platelets are bound by von Willebrand factor. Antithrombin falls, so clot is promoted. PAI-1 rises, so clot breakdown is impaired.' },
      { id: 'D', title: 'Complement', text: 'Complement activation generates C3a and C5a, which activate platelets and myeloid cells. The C5b-9 membrane attack complex promotes endothelial injury.' },
      { id: 'E', title: 'Leaky vessel', text: 'Injured endothelium increases ICAMs and VCAM-1, breaks down the glycocalyx, undergoes apoptosis, and loses VE-cadherin and tight junctions. The result is interstitial edema, less oxygen diffusion, and leukocyte migration.' },
      { id: 'F', title: 'Effector injury', text: 'Neutrophils degranulate and release reactive oxygen species and NETs. Monocytes become proinflammatory M1 macrophages. The same myeloid cells suppress lymphocytes by exhaustion, apoptosis, and decreased proliferation.' },
      { id: 'G', title: 'Vasodilation', text: 'Arterial vasodilation, partly from excess nitric oxide, contributes to tissue hypoperfusion and ischemia.' },
      { id: 'H', title: 'Mitochondria', text: 'With or without adequate oxygen delivery, mitochondrial and metabolic function is disrupted. Cells can fail after the pressure looks restored.' }
    ];
    const wave = svgWave('Panel trace for the sepsis pathogenesis map. The letter, not the wave shape, is the finding.');
    const vLetter = h('b', {}, 'A');
    const tile = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'Panel'), vLetter, h('small', {}, 'Figure 315-2'));
    const state = h('span', { class: 'mon-state' }, 'Local');
    const alarm = h('p', { class: 'mon-alarm', 'aria-live': 'polite' });
    const box = h('div', { class: 'letters', role: 'group', 'aria-label': 'Pathogenesis panels A through H' });
    const buttons = panels.map((p) => {
      const b = h('button', {
        type: 'button',
        'data-panel': p.id,
        'aria-pressed': p.id === 'A' ? 'true' : 'false',
        'aria-label': 'Panel ' + p.id + ', ' + p.title
      }, p.id);
      b.addEventListener('click', () => show(p.id));
      box.append(b);
      return b;
    });

    function show(id) {
      const p = panels.find((x) => x.id === id) || panels[0];
      buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.panel === p.id ? 'true' : 'false'));
      vLetter.textContent = p.id;
      state.textContent = p.title;
      alarm.textContent = p.text;
      const late = p.id === 'G' || p.id === 'H' || p.id === 'C';
      wave.path.setAttribute('d', wavePath(10 + (p.id.charCodeAt(0) - 65) * 3));
      wave.path.classList.toggle('is-alarm', late);
      tile.classList.toggle('is-alarm', late);
      state.classList.toggle('is-alarm', late);
      alarm.classList.toggle('is-alarm', late);
    }

    pathRoot.append(
      h('div', { class: 'w-grid' },
        h('div', {}, box, h('p', { class: 'w-note' }, 'Same letters as the figure caption. Read A to H once, then use the picture.')),
        h('div', { class: 'mon-screen' },
          h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'Path'), state),
          wave.svg,
          h('div', { class: 'mon-vitals' }, tile),
          alarm)));
    show('A');
  }
});
