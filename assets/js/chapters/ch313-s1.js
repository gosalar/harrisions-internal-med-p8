/* Ventilator widgets for ch313-s1. Book thresholds, plus the predicted-weight equation marked on the page. */
Site.ready(() => {
  const { h } = Site;

  function num(input, fallback, lo, hi) {
    const n = Number(input.value);
    const v = Number.isFinite(n) ? n : fallback;
    return Math.max(lo, Math.min(hi, v));
  }

  function wavePath(amp, cycles) {
    const base = 68;
    const a = Math.max(6, Math.min(46, amp));
    const n = Math.max(2, Math.min(6, cycles));
    const span = 360 / n;
    let d = `M0 ${base}`;
    for (let c = 0; c < n; c++) {
      const x = c * span;
      const y = Math.max(4, base - a);
      d += ` Q${(x + span * 0.4).toFixed(1)} ${y.toFixed(1)} ${(x + span).toFixed(1)} ${base}`;
    }
    return d;
  }

  /* ---- predicted body weight and the 6 mL/kg goal ---- */
  (function pbw() {
    const root = document.querySelector('#w-pbw .w-body');
    if (!root) return;
    const state = { sex: 'man' };
    const height = h('input', { id: 'pbw-ht', type: 'range', min: '145', max: '210', step: '1', value: '178' });
    const plateau = h('input', { id: 'pbw-plat', type: 'range', min: '15', max: '45', step: '1', value: '26' });
    const htOut = h('output', { for: 'pbw-ht' }, '178');
    const plOut = h('output', { for: 'pbw-plat' }, '26');
    const stPbw = h('b', {}, '—');
    const stVt = h('b', {}, '—');
    const stFloor = h('b', {}, '—');
    const status = h('span', { class: 'mon-state' }, 'At goal');
    const alarm = h('p', { class: 'mon-alarm is-ok' });
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 360 88');
    svg.setAttribute('class', 'mon-wave w-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Teaching trace. Taller swings stand for a larger 6 mL per kg tidal volume.');
    path.setAttribute('fill', 'none');
    svg.append(path);

    function row(label, input, output, unit) {
      return h('div', { class: 'w-row' },
        h('label', { for: input.id }, label),
        h('span', {}, output, ' ', unit),
        input);
    }

    function sexButtons() {
      const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Sex for predicted body weight' });
      ['man', 'woman'].forEach((id) => {
        const b = h('button', { type: 'button', 'aria-pressed': state.sex === id ? 'true' : 'false' }, id === 'man' ? 'Man' : 'Woman');
        b.addEventListener('click', () => {
          state.sex = id;
          box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
          paint();
        });
        box.append(b);
      });
      return h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Sex in the predicted-weight equation'), box);
    }

    function paint() {
      const ht = num(height, 178, 145, 210);
      const plat = num(plateau, 26, 15, 45);
      const base = state.sex === 'man' ? 50 : 45.5;
      const kg = base + 0.91 * (ht - 152.4);
      const safe = Number.isFinite(kg) ? Math.max(0, kg) : 0;
      const vt6 = Math.round(6 * safe);
      const vt4 = Math.round(4 * safe);
      htOut.textContent = String(Math.round(ht));
      plOut.textContent = String(Math.round(plat));
      stPbw.textContent = safe.toFixed(1);
      stVt.textContent = String(vt6);
      stFloor.textContent = String(vt4);
      const high = plat > 30;
      status.textContent = high ? 'Plateau high' : 'At goal';
      status.className = 'mon-state' + (high ? ' is-alarm' : '');
      path.setAttribute('d', wavePath(12 + safe * 0.35, 4));
      path.setAttribute('class', high ? 'is-alarm' : '');
      const v6 = root.querySelector('[data-vital="vt6"]');
      const v4 = root.querySelector('[data-vital="vt4"]');
      if (v6) v6.classList.toggle('is-alarm', high);
      if (v4) v4.classList.toggle('is-warn', high);
      alarm.className = 'mon-alarm ' + (high ? 'is-alarm' : 'is-ok');
      const who = state.sex === 'man' ? 'man' : 'woman';
      const example = state.sex === 'man' && Math.round(ht) === 178
        ? ' Worked example on this page: a 178 cm man, 6 mL/kg is 440 mL.'
        : '';
      alarm.textContent = high
        ? `Plateau ${Math.round(plat)} cmH2O is above 30. Predicted body weight for this ${who} is ${safe.toFixed(1)} kg. The chapter’s goal is 6 mL/kg ideal body weight (${vt6} mL here) so that plateau pressure does not exceed 30 cmH2O. The note above steps the tidal volume down toward 4 mL/kg (${vt4} mL) when plateau stays above 30.`
        : `Plateau ${Math.round(plat)} cmH2O is at or below 30. Predicted body weight ${safe.toFixed(1)} kg. Six mL/kg is ${vt6} mL. The chapter calls the denominator ideal body weight; this equation is predicted body weight from sex and height.${example}`;
    }

    const exampleBtn = h('button', { type: 'button' }, '178 cm man');
    exampleBtn.addEventListener('click', () => {
      state.sex = 'man';
      height.value = '178';
      plateau.value = '26';
      const box = root.querySelector('.w-choices');
      if (box) box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x.textContent === 'Man' ? 'true' : 'false'));
      paint();
    });

    [height, plateau].forEach((el) => el.addEventListener('input', paint));

    const screen = h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'VT · PBW'), status),
      svg,
      h('div', { class: 'mon-vitals' },
        h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'PBW'), stPbw, h('small', {}, 'kg')),
        h('div', { class: 'mon-vital', 'data-vital': 'vt6' }, h('span', { class: 'mon-ch' }, '6 mL/kg'), stVt, h('small', {}, 'mL')),
        h('div', { class: 'mon-vital', 'data-vital': 'vt4' }, h('span', { class: 'mon-ch' }, '4 mL/kg'), stFloor, h('small', {}, 'mL'))
      ),
      alarm
    );

    root.replaceChildren(h('div', { class: 'w-grid' },
      h('div', {},
        sexButtons(),
        row('Height', height, htOut, 'cm'),
        row('Plateau pressure', plateau, plOut, 'cmH2O'),
        h('div', { class: 'w-choices' }, exampleBtn),
        h('p', { class: 'w-note' }, 'Men: 50.0 + 0.91 × (height in cm − 152.4). Women: 45.5 + 0.91 × (height in cm − 152.4). Volumes are that weight times 6 mL/kg, or 4 mL/kg if plateau stays above 30 cmH2O. Teaching calculator, not an order.')
      ),
      screen
    ));
    paint();
  })();

  /* ---- dead space and alveolar ventilation ---- */
  (function gas() {
    const root = document.querySelector('#w-vent-gas .w-body');
    if (!root) return;
    const state = { pattern: 'ards' };
    const vt = h('input', { id: 'gas-vt', type: 'range', min: '200', max: '1000', step: '10', value: '300' });
    const vd = h('input', { id: 'gas-vd', type: 'range', min: '50', max: '450', step: '10', value: '200' });
    const rr = h('input', { id: 'gas-rr', type: 'range', min: '6', max: '36', step: '1', value: '20' });
    const vtOut = h('output', { for: 'gas-vt' }, '300');
    const vdOut = h('output', { for: 'gas-vd' }, '200');
    const rrOut = h('output', { for: 'gas-rr' }, '20');
    const stRatio = h('b', {}, '—');
    const stVe = h('b', {}, '—');
    const stVa = h('b', {}, '—');
    const status = h('span', { class: 'mon-state' }, 'VA');
    const alarm = h('p', { class: 'mon-alarm is-ok' });
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 360 88');
    svg.setAttribute('class', 'mon-wave w-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Teaching trace. Shorter swings mean a higher dead-space fraction.');
    path.setAttribute('fill', 'none');
    svg.append(path);

    function row(label, input, output, unit) {
      return h('div', { class: 'w-row' },
        h('label', { for: input.id }, label),
        h('span', {}, output, ' ', unit),
        input);
    }

    function choices() {
      const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Which physiology to interpret' });
      [['ards', 'ARDS low VT'], ['obst', 'Severe obstruction']].forEach(([id, label]) => {
        const b = h('button', { type: 'button', 'aria-pressed': state.pattern === id ? 'true' : 'false' }, label);
        b.addEventListener('click', () => {
          state.pattern = id;
          box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
          paint();
        });
        box.append(b);
      });
      return h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Same equation, two strategies from the chapter'), box);
    }

    function preset(label, vals, pattern) {
      const b = h('button', { type: 'button' }, label);
      b.addEventListener('click', () => {
        vt.value = String(vals.vt);
        vd.value = String(vals.vd);
        rr.value = String(vals.rr);
        state.pattern = pattern;
        const box = root.querySelector('[aria-label="Which physiology to interpret"]');
        if (box) box.querySelectorAll('button').forEach((x) => {
          const on = (pattern === 'ards' && x.textContent.indexOf('ARDS') === 0) || (pattern === 'obst' && x.textContent.indexOf('Severe') === 0);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        paint();
      });
      return b;
    }

    function paint() {
      const tidal = num(vt, 300, 200, 1000);
      const dead = num(vd, 200, 50, 450);
      const rate = num(rr, 20, 6, 36);
      vtOut.textContent = String(Math.round(tidal));
      vdOut.textContent = String(Math.round(dead));
      rrOut.textContent = String(Math.round(rate));
      const ratio = tidal > 0 ? dead / tidal : 1;
      const capped = Math.max(0, Math.min(1, ratio));
      const ve = rate * tidal / 1000;
      const va = ve * (1 - capped);
      const show = tidal === 300 && dead === 200 ? '0.66' : capped.toFixed(2);
      stRatio.textContent = Number.isFinite(capped) ? show : '—';
      stVe.textContent = ve.toFixed(1);
      stVa.textContent = va.toFixed(1);
      const book = tidal === 500 && dead === 150
        ? ' This is the chapter’s normal example: 150 mL in a 500 mL breath, VD/VT 0.3.'
        : tidal === 300 && dead === 200
          ? ' This is the chapter’s ARDS example. 200/300 is printed as 0.66.'
          : '';
      let warn = false;
      let text;
      if (dead >= tidal) {
        warn = true;
        text = 'Dead space is at least the tidal volume, so the equation gives no alveolar ventilation. That is outside the chapter’s examples (0.3 and 0.66).';
      } else if (state.pattern === 'obst') {
        const rateHi = rate > 12;
        const veHi = ve > 11;
        warn = rateHi || veHi;
        let fit;
        if (rateHi && veHi) {
          fit = 'Both the rate and the minute ventilation are above the chapter’s strategy. Higher minute ventilation usually worsens hyperinflation and VD/VT, so hypercapnia and barotrauma can get worse.';
        } else if (veHi) {
          fit = 'Minute ventilation is above ~10 L/min. Higher minute ventilation usually worsens hyperinflation and can cause barotrauma.';
        } else if (rateHi) {
          fit = 'The rate is above the usual 9–12 breaths/min. Raising the rate increases minute ventilation, and that often worsens gas trapping in severe obstruction.';
        } else if (rate < 9) {
          fit = 'The rate is below the usual 9–12 breaths/min. The harm the chapter names is from going higher, not from a lower rate.';
        } else if (ve < 8) {
          fit = 'The rate is inside 9–12. Minute ventilation is under the ~10 L/min this strategy maintains. The harm the chapter names is from going higher.';
        } else {
          fit = 'The rate is inside 9–12 and minute ventilation is near 10 L/min. That is how the chapter limits gas trapping.';
        }
        text = `Obstructive target: rate usually 9–12 breaths/min, moderate tidal volumes 7–9 mL/kg, minute ventilation ~10 L/min. This breath is rate ${Math.round(rate)} and VE ${ve.toFixed(1)} L/min. ${fit} After the initial intubation, average Paco2 is 65 mmHg and blood pH is 7.20. Permissive hypercapnia is often tolerated down to a pH of 7.2.`;
      } else {
        warn = capped >= 0.6 || rate > 30;
        text = `ARDS low-tidal-volume ventilation often needs rates up to 30 breaths/min. Permissive hypercapnia is often tolerated down to a pH of 7.2. VD/VT here is ${show}.`
          + (capped >= 0.6 ? ' A fraction this high is where the chapter says hypercapnia develops easily.' : '')
          + (rate > 30 ? ' The rate is above the 30 breaths/min ceiling named for this strategy.' : '')
          + book;
      }
      status.textContent = warn ? 'Watch CO2' : 'VA steady';
      status.className = 'mon-state' + (warn ? ' is-alarm' : '');
      path.setAttribute('d', wavePath(48 * (1 - capped) + 8, Math.max(2, Math.round(rate / 8))));
      path.setAttribute('class', warn ? 'is-alarm' : '');
      const tile = root.querySelector('[data-vital="ratio"]');
      if (tile) tile.classList.toggle('is-alarm', warn);
      alarm.className = 'mon-alarm ' + (warn ? 'is-alarm' : 'is-ok');
      alarm.textContent = `VA = VE (1 − VD/VT) = ${va.toFixed(1)} L/min. ${text}`;
    }

    [vt, vd, rr].forEach((el) => el.addEventListener('input', paint));

    root.replaceChildren(h('div', { class: 'w-grid' },
      h('div', {},
        choices(),
        row('Tidal volume', vt, vtOut, 'mL'),
        row('Dead space', vd, vdOut, 'mL'),
        row('Respiratory rate', rr, rrOut, '/min'),
        h('div', { class: 'w-choices' },
          preset('Normal 500/150', { vt: 500, vd: 150, rr: 14 }, 'ards'),
          preset('ARDS 300/200', { vt: 300, vd: 200, rr: 24 }, 'ards'),
          preset('Obstruction ~10 L', { vt: 1000, vd: 200, rr: 10 }, 'obst')
        ),
        h('p', { class: 'w-note' }, 'VE is rate times tidal volume. Normal dead space in the chapter is about 150 mL (~2 mL/kg). The obstructive preset is 1000 mL at 10 breaths/min so minute ventilation is 10 L/min. Whether 1000 mL is inside 7–9 mL/kg depends on weight, which this module does not ask.')
      ),
      h('div', { class: 'mon-screen' },
        h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'CO2 · VA'), status),
        svg,
        h('div', { class: 'mon-vitals' },
          h('div', { class: 'mon-vital', 'data-vital': 'ratio' }, h('span', { class: 'mon-ch' }, 'VD/VT'), stRatio, h('small', {}, 'fraction')),
          h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'VE'), stVe, h('small', {}, 'L/min')),
          h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'VA'), stVa, h('small', {}, 'L/min'))
        ),
        alarm
      )
    ));
    paint();
  })();

  /* ---- liberation path, Fig. 313-4 ---- */
  (function liberate() {
    const root = document.querySelector('#w-liberate .w-body');
    if (!root) return;
    const readyItems = [
      ['process', 'Underlying process improved'],
      ['awake', 'Awake, largely off sedation'],
      ['fio2', 'Fio2 at or below 0.5'],
      ['peep', 'PEEP below 8 cmH2O'],
      ['sao', 'Sao2 above 88%'],
      ['hemo', 'Stable hemodynamics'],
      ['cough', 'Manageable secretions and an adequate cough']
    ];
    const sbtItems = [
      ['comfort', 'Comfortable: no marked anxiety or diaphoresis'],
      ['rate', 'Respiratory rate below 35'],
      ['sat', 'Sao2 above 90%'],
      ['sbp', 'Systolic pressure between 90 and 180 mmHg'],
      ['hr', 'Heart-rate change below 20%']
    ];
    const riskItems = [
      ['age', 'Age over 65'],
      ['chf', 'Congestive heart failure'],
      ['copd', 'COPD'],
      ['apache', 'APACHE-II score over 12'],
      ['bmi', 'BMI over 30'],
      ['secr', 'Significant secretions'],
      ['comorb', 'More than two medical comorbidities'],
      ['days', 'More than 7 days on the ventilator']
    ];
    const state = { co2: 'no' };

    function checks(items, group) {
      return items.map(([id, label]) => {
        const input = h('input', { type: 'checkbox', id: 'lib-' + id, 'data-group': group });
        input.addEventListener('change', paint);
        return h('label', { class: 'w-check' }, input, h('span', {}, label));
      });
    }

    function setGroup(group, on) {
      root.querySelectorAll(`input[data-group="${group}"]`).forEach((el) => { el.checked = on; });
    }

    const co2Box = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Hypercapnia after extubation' });
    [['no', 'No hypercapnia'], ['yes', 'Hypercapnia']].forEach(([id, label]) => {
      const b = h('button', { type: 'button', 'aria-pressed': state.co2 === id ? 'true' : 'false' }, label);
      b.addEventListener('click', () => {
        state.co2 = id;
        co2Box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        paint();
      });
      co2Box.append(b);
    });

    const status = h('span', { class: 'mon-state is-alarm' }, 'Stay on');
    const alarm = h('p', { class: 'mon-alarm is-alarm' });
    const stStep = h('b', {}, 'Screen');
    const stPass = h('b', {}, '—');
    const stNext = h('b', {}, 'Vent');

    function checked(group) {
      return [...root.querySelectorAll(`input[data-group="${group}"]`)].filter((el) => el.checked);
    }
    function allOn(group, n) {
      return checked(group).length === n;
    }
    function labels(group) {
      return [...root.querySelectorAll(`input[data-group="${group}"]`)]
        .filter((el) => !el.checked)
        .map((el) => (el.parentElement ? el.parentElement.textContent.trim() : ''));
    }

    function paint() {
      const ready = allOn('ready', readyItems.length);
      const passed = allOn('sbt', sbtItems.length);
      const risks = checked('risk');
      let step = 'Screen';
      let pass = 'No';
      let next = 'Vent';
      let alarmOn = true;
      let text;
      if (!ready) {
        const miss = labels('ready');
        text = `Not ready to extubate. Fig. 313-4 sends a “no” back to continued mechanical ventilation. Still missing: ${miss.join('; ')}.`;
      } else if (!passed) {
        step = 'SBT';
        const miss = labels('sbt');
        text = `Daily screen is met, so run the spontaneous breathing trial: usually 5–7 cmH2O for 30–120 minutes. It is not a pass yet. Unmet: ${miss.join('; ')}. A failed trial means continued ventilation. Look for myopathy, polyneuropathy, ischemia, heart failure, volume overload, delirium, malnutrition, and low phosphate, potassium, or magnesium.`;
      } else if (risks.length || state.co2 === 'yes') {
        step = 'Extubate';
        pass = 'Yes';
        next = state.co2 === 'yes' ? 'NIV' : 'HF or NIV';
        alarmOn = false;
        const why = risks.map((el) => el.parentElement.textContent.trim()).join('; ');
        text = `Passed SBT: greater than 70% chance of successful extubation. High-risk features${why ? ` (${why})` : ''} call for immediate high-flow oxygen or noninvasive ventilation, which lowers reintubation. `
          + (state.co2 === 'yes'
            ? 'Hypercapnia after extubation is an indication for NIV.'
            : 'Without hypercapnia, high-flow oxygen may be preferable: similar protection against reintubation, and usually more comfortable than NIV.');
      } else {
        step = 'Extubate';
        pass = 'Yes';
        next = 'Off';
        alarmOn = false;
        text = 'Passed SBT and none of the chapter’s high-risk markers are checked. Greater than 70% chance of successful extubation. The algorithm’s success box is stable breathing off the ventilator. Do not delay for a Tobin index, minute ventilation, or negative inspiratory force once the trial itself is a pass.';
      }
      stStep.textContent = step;
      stPass.textContent = pass;
      stNext.textContent = next;
      status.textContent = alarmOn ? 'Stay on' : 'Ready';
      status.className = 'mon-state' + (alarmOn ? ' is-alarm' : '');
      alarm.className = 'mon-alarm ' + (alarmOn ? 'is-alarm' : 'is-ok');
      alarm.textContent = text;
      const tile = root.querySelector('[data-vital="pass"]');
      if (tile) tile.classList.toggle('is-alarm', pass !== 'Yes');
    }

    function mark(label, group, on) {
      const b = h('button', { type: 'button' }, label);
      b.addEventListener('click', () => { setGroup(group, on); paint(); });
      return b;
    }

    root.replaceChildren(h('div', { class: 'w-grid' },
      h('div', {},
        h('p', { class: 'w-note' }, 'Ready for a spontaneous breathing trial?'),
        ...checks(readyItems, 'ready'),
        h('p', { class: 'w-note' }, 'Trial observations. Check only what is truly passed.'),
        ...checks(sbtItems, 'sbt'),
        h('p', { class: 'w-note' }, 'High risk of failing extubation even after a pass'),
        ...checks(riskItems, 'risk'),
        h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'If extubated, is there hypercapnia?'), co2Box),
        h('div', { class: 'w-choices' },
          mark('Pass the daily screen', 'ready', true),
          mark('Pass the trial', 'sbt', true),
          mark('Clear all', 'ready', false)
        )
      ),
      h('div', { class: 'mon-screen' },
        h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'SBT · path'), status),
        h('div', { class: 'mon-vitals' },
          h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'Step'), stStep, h('small', {}, 'now')),
          h('div', { class: 'mon-vital', 'data-vital': 'pass' }, h('span', { class: 'mon-ch' }, 'SBT'), stPass, h('small', {}, 'pass')),
          h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'Next'), stNext, h('small', {}, 'support'))
        ),
        alarm
      )
    ));
    const clear = [...root.querySelectorAll('.w-choices button')].find((b) => b.textContent === 'Clear all');
    if (clear) clear.addEventListener('click', () => { setGroup('sbt', false); setGroup('risk', false); paint(); });
    paint();
  })();
});
