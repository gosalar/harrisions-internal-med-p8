/* Chapter 314, page 1: oxygen content, Table 314-2 profiles, shock index and qSOFA. */
Site.ready(() => {
  const { h } = Site;

  function clamp(n, min, max, fallback) {
    const x = Number(n);
    if (!Number.isFinite(x)) return fallback;
    return Math.max(min, Math.min(max, x));
  }

  function fmt(n, digits) {
    if (!Number.isFinite(n)) return '–';
    return n.toFixed(digits);
  }

  function wavePath(amp) {
    const a = Math.max(6, Math.min(34, amp));
    const base = 64;
    const peak = Math.max(6, base - a);
    const cycles = 4;
    const span = 360 / cycles;
    let d = 'M0 ' + base;
    for (let c = 0; c < cycles; c++) {
      const x = c * span;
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

  function rangeRow(id, label, min, max, step, value, unit) {
    const input = h('input', { id, type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
    const out = h('output', { for: id }, String(value));
    const row = h('div', { class: 'w-row' },
      h('label', { for: id }, label),
      h('span', {}, out, unit ? ' ' + unit : ''),
      input);
    return { row, input, out };
  }

  function choiceRow(label, options, current, onPick) {
    const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': label });
    const buttons = options.map((opt) => {
      const b = h('button', {
        type: 'button',
        'aria-pressed': opt.id === current ? 'true' : 'false'
      }, opt.label);
      b.addEventListener('click', () => {
        buttons.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        onPick(opt.id);
      });
      box.append(b);
      return b;
    });
    return h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, label), box);
  }

  /* ----- arterial content ----- */
  (function setupContent() {
    const root = document.querySelector('#w-cao2 .w-body');
    if (!root) return;
    const hb = rangeRow('cao-hb', 'Hemoglobin', 4, 20, 0.5, 15, 'g/dL');
    const sat = rangeRow('cao-sat', 'SaO₂ fraction', 0.5, 1, 0.01, 0.98, '');
    const pa = rangeRow('cao-pa', 'PaO₂', 40, 600, 5, 100, 'mmHg');
    const co = rangeRow('cao-co', 'Cardiac output', 1, 12, 0.5, 5, 'L/min');
    let mistake = false;

    const wave = svgWave('Sketch of arterial content. Taller when content is higher. Not a patient tracing.');
    const vBound = h('b', {}, '–');
    const vDiss = h('b', {}, '–');
    const vTot = h('b', {}, '–');
    const vProd = h('b', {}, '–');
    const tile = (name, node, unit) => h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, name), node, h('small', {}, unit));
    const tBound = tile('Bound', vBound, 'mL/dL');
    const tDiss = tile('Dissolved', vDiss, 'mL/dL');
    const tTot = tile('CaO₂', vTot, 'mL/dL');
    const tProd = tile('Product', vProd, 'CO × content');
    const state = h('span', { class: 'mon-state' }, 'Content');
    const alarm = h('p', { class: 'mon-alarm', 'aria-live': 'polite' });

    function setPressed(group, onId) {
      group.querySelectorAll('button').forEach((b) => {
        b.setAttribute('aria-pressed', b.dataset.preset === onId ? 'true' : 'false');
      });
    }

    const presets = h('div', { class: 'w-choices presets', role: 'group', 'aria-label': 'Content examples' });
    [
      { id: 'book', label: 'Printed example', hb: 15, sat: 0.98, pa: 100 },
      { id: 'anemia', label: 'Hemoglobin 7', hb: 7, sat: 0.98, pa: 100 },
      { id: 'hypox', label: 'Low saturation', hb: 15, sat: 0.8, pa: 50 },
      { id: 'pao', label: 'PaO₂ 500 only', hb: 15, sat: 1, pa: 500 }
    ].forEach((p) => {
      const b = h('button', { type: 'button', 'data-preset': p.id, 'aria-pressed': 'false' }, p.label);
      b.addEventListener('click', () => {
        mistake = false;
        mistakeBtn.setAttribute('aria-pressed', 'false');
        hb.input.value = String(p.hb);
        sat.input.value = String(p.sat);
        pa.input.value = String(p.pa);
        setPressed(presets, p.id);
        paint();
      });
      presets.append(b);
    });

    const mistakeBtn = h('button', { type: 'button', 'aria-pressed': 'false' }, 'Enter saturation as a percent');
    mistakeBtn.addEventListener('click', () => {
      mistake = mistakeBtn.getAttribute('aria-pressed') !== 'true';
      mistakeBtn.setAttribute('aria-pressed', mistake ? 'true' : 'false');
      setPressed(presets, '');
      paint();
    });

    function paint() {
      const hbV = clamp(hb.input.value, 4, 20, 15);
      const satV = clamp(sat.input.value, 0.5, 1, 0.98);
      const paV = clamp(pa.input.value, 40, 600, 100);
      const coV = clamp(co.input.value, 1, 12, 5);
      hb.out.textContent = fmt(hbV, hbV % 1 === 0 ? 0 : 1);
      sat.out.textContent = fmt(satV, 2) + ' (' + Math.round(satV * 100) + '%)';
      pa.out.textContent = String(Math.round(paV));
      co.out.textContent = fmt(coV, coV % 1 === 0 ? 0 : 1);

      const usedSat = mistake ? satV * 100 : satV;
      const bound = hbV * 1.34 * usedSat;
      const dissolved = paV * 0.003;
      const total = bound + dissolved;
      const product = coV * total;

      vBound.textContent = fmt(bound, mistake ? 0 : 1);
      vDiss.textContent = fmt(dissolved, 1);
      vTot.textContent = fmt(total, mistake ? 0 : 1);
      vProd.textContent = fmt(product, mistake ? 0 : 1);
      wave.path.setAttribute('d', wavePath(mistake ? 34 : (total / 20) * 28));

      tTot.classList.toggle('is-alarm', mistake);
      tBound.classList.toggle('is-alarm', mistake);
      tTot.classList.toggle('is-warn', !mistake && (hbV <= 8 || satV < 0.9));
      wave.path.classList.toggle('is-alarm', mistake);
      state.className = 'mon-state' + (mistake ? ' is-alarm' : (hbV <= 8 || satV < 0.9 ? ' is-warn' : ''));
      alarm.className = 'mon-alarm' + (mistake ? ' is-alarm' : ' is-ok');

      if (mistake) {
        state.textContent = 'Percent error';
        alarm.textContent = 'SaO₂ was entered as ' + fmt(usedSat, 0) + ' instead of ' + fmt(satV, 2) + '. The hemoglobin term is about 100 times too large. In CaO₂ = (Hb × 1.34 × SaO₂) + (PaO₂ × 0.003), saturation is a fraction of 1.';
      } else if (paV >= 300 && satV >= 0.97) {
        state.textContent = 'Dissolved small';
        alarm.textContent = 'Content is ' + fmt(total, 1) + ' mL/dL. Dissolved oxygen is only ' + fmt(dissolved, 1) + ' mL/dL (PaO₂ × 0.003). Hemoglobin is nearly saturated, so this high PaO₂ adds little. Cardiac output multiplies the whole content: DO₂ = CO × CaO₂.';
      } else if (hbV <= 8) {
        state.textContent = 'Low hemoglobin';
        alarm.textContent = 'Content is ' + fmt(total, 1) + ' mL/dL because hemoglobin is ' + fmt(hbV, 1) + ' g/dL. Saturation cannot make up for missing hemoglobin. Delivery still equals cardiac output times this content.';
      } else if (satV < 0.9) {
        state.textContent = 'Low saturation';
        alarm.textContent = 'Content is ' + fmt(total, 1) + ' mL/dL. The bound term uses SaO₂ ' + fmt(satV, 2) + ', not a percent. Dissolved oxygen remains ' + fmt(dissolved, 1) + ' mL/dL.';
      } else {
        state.textContent = 'Content';
        alarm.textContent = 'Content is ' + fmt(total, 1) + ' mL/dL. Bound oxygen is ' + fmt(bound, 1) + ' and dissolved oxygen is ' + fmt(dissolved, 1) + ' (PaO₂ × 0.003). The printed example (15 g/dL, SaO₂ 0.98, PaO₂ 100) is about 20.0 mL/dL, with 0.3 dissolved. CO × CaO₂ is the book product, not a converted mL/min.';
      }
    }

    [hb, sat, pa, co].forEach((r) => r.input.addEventListener('input', () => {
      setPressed(presets, '');
      paint();
    }));

    const screen = h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'CaO₂'), state),
      wave.svg,
      h('div', { class: 'mon-vitals' }, tBound, tDiss, tTot, tProd),
      alarm);
    root.replaceChildren(
      h('p', { class: 'w-note' }, 'Constants from this chapter: 1.34 mL per gram of hemoglobin, and 0.003 × PaO₂ for dissolved oxygen. SaO₂ is a fraction of 1.'),
      h('div', { class: 'w-grid' },
        h('div', {}, hb.row, sat.row, pa.row, co.row, presets, h('div', { class: 'w-choices' }, mistakeBtn)),
        screen));
    paint();
  })();

  /* ----- Table 314-2 matcher ----- */
  (function setupProfile() {
    const root = document.querySelector('#w-profile .w-body');
    if (!root) return;
    const state = { cvp: 'low', pcwp: 'low', co: 'high', svr: 'low' };
    const wave = svgWave('Arterial sketch. Wider when cardiac output is high and resistance is low.');
    const vCvp = h('b', {}, 'Low');
    const vWedge = h('b', {}, 'Low');
    const vCo = h('b', {}, 'High');
    const vSvr = h('b', {}, 'Low');
    const tile = (name, node) => h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, name), node, h('small', {}, 'direction'));
    const tiles = {
      cvp: tile('CVP', vCvp),
      pcwp: tile('PCWP', vWedge),
      co: tile('CO', vCo),
      svr: tile('SVR', vSvr)
    };
    const status = h('span', { class: 'mon-state' }, 'Profile');
    const alarm = h('p', { class: 'mon-alarm', 'aria-live': 'polite' });

    function word(v) { return v === 'high' ? 'High' : 'Low'; }

    function paint() {
      vCvp.textContent = word(state.cvp);
      vWedge.textContent = word(state.pcwp);
      vCo.textContent = word(state.co);
      vSvr.textContent = word(state.svr);
      const wide = state.co === 'high' && state.svr === 'low';
      wave.path.setAttribute('d', wavePath(wide ? 32 : 14));
      wave.path.classList.toggle('is-alarm', !wide && state.co === 'low');

      const dist = state.cvp === 'low' && state.pcwp === 'low' && state.co === 'high' && state.svr === 'low';
      const card = state.cvp === 'high' && state.pcwp === 'high' && state.co === 'low' && state.svr === 'high';
      const hypo = state.cvp === 'low' && state.pcwp === 'low' && state.co === 'low' && state.svr === 'high';
      const obst = state.cvp === 'high' && state.co === 'low' && state.svr === 'high';

      let name = 'No single row';
      let text = 'This combination is not one row of Table 314-2. Mixed shock is common: sepsis can start as distributive shock and then add a sepsis-induced cardiomyopathy.';
      let tone = 'warn';
      if (dist) {
        name = 'Distributive';
        text = 'Table 314-2: distributive shock is the only row with cardiac output up and SVR down. CVP and PCWP are down. Sepsis is the most common cause. Neurogenic shock is the exception that lowers output by venous pooling.';
        tone = 'ok';
      } else if (card) {
        name = 'Cardiogenic or obstructive';
        text = 'CVP up, PCWP up, cardiac output down, SVR up fits cardiogenic shock. It also fits the high-wedge reading of obstructive shock, because that PCWP cell is printed down or up. Tamponade is the obstructive cause that raises the wedge. Pulmonary embolism is in the decreased-wedge group.';
        tone = 'warn';
      } else if (obst && state.pcwp === 'low') {
        name = 'Obstructive';
        text = 'CVP up, PCWP down, cardiac output down, SVR up. That is the decreased-wedge obstructive pattern. Hypovolemic shock also has a low wedge, but its CVP is low. Cardiogenic shock raises the wedge. Pulmonary embolism is in this decreased group. Tamponade is the obstructive cause that raises the wedge instead.';
        tone = 'ok';
      } else if (hypo) {
        name = 'Hypovolemic';
        text = 'CVP down, PCWP down, cardiac output down, SVR up. Preload is reduced. That is the hypovolemic row. Hemorrhage is the most common cause; emesis, diarrhea, osmotic diuresis, and skin loss do the same thing to filling pressure.';
        tone = 'ok';
      }
      status.textContent = name;
      status.className = 'mon-state' + (tone === 'ok' ? '' : ' is-warn');
      alarm.className = 'mon-alarm' + (tone === 'ok' ? ' is-ok' : '');
      alarm.textContent = text;
      tiles.co.classList.toggle('is-alarm', state.co === 'low');
      tiles.co.classList.toggle('is-warn', false);
    }

    const controls = h('div', {},
      choiceRow('CVP', [{ id: 'low', label: 'CVP low' }, { id: 'high', label: 'CVP high' }], state.cvp, (id) => { state.cvp = id; paint(); }),
      choiceRow('PCWP', [{ id: 'low', label: 'PCWP low' }, { id: 'high', label: 'PCWP high' }], state.pcwp, (id) => { state.pcwp = id; paint(); }),
      choiceRow('Cardiac output', [{ id: 'low', label: 'Output low' }, { id: 'high', label: 'Output high' }], state.co, (id) => { state.co = id; paint(); }),
      choiceRow('SVR', [{ id: 'low', label: 'SVR low' }, { id: 'high', label: 'SVR high' }], state.svr, (id) => { state.svr = id; paint(); }));

    const screen = h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'Profile'), status),
      wave.svg,
      h('div', { class: 'mon-vitals' }, tiles.cvp, tiles.pcwp, tiles.co, tiles.svr),
      alarm);
    root.replaceChildren(
      h('p', { class: 'w-note' }, 'Directions are the arrows in Table 314-2. Obstructive PCWP is printed as down or up, so a high wedge overlaps cardiogenic shock.'),
      h('div', { class: 'w-grid' }, controls, screen));
    paint();
  })();

  /* ----- shock index and qSOFA ----- */
  (function setupScores() {
    const root = document.querySelector('#w-scores .w-body');
    if (!root) return;
    const hr = rangeRow('si-hr', 'Heart rate', 40, 180, 1, 70, '/min');
    const sbp = rangeRow('si-sbp', 'Systolic pressure', 60, 200, 1, 100, 'mmHg');
    const rr = rangeRow('si-rr', 'Respiratory rate', 8, 45, 1, 18, '/min');
    const gcs = rangeRow('si-gcs', 'Glasgow Coma Scale', 3, 15, 1, 15, '');
    const wave = svgWave('Heart-rate sketch for the shock index. Not a diagnostic rhythm.');
    const vSi = h('b', {}, '–');
    const vQ = h('b', {}, '–');
    const tSi = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'SI'), vSi, h('small', {}, 'HR/SBP'));
    const tQ = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'qSOFA'), vQ, h('small', {}, 'points'));
    const status = h('span', { class: 'mon-state' }, 'Scores');
    const alarm = h('p', { class: 'mon-alarm', 'aria-live': 'polite' });
    const bits = h('p', { class: 'w-note' });

    function apply(preset) {
      hr.input.value = String(preset.hr);
      sbp.input.value = String(preset.sbp);
      rr.input.value = String(preset.rr);
      gcs.input.value = String(preset.gcs);
      paint();
    }

    const presets = h('div', { class: 'w-choices presets', role: 'group', 'aria-label': 'Score examples' });
    [
      { id: 'rest', label: 'Normal band', hr: 70, sbp: 100, rr: 18, gcs: 15 },
      { id: 'bleed', label: 'Hemorrhage pattern', hr: 120, sbp: 80, rr: 20, gcs: 15 },
      { id: 'q2', label: 'qSOFA of 2', hr: 80, sbp: 96, rr: 24, gcs: 15 },
      { id: 'edge', label: 'SI of 0.9', hr: 90, sbp: 100, rr: 16, gcs: 15 }
    ].forEach((p) => {
      const b = h('button', { type: 'button' }, p.label);
      b.addEventListener('click', () => apply(p));
      presets.append(b);
    });

    function paint() {
      const hrV = clamp(hr.input.value, 40, 180, 70);
      const sbpV = clamp(sbp.input.value, 60, 200, 100);
      const rrV = clamp(rr.input.value, 8, 45, 18);
      const gcsV = clamp(gcs.input.value, 3, 15, 15);
      hr.out.textContent = String(Math.round(hrV));
      sbp.out.textContent = String(Math.round(sbpV));
      rr.out.textContent = String(Math.round(rrV));
      gcs.out.textContent = String(Math.round(gcsV));

      const si = hrV / sbpV;
      const pSbp = sbpV < 100 ? 1 : 0;
      const pRr = rrV > 22 ? 1 : 0;
      const pGcs = gcsV < 15 ? 1 : 0;
      const q = pSbp + pRr + pGcs;
      const siHi = si > 0.9;
      const siNorm = si >= 0.5 && si <= 0.7 + 1e-9;
      const qHi = q >= 2;

      vSi.textContent = fmt(si, 2);
      vQ.textContent = String(q);
      tSi.classList.toggle('is-alarm', siHi);
      tSi.classList.toggle('is-warn', !siHi && !siNorm);
      tQ.classList.toggle('is-alarm', qHi);
      wave.path.setAttribute('d', wavePath(Math.max(8, Math.min(32, (hrV / 180) * 30))));
      wave.path.classList.toggle('is-alarm', siHi || qHi);

      const parts = [];
      parts.push('SBP ' + (pSbp ? 'is under 100 (1 point)' : 'is not under 100 (0)'));
      parts.push('respiratory rate ' + (pRr ? 'is over 22 (1 point)' : 'is not over 22 (0)'));
      parts.push('Glasgow Coma Scale ' + (pGcs ? 'is under 15 (1 point)' : 'is not under 15 (0)'));
      bits.textContent = 'qSOFA points: ' + parts.join('; ') + '.';

      let siSentence;
      if (siHi) siSentence = 'Shock index is ' + fmt(si, 2) + ', over 0.9. In hemorrhagic shock this chapter treats that elevation as a proposed marker of transfusion need and critical bleeding, more sensitive than heart rate or blood pressure alone, and as a flag for postintubation hypotension.';
      else if (siNorm) siSentence = 'Shock index is ' + fmt(si, 2) + ', inside the normal band of 0.5–0.7.';
      else if (si < 0.5) siSentence = 'Shock index is ' + fmt(si, 2) + ', below the normal band of 0.5–0.7. The elevated cutoff on this page is over 0.9, not this low value.';
      else siSentence = 'Shock index is ' + fmt(si, 2) + '. That is above 0.5–0.7 but not over 0.9, so it is not the elevated shock index defined here. A value of exactly 0.9 is not greater than 0.9.';

      let qSentence;
      if (qHi) qSentence = ' qSOFA is ' + q + ', which meets ≥2. With concern for infection, this chapter associates that score with a greater risk of death or a prolonged ICU stay. A 2026 update on this page no longer prefers qSOFA as the single sepsis screen.';
      else qSentence = ' qSOFA is ' + q + ', under 2. The higher-risk threshold in this chapter is ≥2, and only together with concern for infection.';

      const hot = siHi || qHi;
      status.textContent = hot ? (siHi && qHi ? 'Both high' : (siHi ? 'SI high' : 'qSOFA high')) : 'Below cutoffs';
      status.className = 'mon-state' + (hot ? ' is-alarm' : '');
      alarm.className = 'mon-alarm' + (hot ? ' is-alarm' : ' is-ok');
      alarm.textContent = siSentence + qSentence;
    }

    [hr, sbp, rr, gcs].forEach((r) => r.input.addEventListener('input', paint));

    const screen = h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'Scores'), status),
      wave.svg,
      h('div', { class: 'mon-vitals' }, tSi, tQ),
      alarm);
    root.replaceChildren(
      h('p', { class: 'w-note' }, 'Normal shock index is 0.5–0.7. Elevated is over 0.9. qSOFA points are SBP <100, respiratory rate >22, and Glasgow Coma Scale <15.'),
      h('div', { class: 'w-grid' },
        h('div', {}, hr.row, sbp.row, rr.row, gcs.row, presets, bits),
        screen));
    paint();
  })();
});
