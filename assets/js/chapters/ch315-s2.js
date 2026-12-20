/* Chapter 315, clinical management: qSOFA, the antibiotic clock, fluid quota, and the site table. */
let h;
Site.ready(() => {
  if (!window.Site) return;
  h = window.Site.h;
  buildScreen();
  buildResus();
  buildAbx();
});

function svgEl(name, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
}

function clamp(v, lo, hi, fb) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fb;
  return Math.max(lo, Math.min(hi, n));
}

function makeWave() {
  const svg = svgEl('svg', { viewBox: '0 0 360 88', class: 'mon-wave w-svg', 'aria-hidden': 'true' });
  const path = svgEl('path', { fill: 'none', d: 'M0 64 H360' });
  svg.append(path);
  return {
    svg,
    draw(alarm, rate) {
      const cycles = Math.max(2, Math.min(6, Math.round(clamp(rate, 40, 180, 90) / 30)));
      const amp = alarm ? 30 : 16;
      const base = 62;
      const span = 360 / cycles;
      let d = 'M0 ' + base;
      for (let c = 0; c < cycles; c += 1) {
        const x = c * span;
        const peak = Math.max(6, base - amp);
        d += ' L' + Math.max(0, x + span * 0.18).toFixed(1) + ' ' + base;
        d += ' L' + Math.max(0, x + span * 0.32).toFixed(1) + ' ' + peak.toFixed(1);
        d += ' L' + Math.max(0, x + span * 0.5).toFixed(1) + ' ' + Math.max(6, base - amp * 0.4).toFixed(1);
        d += ' L' + Math.max(0, x + span * 0.74).toFixed(1) + ' ' + base;
      }
      path.setAttribute('d', d + ' L360 ' + base);
      path.classList.toggle('is-alarm', !!alarm);
    }
  };
}

function slider(id, label, min, max, value, step, unit) {
  const input = h('input', {
    id, type: 'range', min: String(min), max: String(max), step: String(step), value: String(value)
  });
  const out = h('output', { for: id }, String(value));
  const wrap = h('div', { class: 'w-row' },
    h('label', { for: id }, label),
    h('span', {}, out, unit ? ' ' + unit : ''),
    input);
  return { wrap, input, out };
}

function pressButton(label, on) {
  return h('button', { type: 'button', 'aria-pressed': on ? 'true' : 'false' }, label);
}

function isOn(btn) {
  return btn.getAttribute('aria-pressed') === 'true';
}

function bindToggle(btn, paint) {
  btn.addEventListener('click', () => {
    btn.setAttribute('aria-pressed', isOn(btn) ? 'false' : 'true');
    paint();
  });
}

function bindRadios(buttons, paint) {
  buttons.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      buttons.forEach((other, j) => other.setAttribute('aria-pressed', j === i ? 'true' : 'false'));
      paint();
    });
  });
}

function chosen(buttons) {
  const i = buttons.findIndex((b) => isOn(b));
  return i < 0 ? 0 : i;
}

function vital(ch, valueNode, unit, alarm) {
  return h('div', { class: 'mon-vital' + (alarm ? ' is-alarm' : '') },
    h('span', { class: 'mon-ch' }, ch), valueNode, h('small', {}, unit));
}

function buildScreen() {
  const root = document.querySelector('#w-screen .w-body');
  if (!root) return;
  const rr = slider('scr-rr', 'Respiratory rate', 8, 44, 24, 1, '/min');
  const gcs = slider('scr-gcs', 'Glasgow Coma Scale', 3, 15, 14, 1, '');
  const sbp = slider('scr-sbp', 'Systolic pressure', 60, 180, 88, 1, 'mmHg');
  const lac = slider('scr-lac', 'Lactate', 0.5, 12, 3.1, 0.1, 'mmol/L');
  const infection = pressButton('Suspected or confirmed infection', true);
  const fluids = pressButton('Fluids already given', true);
  const pressor = pressButton('Vasopressor required to keep MAP >65 mmHg', true);
  const wave = makeWave();
  const qNode = h('b', {}, '0');
  const lacNode = h('b', {}, '0');
  const sbpNode = h('b', {}, '0');
  const state = h('span', { class: 'mon-state' }, 'Screen');
  const alarm = h('p', { class: 'mon-alarm' });
  const qVital = vital('qSOFA', qNode, 'points', false);
  const lacVital = vital('LAC', lacNode, 'mmol/L', false);
  const sbpVital = vital('SBP', sbpNode, 'mmHg', false);

  function paint() {
    const rate = clamp(rr.input.value, 8, 44, 24);
    const scale = clamp(gcs.input.value, 3, 15, 15);
    const sys = clamp(sbp.input.value, 60, 180, 88);
    const lactate = Math.round(clamp(lac.input.value, 0.5, 12, 3.1) * 10) / 10;
    rr.out.textContent = String(Math.round(rate));
    gcs.out.textContent = String(Math.round(scale));
    sbp.out.textContent = String(Math.round(sys));
    lac.out.textContent = lactate.toFixed(1);
    let q = 0;
    const bits = [];
    if (rate >= 22) { q += 1; bits.push('respiratory rate ≥22'); }
    if (scale < 15) { q += 1; bits.push('Glasgow Coma Scale <15'); }
    if (sys <= 100) { q += 1; bits.push('systolic pressure ≤100 mmHg'); }
    const shock = isOn(infection) && isOn(fluids) && isOn(pressor) && lactate > 2;
    qNode.textContent = String(q);
    lacNode.textContent = lactate.toFixed(1);
    sbpNode.textContent = String(Math.round(sys));
    qVital.classList.toggle('is-alarm', q >= 2);
    qVital.classList.toggle('is-warn', q === 1);
    lacVital.classList.toggle('is-alarm', lactate > 2);
    sbpVital.classList.toggle('is-alarm', sys <= 100);
    const bad = shock || q >= 2;
    state.textContent = shock ? 'Shock criteria' : (q >= 2 ? 'qSOFA high' : 'Screen low');
    state.className = 'mon-state' + (bad ? ' is-alarm' : '');
    wave.draw(bad, rate);
    alarm.className = 'mon-alarm ' + (bad ? 'is-alarm' : 'is-ok');
    const qText = q >= 2
      ? 'qSOFA is ' + q + ' (' + (bits.join(', ') || 'no point') + '). A score ≥2 is associated with poor outcome and is more specific, though less sensitive, than SIRS. It does not diagnose sepsis.'
      : 'qSOFA is ' + q + (bits.length ? ' (' + bits.join(', ') + ')' : '') + '. Below 2 does not exclude sepsis. The operational criteria still need suspected or confirmed infection plus a SOFA rise of ≥2.';
    const shockText = shock
      ? ' Septic-shock criteria are met when this is already sepsis: a vasopressor is needed to hold MAP >65 mmHg and lactate is >2 mmol/L after fluid. Lactate of exactly 2 does not qualify. qSOFA is a separate screen.'
      : ' Septic-shock criteria are not met yet. The book requires sepsis, a vasopressor to maintain MAP >65 mmHg, and lactate >2 mmol/L despite fluid.';
    alarm.textContent = qText + shockText;
  }

  [rr.input, gcs.input, sbp.input, lac.input].forEach((input) => input.addEventListener('input', paint));
  [infection, fluids, pressor].forEach((btn) => bindToggle(btn, paint));
  root.textContent = '';
  root.append(
    h('div', { class: 'w-grid' },
      h('div', {},
        rr.wrap, gcs.wrap, sbp.wrap, lac.wrap,
        h('div', { class: 'w-choice' },
          h('p', { class: 'w-note' }, 'Shock definition, from the book'),
          h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Septic shock criteria' }, infection, fluids, pressor))),
      h('div', { class: 'mon-screen' },
        h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'SCREEN'), state),
        wave.svg,
        h('div', { class: 'mon-vitals' }, qVital, lacVital, sbpVital),
        alarm)));
  paint();
}

function buildResus() {
  const root = document.querySelector('#w-resus .w-body');
  if (!root) return;
  const wt = slider('res-wt', 'Actual body weight', 40, 180, 70, 1, 'kg');
  const limits = [
    pressButton('End-stage renal disease', false),
    pressButton('Systolic heart failure', false)
  ];
  const still = pressButton('Still hypotensive after fluids', true);
  const lowEf = pressButton('Low output and high filling pressures', false);
  const ongoing = pressButton('Vasopressor still required', true);
  const clocks = [
    pressButton('Bacterial septic shock', true),
    pressButton('No shock, diagnosis uncertain', false),
    pressButton('No shock, diagnosis already firm', false)
  ];
  const wave = makeWave();
  const volNode = h('b', {}, '0');
  const mapNode = h('b', {}, '≥65');
  const drugNode = h('b', {}, 'NE');
  const state = h('span', { class: 'mon-state' }, 'Resus');
  const alarm = h('p', { class: 'mon-alarm' });
  const volVital = vital('VOL', volNode, 'mL', false);

  function paint() {
    const kg = clamp(wt.input.value, 40, 180, 70);
    wt.out.textContent = String(Math.round(kg));
    const ml = Math.round(kg * 30);
    const limited = isOn(limits[0]) || isOn(limits[1]);
    const hypotensive = isOn(still);
    volNode.textContent = String(ml);
    volVital.classList.toggle('is-warn', limited);
    volVital.classList.toggle('is-alarm', hypotensive && !limited);
    mapNode.textContent = '≥65';
    let drug = 'Fluids';
    if (hypotensive) drug = 'NE';
    if (hypotensive && isOn(lowEf)) drug = 'NE+dob';
    if (isOn(ongoing) && hypotensive) drug = isOn(lowEf) ? 'NE+dob' : 'NE';
    drugNode.textContent = drug;
    const clock = chosen(clocks);
    const alarmOn = hypotensive || limited;
    state.textContent = alarmOn ? (limited ? 'Volume caution' : 'MAP low') : 'Quota set';
    state.className = 'mon-state' + (alarmOn ? ' is-alarm' : '');
    wave.draw(alarmOn, 110);
    const volText = limited
      ? 'About ' + ml + ' mL is 30 mL/kg, but the book says 30 mL/kg may not be appropriate in end-stage renal disease or systolic heart failure. Use capillary refill, a passive leg raise, and ultrasound, not a quota.'
      : 'Book quota about ' + ml + ' mL (' + Math.round(kg) + ' kg × 30 mL/kg), printed as a bolus over 5–10 min. Read the correction beside that sentence before you push the whole volume at once. Reassess; do not chase CVP 8–12 mmHg, venous saturation >70%, or urine output ≥0.5 mL/kg per h.';
    const pressText = hypotensive
      ? ' Hypotension after fluids: norepinephrine first, mean arterial pressure target ≥65 mmHg, then vasopressin, then epinephrine.'
      : ' If hypotension persists after adequate fluid, norepinephrine is first-line for a MAP target ≥65 mmHg.';
    const heartText = isOn(lowEf)
      ? ' Low cardiac output with elevated filling pressures and ongoing hypoperfusion: add dobutamine to norepinephrine, or use epinephrine alone.'
      : '';
    const steroidText = isOn(ongoing)
      ? ' Ongoing vasopressors: hydrocortisone 200 mg/d, often 50 mg every 6 h.'
      : '';
    const abxText = clock === 0
      ? ' Shock recognized: empiric antimicrobials within 1 h. In bacterial septic shock the book estimates a 7–8% mortality rise for every 1-h delay in appropriate antibiotics.'
      : clock === 1
        ? ' No shock and the diagnosis is uncertain: the mortality link is not established. Look further, and give empiric antibiotics if no alternative is found within 3 h.'
        : ' No shock and sepsis is already firm: the book does not set a 1-hour rule and does not say delay is safe. The 3-hour window is only for the uncertain, no-shock case.';
    alarm.className = 'mon-alarm ' + (alarmOn ? 'is-alarm' : 'is-ok');
    alarm.textContent = volText + pressText + heartText + steroidText + ' ' + abxText;
  }

  wt.input.addEventListener('input', paint);
  limits.forEach((btn) => bindToggle(btn, paint));
  [still, lowEf, ongoing].forEach((btn) => bindToggle(btn, paint));
  bindRadios(clocks, paint);
  root.textContent = '';
  root.append(
    h('div', { class: 'w-grid' },
      h('div', {},
        wt.wrap,
        h('div', { class: 'w-choice' },
          h('p', { class: 'w-note' }, 'Who may not get a blind 30 mL/kg'),
          h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Volume exceptions' }, limits)),
        h('div', { class: 'w-choice' },
          h('p', { class: 'w-note' }, 'After the fluid'),
          h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Perfusion and heart' }, still, lowEf, ongoing)),
        h('div', { class: 'w-choice' },
          h('p', { class: 'w-note' }, 'Antibiotic clock, book rules'),
          h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Antibiotic timing' }, clocks))),
      h('div', { class: 'mon-screen' },
        h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'RESUS'), state),
        wave.svg,
        h('div', { class: 'mon-vitals' },
          volVital,
          vital('MAP', mapNode, 'mmHg', false),
          vital('DRUG', drugNode, 'first', false)),
        alarm)));
  paint();
}

function buildAbx() {
  const root = document.querySelector('#w-abx .w-body');
  if (!root) return;
  const select = h('select', { id: 'abx-site', class: 'w-select' },
    h('option', { value: 'cap' }, 'CAP'),
    h('option', { value: 'hap' }, 'HAP/VAP'),
    h('option', { value: 'cns' }, 'Health care–associated ventriculitis and meningitis'),
    h('option', { value: 'men' }, 'Meningitis'),
    h('option', { value: 'nec' }, 'Necrotizing fasciitis, including Fournier gangrene'),
    h('option', { value: 'cell' }, 'Severe nonpurulent cellulitis/erysipelas'),
    h('option', { value: 'abs' }, 'Severe purulent furuncle, carbuncle, or abscess'),
    h('option', { value: 'iam' }, 'Community-onset extrabiliary, mild'),
    h('option', { value: 'ias' }, 'Community-onset extrabiliary, severe'),
    h('option', { value: 'bim' }, 'Community-onset biliary, mild to moderate'),
    h('option', { value: 'bis' }, 'Community-onset biliary, severe, or cholangitis'),
    h('option', { value: 'pye' }, 'Acute pyelonephritis (IDSA archived)'));
  const flags = {
    cap: pressButton('MRSA and/or Pseudomonas risk', false),
    dbl: pressButton('VAP double-coverage trigger', false),
    cre: pressButton('Prior CRE or KPC colonization', false),
    aci: pressButton('Carbapenem-resistant Acinetobacter suspected', false),
    age: pressButton('Age >50, alcohol, or immunocompromised', false),
    surg: pressButton('Head trauma, CSF shunt, or postneurosurgery', false),
    rick: pressButton('Possible Rickettsia or Ehrlichia', false),
    esbl: pressButton('High ESBL rate or >20% ceftazidime-resistant Pseudomonas', false),
    hca: pressButton('Health care–associated abdominal infection', false)
  };
  const wave = makeWave();
  const siteNode = h('b', {}, 'CAP');
  const state = h('span', { class: 'mon-state' }, 'Table row');
  const alarm = h('p', { class: 'mon-alarm is-ok' });
  const feedback = h('p', { class: 'w-feedback' });

  function textFor() {
    const site = select.value;
    const on = (key) => isOn(flags[key]);
    if (site === 'cap') {
      let t = 'CAP: a β-lactam (ampicillin-sulbactam, ceftriaxone, or ceftaroline) plus a macrolide (azithromycin or clarithromycin), or monotherapy with levofloxacin or moxifloxacin.';
      if (on('cap')) t += ' Risk for MRSA and/or P. aeruginosa, locally validated or isolated in the previous year (especially respiratory specimens): add vancomycin or linezolid, and replace standard CAP therapy with piperacillin-tazobactam, cefepime, meropenem, or imipenem.';
      return t;
    }
    if (site === 'hap') {
      let t = 'HAP/VAP: vancomycin or linezolid, plus piperacillin-tazobactam, cefepime, ceftazidime, imipenem, meropenem, or aztreonam. Let the local pathogen mix and susceptibilities choose the regimen.';
      if (on('dbl')) t += ' Add a second antipseudomonal class (a fluoroquinolone, an aminoglycoside, or a polymyxin) for the row’s trigger: prior intravenous antibiotics within 90 days for HAP/VAP and septic shock at the time of VAP, ARDS preceding VAP, 5 or more hospital days before VAP, or acute renal replacement therapy before VAP.';
      if (on('cre')) t += ' Prior carbapenem-resistant Enterobacterales or a KPC producer: consider ceftazidime-avibactam and meropenem-vaborbactam; the row says further efficacy data are needed.';
      return t;
    }
    if (site === 'cns') {
      let t = 'Health care–associated ventriculitis and meningitis: vancomycin plus cefepime, ceftazidime, or meropenem. Pick the β-lactam from local susceptibility.';
      if (on('aci')) t += ' If carbapenem-resistant Acinetobacter is suspected, add meropenem and colistin or polymyxin B.';
      return t;
    }
    if (site === 'men') {
      let t = 'Meningitis: vancomycin and ceftriaxone.';
      if (on('age')) t += ' Age >50, alcohol abuse, or immunocompromised: add ampicillin.';
      if (on('surg')) t += ' Penetrating head trauma, CSF shunt, or postneurosurgery: vancomycin plus cefepime, ceftazidime, or meropenem.';
      if (on('rick')) t += ' A picture of Rickettsia or Ehrlichia: add doxycycline.';
      return t;
    }
    if (site === 'nec') return 'Necrotizing fasciitis, including Fournier gangrene: vancomycin or linezolid, plus piperacillin-tazobactam, a carbapenem, or ceftriaxone and metronidazole. Ask surgery immediately for systemic toxicity, suspected necrotizing fasciitis, or gas gangrene.';
    if (site === 'cell') return 'Severe nonpurulent cellulitis or erysipelas: vancomycin and piperacillin-tazobactam. Inspect emergently to exclude a necrotizing process.';
    if (site === 'abs') return 'Severe purulent furuncle, carbuncle, or abscess: vancomycin, daptomycin, linezolid, telavancin, or ceftaroline. Incise and drain when indicated.';
    if (site === 'iam') {
      let t = 'Mild community-onset extrabiliary infection: cefoxitin, ertapenem, moxifloxacin, or tigecycline.';
      if (on('esbl')) t += ' If the hospital has a high rate of ESBL-producing Enterobacterales, or >20% of Pseudomonas is resistant to ceftazidime, consider a carbapenem or piperacillin-tazobactam.';
      return t;
    }
    if (site === 'ias') {
      let t = 'Severe community-onset extrabiliary infection: imipenem-cilastatin, meropenem, doripenem, or piperacillin-tazobactam.';
      if (on('hca')) t += ' Health care–associated: imipenem-cilastatin, meropenem, or piperacillin-tazobactam, levofloxacin, or cefepime, each with metronidazole, and add vancomycin to each regimen.';
      return t;
    }
    if (site === 'bim') return 'Mild to moderate community-onset biliary infection: cefazolin, cefuroxime, or ceftriaxone. Drive the choice with local microbiology and control the source.';
    if (site === 'bis') return 'Severe community-onset biliary infection or cholangitis: imipenem-cilastatin, meropenem, or piperacillin-tazobactam, levofloxacin, or cefepime, each combined with metronidazole.';
    return 'Acute pyelonephritis, marked IDSA archived: ceftriaxone, trimethoprim-sulfamethoxazole, or ciprofloxacin. In hospital, an intravenous fluoroquinolone, an aminoglycoside, an extended-spectrum cephalosporin or penicillin, or a carbapenem, from local resistance data. Do not use a fluoroquinolone if resistance is >10%, or trimethoprim-sulfamethoxazole where resistance is high. The 2025 update under the table replaces this archived scope.';
  }

  function paint() {
    const shortName = {
      cap: 'CAP', hap: 'HAP', cns: 'CNS', men: 'MEN', nec: 'NEC', cell: 'CELL',
      abs: 'ABS', iam: 'IA', ias: 'IA+', bim: 'BILE', bis: 'CHOL', pye: 'PYE'
    };
    siteNode.textContent = shortName[select.value] || 'ROW';
    state.textContent = 'Table 315-1';
    state.className = 'mon-state';
    wave.draw(false, 80);
    alarm.className = 'mon-alarm is-ok';
    alarm.textContent = 'This is the book row, not a local antibiogram. Toggles that do not belong to the row are ignored.';
    feedback.textContent = textFor();
  }

  select.addEventListener('change', paint);
  Object.values(flags).forEach((btn) => bindToggle(btn, paint));
  root.textContent = '';
  root.append(
    h('div', { class: 'w-grid' },
      h('div', {},
        h('p', { class: 'w-note' }, h('label', { for: 'abx-site' }, 'Site of infection')),
        select,
        h('div', { class: 'w-choice' },
          h('p', { class: 'w-note' }, 'Row modifiers. Only the ones that match the site change the regimen.'),
          h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Empiric modifiers' }, ...Object.values(flags)))),
      h('div', { class: 'mon-screen' },
        h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'ABX'), state),
        wave.svg,
        h('div', { class: 'mon-vitals' }, vital('ROW', siteNode, 'site', false)),
        alarm)),
    feedback);
  paint();
}
