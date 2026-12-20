/* Chapter 311 page 1: SOFA/qSOFA, the shock pathway in Figure 311-2, and the SBT rules. */
Site.ready(() => {
  const { h } = Site;

  function num(el, fallback, lo, hi) {
    const n = Number(el.value);
    const x = Number.isFinite(n) ? n : fallback;
    return Math.max(lo, Math.min(hi, x));
  }

  function choiceRow(label, name, options, state, onPick) {
    const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': label });
    options.forEach((opt) => {
      const b = h('button', {
        type: 'button',
        'data-v': opt.id,
        'aria-pressed': state[name] === opt.id ? 'true' : 'false'
      }, opt.label);
      b.addEventListener('click', () => {
        state[name] = opt.id;
        Array.from(box.querySelectorAll('button')).forEach((x) => {
          x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
        });
        onPick();
      });
      box.append(b);
    });
    return h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, label), box);
  }

  function wave(rate, amp, alarm) {
    const cycles = Math.max(2, Math.min(6, Math.round(rate / 30)));
    const span = 360 / cycles;
    const base = 62;
    const a = Math.max(8, Math.min(34, amp));
    let d = 'M0 ' + base;
    for (let c = 0; c < cycles; c++) {
      const x = c * span;
      const peak = Math.max(4, base - a);
      const notch = Math.max(4, base - a * 0.4);
      d += ' L' + (x + span * 0.18).toFixed(1) + ' ' + base;
      d += ' L' + (x + span * 0.3).toFixed(1) + ' ' + peak.toFixed(1);
      d += ' L' + (x + span * 0.42).toFixed(1) + ' ' + notch.toFixed(1);
      d += ' L' + (x + span * 0.72).toFixed(1) + ' ' + base;
    }
    d += ' L360 ' + base;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('class', alarm ? 'is-alarm' : '');
    return path;
  }

  function screenSvg(path) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 360 88');
    svg.setAttribute('class', 'mon-wave w-svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(path);
    return svg;
  }

  /* --------------------------------------------------------------- SOFA */
  (function sofa() {
    const root = document.querySelector('#w-sofa .w-body');
    if (!root) return;

    const organs = [
      ['resp', 'Respiration · PaO₂/FiO₂', [
        ['0', '0 · ≥400 mmHg (53.3 kPa)'],
        ['1', '1 · <400 (53.3)'],
        ['2', '2 · <300 (40)'],
        ['3', '3 · <200 (26.7) with respiratory support'],
        ['4', '4 · <100 (13.3) with respiratory support']
      ]],
      ['coag', 'Coagulation · platelets ×10³/μL', [
        ['0', '0 · ≥150'],
        ['1', '1 · <150'],
        ['2', '2 · <100'],
        ['3', '3 · <50'],
        ['4', '4 · <20']
      ]],
      ['liver', 'Liver · bilirubin mg/dL', [
        ['0', '0 · <1.2'],
        ['1', '1 · 1.2–1.9'],
        ['2', '2 · 2.0–5.9'],
        ['3', '3 · 6.0–11.9'],
        ['4', '4 · >12.0']
      ]],
      ['cv', 'Cardiovascular', [
        ['0', '0 · MAP ≥70 mmHg'],
        ['1', '1 · MAP <70 mmHg'],
        ['2', '2 · dopamine <5 or dobutamine (any dose)'],
        ['3', '3 · dopamine 5.1–15, or epinephrine or norepinephrine ≤0.1'],
        ['4', '4 · dopamine >15, or epinephrine or norepinephrine >0.1']
      ]],
      ['cns', 'Central nervous system · GCS', [
        ['0', '0 · GCS 15'],
        ['1', '1 · 13–14'],
        ['2', '2 · 10–12'],
        ['3', '3 · 6–9'],
        ['4', '4 · <6']
      ]],
      ['renal', 'Renal · creatinine or urine output', [
        ['0', '0 · creatinine <1.2 mg/dL'],
        ['1', '1 · 1.2–1.9'],
        ['2', '2 · 2.0–3.4'],
        ['3', '3 · 3.5–4.9 or urine <500 mL/d'],
        ['4', '4 · >5.0 or urine <200 mL/d']
      ]]
    ];

    const selects = {};
    const fields = organs.map(([id, label, opts]) => {
      const sel = h('select', { id: 'sofa-' + id, class: 'w-select', 'aria-label': label });
      opts.forEach(([v, text]) => sel.append(h('option', { value: v }, text)));
      selects[id] = sel;
      return h('label', { class: 'field', for: 'sofa-' + id }, label, sel);
    });

    const base = h('input', { id: 'sofa-base', type: 'range', min: '0', max: '24', step: '1', value: '1' });
    const baseOut = h('output', { for: 'sofa-base' }, '1');
    const state = { inf: 'yes', rr: 'no', ment: 'no', sbp: 'no' };

    const totalEl = h('b', {}, '0');
    const deltaEl = h('b', {}, '0');
    const qEl = h('b', {}, '0');
    const vTotal = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'SOFA'), totalEl, h('small', {}, 'of 24'));
    const vDelta = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'Rise'), deltaEl, h('small', {}, 'from baseline'));
    const vQ = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'qSOFA'), qEl, h('small', {}, 'of 3'));
    const status = h('span', { class: 'mon-state' }, 'Tracking');
    const alarm = h('p', { class: 'mon-alarm' });
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');

    function paint() {
      let total = 0;
      organs.forEach(([id]) => {
        const part = Math.max(0, Math.min(4, Number(selects[id].value) || 0));
        total += part;
      });
      const baseline = num(base, 1, 0, 24);
      baseOut.textContent = String(Math.round(baseline));
      const delta = total - baseline;
      const q = (state.rr === 'yes' ? 1 : 0) + (state.ment === 'yes' ? 1 : 0) + (state.sbp === 'yes' ? 1 : 0);
      totalEl.textContent = String(total);
      deltaEl.textContent = (delta > 0 ? '+' : '') + String(delta);
      qEl.textContent = String(q);

      const rise = delta >= 2;
      const qPos = q >= 2;
      vDelta.classList.toggle('is-alarm', rise);
      vDelta.classList.toggle('is-warn', !rise && delta > 0);
      vQ.classList.toggle('is-warn', qPos);
      vQ.classList.toggle('is-alarm', false);
      path.setAttribute('d', wave(70 + total * 3, 12 + total, rise).getAttribute('d'));
      path.setAttribute('class', rise ? 'is-alarm' : '');

      let head = 'No sepsis flag';
      let cls = '';
      if (rise && state.inf === 'yes') {
        head = 'SOFA rise ≥2';
        cls = 'is-alarm';
      } else if (rise) {
        head = 'Rise, no infection flag';
        cls = 'is-warn';
      } else if (qPos) {
        head = 'qSOFA ≥2';
        cls = 'is-warn';
      }
      status.textContent = head;
      status.className = 'mon-state ' + cls;
      alarm.className = 'mon-alarm ' + (cls === 'is-alarm' ? 'is-alarm' : (cls === 'is-warn' ? 'is-ok' : 'is-ok'));

      const bits = [];
      bits.push('SOFA total ' + total + ' (baseline ' + Math.round(baseline) + ', change ' + (delta > 0 ? '+' : '') + delta + ').');
      if (rise && state.inf === 'yes') {
        bits.push('An increase of at least two points from baseline, with suspected or documented infection, is what this chapter’s sepsis consensus used as diagnostic of sepsis.');
      } else if (rise) {
        bits.push('The score has risen by at least two points. The chapter ties that rise to a sepsis diagnosis only when infection is suspected or documented.');
      } else {
        bits.push('This is not an increase of at least two SOFA points from baseline.');
      }
      const hit = [];
      if (state.rr === 'yes') hit.push('respiratory rate ≥22');
      if (state.ment === 'yes') hit.push('altered mental status');
      if (state.sbp === 'yes') hit.push('systolic pressure ≤100 mmHg');
      if (qPos) {
        bits.push('qSOFA is ' + q + ' (' + hit.join(', ') + '). Two or more predict poor outcomes typical of sepsis. qSOFA was not developed, and is not recommended, as a diagnostic screen.');
      } else {
        bits.push('qSOFA is ' + q + (hit.length ? ' (' + hit.join(', ') + ')' : '') + '. Fewer than two criteria. It is still not a diagnostic screen.');
      }
      alarm.textContent = bits.join(' ');
    }

    organs.forEach(([id]) => selects[id].addEventListener('change', paint));
    base.addEventListener('input', paint);

    const controls = h('div', {},
      h('p', { class: 'w-note' }, 'Score each organ from Table 311-1. Catecholamine doses are μg/kg per min for at least 1 hour. Set a baseline, then mark infection and the three qSOFA items.'),
      ...fields,
      h('div', { class: 'w-row' },
        h('label', { for: 'sofa-base' }, 'Baseline SOFA'),
        baseOut,
        base),
      choiceRow('Suspected or documented infection', 'inf', [
        { id: 'yes', label: 'Yes' },
        { id: 'no', label: 'Not established' }
      ], state, paint),
      choiceRow('Respiratory rate ≥22', 'rr', [
        { id: 'no', label: 'No' },
        { id: 'yes', label: 'Yes' }
      ], state, paint),
      choiceRow('Altered mental status', 'ment', [
        { id: 'no', label: 'No' },
        { id: 'yes', label: 'Yes' }
      ], state, paint),
      choiceRow('Systolic pressure ≤100 mmHg', 'sbp', [
        { id: 'no', label: 'No' },
        { id: 'yes', label: 'Yes' }
      ], state, paint)
    );

    const mon = h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'SOFA · qSOFA'), status),
      screenSvg(path),
      h('div', { class: 'mon-vitals' }, vTotal, vDelta, vQ),
      alarm
    );

    root.replaceChildren(h('div', { class: 'w-grid' }, controls, mon));
    paint();
  })();

  /* -------------------------------------------------------------- shock */
  (function shock() {
    const root = document.querySelector('#w-shock-branch .w-body');
    if (!root) return;
    const state = { skin: 'cold', fill: 'full' };
    const status = h('span', { class: 'mon-state is-alarm' }, 'Low output');
    const alarm = h('p', { class: 'mon-alarm is-alarm' });
    const labelEl = h('b', {}, 'Cardiogenic');
    const vSkin = h('div', { class: 'mon-vital is-alarm' }, h('span', { class: 'mon-ch' }, 'Skin'), labelEl, h('small', {}, 'pattern'));
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');

    function paint() {
      const cold = state.skin === 'cold';
      let name = 'Mixed';
      let text = '';
      let alarmOn = true;
      if (cold && state.fill === 'full') {
        name = 'Heart full';
        text = 'Cold, clammy extremities and low cardiac output, with raised JVP and crackles: the heart is “full” (cardiogenic shock). Evaluate for myocardial ischemia. Consider echocardiography and invasive vascular monitoring. Treatment on this branch is inotropes and afterload reduction, not a reflexive fluid bolus.';
      } else if (cold && state.fill === 'empty') {
        name = 'Heart empty';
        text = 'Cold shock with low JVP and orthostasis: the heart is “empty” (hypovolemic shock). Give intravenous fluids. Look for hemorrhage or other losses (vomiting, diarrhea, polyuria).';
      } else if (cold && state.fill === 'unfit') {
        name = 'What does not fit';
        text = 'No improvement on the empty-heart path. Ask what does not fit: adrenal crisis, right heart syndrome, or pericardial disease. Next step on the figure is echocardiography and invasive vascular monitoring.';
      } else if (!cold && state.fill === 'sepsis') {
        name = 'High output';
        text = 'Warm, bounding extremities and high cardiac output point to low systemic vascular resistance. The figure lists septic shock and liver failure, then antibiotics and aggressive resuscitation. Sepsis is the most common high-output hypotension. These patients usually still need targeted volume to euvolemia, and often a vasopressor.';
        alarmOn = false;
      } else if (cold && state.fill === 'sepsis') {
        name = 'Mixed shock';
        text = 'Cold, clammy skin is the low-output exam, even if the working diagnosis is sepsis. More than one category can occur together (the chapter’s example is hypovolemic and septic shock). Finish the full-versus-empty split before you treat this as simple high-output sepsis. Septic shock can also strain a weak heart so that cardiac insufficiency appears later.';
      } else if (!cold && state.fill === 'full') {
        name = 'May convert';
        text = 'Warm high-output shock plus a full heart does not fit one box. The chapter’s point is that categories combine: septic shock can strain the heart, especially with underlying dysfunction, so cardiac insufficiency may appear later. The figure’s “May convert to” arrow points back at high cardiac output. Recheck filling before you commit to inotropes alone.';
      } else if (!cold && state.fill === 'empty') {
        name = 'High output, empty';
        text = 'Warm shock with a still-empty circulation. Decreased SVR is the inference from warm, bounding, wide-pulse-pressure hypotension, and targeted volume comes before or with a vasopressor. Do not call it cardiogenic shock from the blood pressure alone.';
        alarmOn = false;
      } else {
        name = 'High output, outlier';
        text = 'Warm shock, and the story does not fit sepsis or liver failure alone. Other high-output causes in the chapter: severe pancreatitis, adrenal insufficiency, burns, trauma, anaphylaxis, thyrotoxicosis, and peripheral arteriovenous shunts. Adrenal crisis is also on the “what does not fit” limb of the low-output path.';
        alarmOn = false;
      }
      labelEl.textContent = name;
      status.textContent = cold ? 'Low output' : 'High output';
      status.className = 'mon-state ' + (cold ? 'is-alarm' : 'is-warn');
      vSkin.classList.toggle('is-alarm', cold);
      vSkin.classList.toggle('is-warn', !cold);
      path.setAttribute('d', wave(cold ? 118 : 96, cold ? 14 : 30, cold).getAttribute('d'));
      path.setAttribute('class', alarmOn && cold ? 'is-alarm' : '');
      alarm.className = 'mon-alarm ' + (cold ? 'is-alarm' : 'is-ok');
      alarm.textContent = text;
    }

    const controls = h('div', {},
      h('p', { class: 'w-note' }, 'Walk Figure 311-2. Cold versus warm is the cardiac-output split. Filling pressure is the next split only on the low-output side. The warm-side choices are there so a mixed picture still gets the chapter’s answer.'),
      choiceRow('Extremities and output', 'skin', [
        { id: 'cold', label: 'Cold, clammy · low output' },
        { id: 'warm', label: 'Warm, bounding · high output' }
      ], state, paint),
      choiceRow('Filling, or the warm-side label', 'fill', [
        { id: 'full', label: '↑ JVP, crackles · heart full' },
        { id: 'empty', label: '↓ JVP, orthostasis · heart empty' },
        { id: 'unfit', label: 'No improvement · what does not fit?' },
        { id: 'sepsis', label: 'Septic shock or liver failure' }
      ], state, paint)
    );

    root.replaceChildren(h('div', { class: 'w-grid' }, controls, h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'Shock path'), status),
      screenSvg(path),
      h('div', { class: 'mon-vitals' }, vSkin),
      alarm
    )));
    paint();
  })();

  /* ---------------------------------------------------------------- SBT */
  (function sbt() {
    const root = document.querySelector('#w-sbt .w-body');
    if (!root) return;
    const pf = h('input', { id: 'sbt-pf', type: 'range', min: '50', max: '500', step: '1', value: '240' });
    const peep = h('input', { id: 'sbt-peep', type: 'range', min: '0', max: '18', step: '1', value: '5' });
    const rr = h('input', { id: 'sbt-rr', type: 'range', min: '8', max: '55', step: '1', value: '22' });
    const mins = h('input', { id: 'sbt-mins', type: 'range', min: '0', max: '20', step: '1', value: '0' });
    const sat = h('input', { id: 'sbt-sat', type: 'range', min: '70', max: '100', step: '1', value: '96' });
    const hr = h('input', { id: 'sbt-hr', type: 'range', min: '40', max: '180', step: '1', value: '90' });
    const baseHr = h('input', { id: 'sbt-hr0', type: 'range', min: '40', max: '180', step: '1', value: '90' });
    const sbp = h('input', { id: 'sbt-sbp', type: 'range', min: '60', max: '220', step: '1', value: '120' });
    const outs = {
      pf: h('output', { for: 'sbt-pf' }, '240'),
      peep: h('output', { for: 'sbt-peep' }, '5'),
      rr: h('output', { for: 'sbt-rr' }, '22'),
      mins: h('output', { for: 'sbt-mins' }, '0'),
      sat: h('output', { for: 'sbt-sat' }, '96'),
      hr: h('output', { for: 'sbt-hr' }, '90'),
      hr0: h('output', { for: 'sbt-hr0' }, '90'),
      sbp: h('output', { for: 'sbt-sbp' }, '120')
    };
    const state = { cough: 'yes', pressor: 'no', sedative: 'no', anxious: 'no' };

    function row(label, input, output, unit) {
      return h('div', { class: 'w-row' },
        h('label', { for: input.id }, label),
        h('span', {}, output, ' ', unit),
        input);
    }

    const stScreen = h('b', {}, 'Pass');
    const stTrial = h('b', {}, 'Pass');
    const vS = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'Screen'), stScreen, h('small', {}, 'ready for SBT'));
    const vT = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'Trial'), stTrial, h('small', {}, '30–120 min'));
    const status = h('span', { class: 'mon-state' }, 'Screen pass');
    const alarm = h('p', { class: 'mon-alarm' });
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');

    function paint() {
      const PF = num(pf, 240, 50, 500);
      const PEEP = num(peep, 5, 0, 18);
      const RR = num(rr, 22, 8, 55);
      const MIN = num(mins, 0, 0, 20);
      const SAT = num(sat, 96, 70, 100);
      const HR = num(hr, 90, 40, 180);
      const HR0 = num(baseHr, 90, 40, 180);
      const SBP = num(sbp, 120, 60, 220);
      outs.pf.textContent = String(Math.round(PF));
      outs.peep.textContent = String(Math.round(PEEP));
      outs.rr.textContent = String(Math.round(RR));
      outs.mins.textContent = String(Math.round(MIN));
      outs.sat.textContent = String(Math.round(SAT));
      outs.hr.textContent = String(Math.round(HR));
      outs.hr0.textContent = String(Math.round(HR0));
      outs.sbp.textContent = String(Math.round(SBP));

      const screenFails = [];
      if (!(PF > 200)) screenFails.push('PaO₂/FiO₂ is not above 200');
      if (!(PEEP <= 5)) screenFails.push('PEEP is above 5 cmH₂O');
      if (state.cough !== 'yes') screenFails.push('cough or airway reflexes are not intact');
      if (state.pressor === 'yes') screenFails.push('a vasopressor is running');
      if (state.sedative === 'yes') screenFails.push('a sedative is running');

      const pct = Math.abs(HR - HR0) / Math.max(40, HR0) * 100;
      const trialFails = [];
      if (RR > 35 && MIN > 5) trialFails.push('respiratory rate >35/min for >5 min');
      if (SAT < 90) trialFails.push('O₂ saturation <90%');
      if (HR > 140) trialFails.push('heart rate >140/min');
      if (pct >= 20) trialFails.push('heart rate changed by ' + pct.toFixed(0) + '% from baseline (20% rise or fall stops the trial)');
      if (SBP < 90 || SBP > 180) trialFails.push('systolic pressure is <90 or >180 mmHg');
      if (state.anxious === 'yes') trialFails.push('increased anxiety or diaphoresis');

      const screenOk = screenFails.length === 0;
      const trialOk = trialFails.length === 0;
      stScreen.textContent = screenOk ? 'Pass' : 'Stop';
      stTrial.textContent = trialOk ? 'Pass' : 'Stop';
      vS.classList.toggle('is-alarm', !screenOk);
      vT.classList.toggle('is-alarm', !trialOk);
      const bad = !screenOk || !trialOk;
      status.textContent = !screenOk ? 'Screen fail' : (trialOk ? 'Extubation candidate' : 'Trial fail');
      status.className = 'mon-state ' + (bad ? 'is-alarm' : '');
      path.setAttribute('d', wave(RR, screenOk ? 22 : 12, bad).getAttribute('d'));
      path.setAttribute('class', bad ? 'is-alarm' : '');
      alarm.className = 'mon-alarm ' + (bad ? 'is-alarm' : 'is-ok');

      const lines = [];
      if (screenOk) {
        lines.push('Screen passed: PaO₂/FiO₂ >200, PEEP ≤5 cmH₂O, cough and airway reflexes intact, no vasopressor and no sedative. Start a spontaneous breathing trial of 30–120 min (CPAP 5 cmH₂O with or without pressure support of about 5 cmH₂O, or a T-piece).');
      } else {
        lines.push('Screen not passed: ' + screenFails.join('; ') + '.');
        if (state.sedative === 'yes' && screenFails.length === 1) {
          lines.push('Because a sedative is the only miss, the chapter allows a spontaneous awakening trial to see whether alertness and breathing hold without it.');
        }
      }
      if (trialOk) {
        lines.push('None of the five stop rules have fired. If the screen was passed and the trial finishes this way, the patient can be considered for extubation. Up to 10% still develop distress afterward.');
      } else {
        lines.push('Stop the trial if it is underway: ' + trialFails.join('; ') + '.');
      }
      if (RR > 35 && MIN <= 5) {
        lines.push('Rate is above 35, but it has not lasted more than 5 minutes, so that rule has not fired yet.');
      }
      alarm.textContent = lines.join(' ');
    }

    [pf, peep, rr, mins, sat, hr, baseHr, sbp].forEach((el) => el.addEventListener('input', paint));

    root.replaceChildren(h('div', { class: 'w-grid' },
      h('div', {},
        h('p', { class: 'w-note' }, 'Screen first, then the trial. Cut-offs are the chapter’s: above 200, PEEP at or under 5, and the five stop rules. A rate above 35 counts only if it lasts more than 5 minutes. Exactly 90 mmHg and exactly 180 mmHg do not fail the blood-pressure rule.'),
        row('PaO₂/FiO₂', pf, outs.pf, 'mmHg'),
        row('PEEP', peep, outs.peep, 'cmH₂O'),
        choiceRow('Cough and airway reflexes', 'cough', [
          { id: 'yes', label: 'Intact' },
          { id: 'no', label: 'Not intact' }
        ], state, paint),
        choiceRow('Vasopressor', 'pressor', [
          { id: 'no', label: 'None' },
          { id: 'yes', label: 'Running' }
        ], state, paint),
        choiceRow('Sedative', 'sedative', [
          { id: 'no', label: 'None' },
          { id: 'yes', label: 'Running' }
        ], state, paint),
        row('Respiratory rate during the trial', rr, outs.rr, '/min'),
        row('Minutes spent above 35/min', mins, outs.mins, 'min'),
        row('O₂ saturation', sat, outs.sat, '%'),
        row('Heart rate now', hr, outs.hr, '/min'),
        row('Heart rate baseline', baseHr, outs.hr0, '/min'),
        row('Systolic pressure', sbp, outs.sbp, 'mmHg'),
        choiceRow('Anxiety or diaphoresis', 'anxious', [
          { id: 'no', label: 'No' },
          { id: 'yes', label: 'Increased' }
        ], state, paint)
      ),
      h('div', { class: 'mon-screen' },
        h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'SBT'), status),
        screenSvg(path),
        h('div', { class: 'mon-vitals' }, vS, vT),
        alarm
      )
    ));
    paint();
  })();
});
