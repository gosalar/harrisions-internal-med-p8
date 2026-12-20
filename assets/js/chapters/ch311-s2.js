/* Bedside modules for multiorgan failure: airway pressures, oxygen delivery, prevention choices. */
Site.ready(() => {
  setupMechanics();
  setupDelivery();
  setupPrevent();
});

function clamp(n, lo, hi, fallback) {
  const x = Number(n);
  const v = Number.isFinite(x) ? x : fallback;
  return Math.max(lo, Math.min(hi, v));
}

function setupMechanics() {
  const root = document.querySelector('#w-mechanics .w-body');
  if (!root || !window.Site) return;
  const { h } = Site;

  const peak = h('input', { id: 'mech-peak', type: 'range', min: '10', max: '90', step: '1', value: '80' });
  const plat = h('input', { id: 'mech-plat', type: 'range', min: '5', max: '80', step: '1', value: '20' });
  const peep = h('input', { id: 'mech-peep', type: 'range', min: '0', max: '24', step: '1', value: '0' });
  const vt = h('input', { id: 'mech-vt', type: 'range', min: '200', max: '800', step: '10', value: '500' });
  const flow = h('input', { id: 'mech-flow', type: 'range', min: '0.4', max: '1.2', step: '0.1', value: '1' });
  const outs = {
    peak: h('output', { for: 'mech-peak' }, '80'),
    plat: h('output', { for: 'mech-plat' }, '20'),
    peep: h('output', { for: 'mech-peep' }, '0'),
    vt: h('output', { for: 'mech-vt' }, '500'),
    flow: h('output', { for: 'mech-flow' }, '1.0')
  };

  function row(label, input, output, unit) {
    return h('div', { class: 'w-row' },
      h('label', { for: input.id }, label),
      h('span', {}, output, ' ', unit),
      input);
  }

  let auto = true;
  const autoBox = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Expiratory flow at the next breath' });
  function autoBtn(on, label) {
    const b = h('button', { type: 'button', 'aria-pressed': on === auto ? 'true' : 'false' }, label);
    b.addEventListener('click', () => {
      auto = on;
      Array.from(autoBox.querySelectorAll('button')).forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      paint();
    });
    autoBox.append(b);
  }
  autoBtn(true, 'Flow still going');
  autoBtn(false, 'Flow back to zero');

  const presets = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Example traces' });
  function preset(label, vals) {
    const b = h('button', { type: 'button' }, label);
    b.addEventListener('click', () => {
      peak.value = String(vals.peak);
      plat.value = String(vals.plat);
      peep.value = String(vals.peep);
      vt.value = String(vals.vt);
      flow.value = String(vals.flow);
      auto = vals.auto;
      Array.from(autoBox.querySelectorAll('button')).forEach((x, i) => x.setAttribute('aria-pressed', (i === 0) === auto ? 'true' : 'false'));
      paint();
    });
    presets.append(b);
  }
  preset('Figure 311-6 pressures', { peak: 80, plat: 20, peep: 0, vt: 500, flow: 1, auto: true });
  preset('Compliance ~100', { peak: 18, plat: 15, peep: 10, vt: 500, flow: 1, auto: false });
  preset('Stiff, normal gradient', { peak: 34, plat: 30, peep: 5, vt: 500, flow: 1, auto: false });

  const SVG = 'http://www.w3.org/2000/svg';
  function svgWave(label) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 360 72');
    svg.setAttribute('class', 'mon-wave w-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('fill', 'none');
    svg.append(path);
    return { svg, path };
  }
  const paw = svgWave('Airway pressure sketch from the peak, plateau, and PEEP you set');
  const flowWave = svgWave('Flow sketch. A trace that stays negative is auto-PEEP.');
  flowWave.path.setAttribute('class', 'is-flow');

  const stGrad = h('b', {}, '60');
  const stComp = h('b', {}, '25');
  const stFlow = h('b', {}, '1.0');
  const vGrad = h('div', { class: 'mon-vital is-alarm' }, h('span', { class: 'mon-ch' }, 'GRAD'), stGrad, h('small', {}, 'cmH₂O'));
  const vComp = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'CRS'), stComp, h('small', {}, 'mL/cmH₂O'));
  const vFlow = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'FLOW'), stFlow, h('small', {}, 'L/s'));
  const status = h('span', { class: 'mon-state is-alarm' }, 'Resistance');
  const alarm = h('p', { class: 'mon-alarm is-alarm' });

  function yP(p) {
    const c = Math.max(0, Math.min(90, p));
    return Math.max(6, Math.min(66, 66 - (c / 90) * 56));
  }
  function pressureD(pk, pl, ep) {
    const y0 = yP(ep);
    const yPk = yP(pk);
    const yPl = yP(pl);
    return `M0 ${y0.toFixed(1)} H36 L64 ${yPk.toFixed(1)} L92 ${yPl.toFixed(1)} H150 L168 ${y0.toFixed(1)} H360`;
  }
  function flowD(still) {
    if (still) return 'M0 36 H16 V14 H108 V36 L118 58 H150 V50 H360';
    return 'M0 36 H16 V14 H108 V36 L118 58 H168 V36 H360';
  }

  function paint() {
    const pk = clamp(peak.value, 10, 90, 80);
    const pl = clamp(plat.value, 5, 80, 20);
    const ep = clamp(peep.value, 0, 24, 0);
    const vol = clamp(vt.value, 200, 800, 500);
    const fl = clamp(flow.value, 0.4, 1.2, 1);
    outs.peak.textContent = String(Math.round(pk));
    outs.plat.textContent = String(Math.round(pl));
    outs.peep.textContent = String(Math.round(ep));
    outs.vt.textContent = String(Math.round(vol));
    outs.flow.textContent = fl.toFixed(1);

    const grad = pk - pl;
    const delta = pl - ep;
    const comp = delta > 0 ? vol / delta : NaN;
    stGrad.textContent = String(Math.round(grad));
    stComp.textContent = Number.isFinite(comp) ? (Math.round(comp * 10) / 10).toFixed(Math.abs(comp - Math.round(comp)) < 0.05 ? 0 : 1) : '—';
    stFlow.textContent = fl.toFixed(1);
    paw.path.setAttribute('d', pressureD(pk, pl, ep));
    flowWave.path.setAttribute('d', flowD(auto));

    const atOne = Math.abs(fl - 1) < 0.051;
    const highR = atOne && grad > 15;
    const borderR = atOne && grad > 10 && grad <= 15;
    const badOrder = pk < pl;
    const lowC = Number.isFinite(comp) && comp < 100;
    let state = 'Read';
    let klass = '';
    let sentence = '';

    if (badOrder) {
      state = 'Check pause';
      klass = 'is-alarm';
      sentence = 'Peak is below plateau. On a passive volume-controlled breath the peak includes resistance on top of the plateau, so the peak should be the higher number. Recheck the end-inspiratory pause.';
    } else if (!atOne) {
      state = 'Flow not 1';
      klass = 'is-warn';
      sentence = 'The gradient is ' + Math.round(grad) + ' cmH₂O. The book calls a gradient above 10–15 cmH₂O abnormal at a constant inspiratory flow of 1 L/s. This flow is ' + fl.toFixed(1) + ' L/s, so that cutoff is not applied unchanged.';
    } else if (highR) {
      state = 'Resistance';
      klass = 'is-alarm';
      sentence = 'Peak minus plateau is ' + Math.round(grad) + ' cmH₂O, above the book’s typical abnormal range of >10–15 cmH₂O at 1 L/s. That gradient is airway resistance: the peak is up, and the gap is wide. Figure 311-6 prints a peak of 80 and a plateau of 20.';
      if (lowC) sentence += ' Compliance is also ' + stComp.textContent + ' mL/cmH₂O, below ~100. A wide gradient and a low quotient can coexist. The tidal volume is the one you set; the figure does not print one.';
    } else if (borderR) {
      state = 'Gradient high';
      klass = 'is-warn';
      sentence = 'The gradient is ' + Math.round(grad) + ' cmH₂O, inside the book’s “typically >10–15 cmH₂O” band at 1 L/s. Treat it as a high-resistance pattern, not as a pure compliance problem.';
    } else if (lowC) {
      state = 'Compliance';
      klass = 'is-warn';
      sentence = 'The gradient is not in the high-resistance range. Compliance is ' + stComp.textContent + ' mL/cmH₂O, below the book’s normal of ~100. Compliance problems typically raise peak and plateau together and leave the gradient normal. Chest wall: pleural effusion, pneumothorax, increased abdominal girth. Lung compliance may be reduced by pneumonia, edema, alveolar hemorrhage, interstitial disease, or auto-PEEP.';
    } else if (Number.isFinite(comp)) {
      state = 'Near normal';
      klass = '';
      sentence = 'Gradient ' + Math.round(grad) + ' cmH₂O at 1 L/s is not the book’s high-resistance pattern. Compliance is ' + stComp.textContent + ' mL/cmH₂O, at or above the normal of ~100 mL/cmH₂O. Compliance is tidal volume divided by (plateau minus PEEP).';
    } else {
      state = 'Check PEEP';
      klass = 'is-alarm';
      sentence = 'Plateau is not above PEEP, so compliance cannot be calculated. The book’s expression is tidal volume divided by (plateau minus PEEP).';
    }
    if (auto && !badOrder) {
      sentence += ' Expiratory flow is still present at the next breath: auto-PEEP. Alveoli have not emptied, so alveolar pressure stays positive at end-exhalation. This is most often distal-airway obstruction in asthma or COPD, and the overdistention can lower lung compliance and raise the plateau.';
      if (!klass) { state = 'Auto-PEEP'; klass = 'is-warn'; }
    } else if (!auto && !badOrder) {
      sentence += ' Flow has returned to zero before the next breath, so this sketch does not show auto-PEEP.';
    }

    status.textContent = state;
    status.className = 'mon-state' + (klass ? ' ' + klass : '');
    alarm.className = 'mon-alarm ' + (klass === 'is-alarm' ? 'is-alarm' : klass === 'is-warn' ? 'is-ok' : 'is-ok');
    vGrad.className = 'mon-vital' + (highR || badOrder ? ' is-alarm' : borderR ? ' is-warn' : '');
    vComp.className = 'mon-vital' + (lowC ? ' is-warn' : '');
    paw.path.setAttribute('class', highR || badOrder ? 'is-alarm' : '');
    alarm.textContent = '';
    alarm.append(h('b', {}, state + '. '), sentence);
  }

  [peak, plat, peep, vt, flow].forEach((el) => el.addEventListener('input', paint));

  const controls = h('div', {},
    row('Peak pressure', peak, outs.peak, 'cmH₂O'),
    row('Plateau pressure', plat, outs.plat, 'cmH₂O'),
    row('Set PEEP', peep, outs.peep, 'cmH₂O'),
    row('Tidal volume', vt, outs.vt, 'mL'),
    row('Inspiratory flow', flow, outs.flow, 'L/s'),
    h('p', { class: 'w-note' }, 'Expiratory flow when the next breath starts'),
    autoBox,
    h('p', { class: 'w-note' }, 'Presets. Tidal volume is yours to set — Figure 311-6 does not print one. “Compliance ~100” uses 500 mL / (15 − 10).'),
    presets
  );
  const screen = h('div', { class: 'mon-screen' },
    h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'PAW · FLOW'), status),
    paw.svg,
    flowWave.svg,
    h('div', { class: 'mon-vitals' }, vGrad, vComp, vFlow),
    alarm
  );
  root.replaceChildren(h('div', { class: 'w-grid' }, controls, screen));
  paint();
}

function setupDelivery() {
  const root = document.querySelector('#w-do2 .w-body');
  if (!root || !window.Site) return;
  const { h } = Site;

  const co = h('input', { id: 'do2-co', type: 'range', min: '20', max: '120', step: '1', value: '50' });
  const hb = h('input', { id: 'do2-hb', type: 'range', min: '4', max: '18', step: '0.5', value: '15' });
  const sat = h('input', { id: 'do2-sat', type: 'range', min: '50', max: '100', step: '1', value: '100' });
  const pa = h('input', { id: 'do2-pao2', type: 'range', min: '40', max: '600', step: '5', value: '100' });
  const outs = {
    co: h('output', { for: 'do2-co' }, '50'),
    hb: h('output', { for: 'do2-hb' }, '15'),
    sat: h('output', { for: 'do2-sat' }, '100'),
    pa: h('output', { for: 'do2-pao2' }, '100')
  };
  function row(label, input, output, unit) {
    return h('div', { class: 'w-row' },
      h('label', { for: input.id }, label),
      h('span', {}, output, ' ', unit),
      input);
  }
  const presets = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Delivery examples' });
  function preset(label, vals) {
    const b = h('button', { type: 'button' }, label);
    b.addEventListener('click', () => {
      co.value = String(vals.co);
      hb.value = String(vals.hb);
      sat.value = String(vals.sat);
      pa.value = String(vals.pa);
      paint();
    });
    presets.append(b);
  }
  preset('Book’s normal adult', { co: 50, hb: 15, sat: 100, pa: 100 });
  preset('Hemoglobin 7 g/dL', { co: 50, hb: 7, sat: 100, pa: 100 });

  const bBound = h('b', {}, '20.85');
  const bDiss = h('b', {}, '0.31');
  const bCa = h('b', {}, '21.16');
  const bDo = h('b', {}, '1058');
  const vBound = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'BOUND'), bBound, h('small', {}, 'mL/dL'));
  const vDiss = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'DISSOLVED'), bDiss, h('small', {}, 'mL/dL'));
  const vCa = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'CaO2'), bCa, h('small', {}, 'mL/dL'));
  const vDo = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'QO2'), bDo, h('small', {}, 'mL/min'));
  const status = h('span', { class: 'mon-state' }, 'Bound O2');
  const alarm = h('p', { class: 'mon-alarm is-ok' });

  function fmt2(n) {
    return (Math.round(n * 100) / 100).toFixed(2);
  }

  function paint() {
    const c = clamp(co.value, 20, 120, 50);
    const hgb = clamp(hb.value, 4, 18, 15);
    const s = clamp(sat.value, 50, 100, 100);
    const p = clamp(pa.value, 40, 600, 100);
    outs.co.textContent = String(Math.round(c));
    outs.hb.textContent = (Math.round(hgb * 10) / 10).toString();
    outs.sat.textContent = String(Math.round(s));
    outs.pa.textContent = String(Math.round(p));
    const bound = 1.39 * hgb * (s / 100);
    const diss = 0.0031 * p;
    const cao2 = bound + diss;
    const qo2 = c * cao2;
    bBound.textContent = fmt2(bound);
    bDiss.textContent = fmt2(diss);
    bCa.textContent = fmt2(cao2);
    bDo.textContent = String(Math.round(qo2));
    const normal = Math.round(c) === 50 && Math.abs(hgb - 15) < 0.01 && Math.round(s) === 100 && Math.round(p) === 100;
    const lowHb = Math.abs(hgb - 7) < 0.01;
    status.textContent = normal ? 'Book example' : 'Bound O2';
    status.className = 'mon-state';
    alarm.className = 'mon-alarm is-ok';
    alarm.textContent = '';
    let sentence = 'Nearly all delivered oxygen is bound to hemoglobin. Dissolved oxygen, 0.0031 × PaO₂, is the small term (' + fmt2(diss) + ' mL/dL here). Cardiac output in dL/min times content is delivery.';
    if (normal) {
      sentence += ' These are the book’s normal-adult inputs. Bound oxygen is 1.39 × 15 × 1.0 = 20.85 mL/dL. Dissolved oxygen at PaO₂ 100 mm Hg is 0.31 mL/dL, about 0.3, not the 0.03 implied by writing × 10. Content is 21.16 mL/dL, and 50 × 21.16 = 1058 mL/min. The printed line says 21.6 mL/dL. Mixed-venous content in the book is 15.76 mL/dL at 75% saturation, and extraction (21.16 − 15.76) / 21.16 is about 25%.';
    } else if (lowHb) {
      sentence += ' Hemoglobin is 7 g/dL. In the anemia section, a large multicenter study found similar outcomes with a transfusion trigger of 7 g/dL versus the older target of 10 g/dL (100 g/L). This screen only shows the fall in content. It is not a transfusion order.';
    }
    alarm.append(h('b', {}, (normal ? 'Book example. ' : 'Content. ')), sentence);
  }

  [co, hb, sat, pa].forEach((el) => el.addEventListener('input', paint));
  root.replaceChildren(h('div', { class: 'w-grid' },
    h('div', {},
      row('Cardiac output', co, outs.co, 'dL/min'),
      row('Hemoglobin', hb, outs.hb, 'g/dL'),
      row('Arterial saturation', sat, outs.sat, '%'),
      row('Pao₂', pa, outs.pa, 'mm Hg'),
      h('p', { class: 'w-note' }, 'Saturation of 100% is the book’s factor 1.0. Cardiac output of 50 dL/min is 5 L/min.'),
      presets
    ),
    h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'QO2'), status),
      h('div', { class: 'mon-vitals' }, vBound, vDiss, vCa, vDo),
      alarm
    )
  ));
  paint();
}

function setupPrevent() {
  const root = document.querySelector('#w-prevent .w-body');
  if (!root || !window.Site) return;
  const { h } = Site;
  const items = [
    ['All ICU patients', 'Everyone is at high risk for deep-vein thrombosis because of immobility, so give some prophylaxis if it is feasible: subcutaneous low-dose heparin, sequential compression devices on the legs, or both. Observational studies still report an alarming rate of thrombosis on those standard regimens, and heparin can cause heparin-induced thrombocytopenia. Stress-ulcer prophylaxis is not for every ICU patient.'],
    ['Orthopedic-level DVT risk', 'Low-molecular-weight heparin such as enoxaparin is more effective than unfractionated heparin for high-risk patients, for example those having orthopedic surgery, and it causes less heparin-induced thrombocytopenia. Renal clearance limits it when kidney function is poor. The sepsis update beside this section is a separate, marked change for septic patients.'],
    ['Coagulopathy or ventilated', 'Stress-ulcer prophylaxis is not for every ICU patient. Give it only to high-risk patients, such as those with coagulopathy or respiratory failure that needs mechanical ventilation. Recent studies support proton pump inhibitors over a histamine-2 blocker or sucralfate for bleeding. Pneumonia and Clostridium difficile colitis remain concerns; the data are not definitive, and better bleeding prevention may outweigh them in patients who are truly high risk.'],
    ['Tight glucose control', 'One study found a mortality benefit when glucose was aggressively normalized in a large surgical ICU cohort. Other studies, medical and surgical, found higher mortality, in part from hypoglycemia. The guidelines this chapter cites target ≤180 mg/dL rather than tighter control.'],
    ['Transfuse toward 10 g/dL', 'A large multicenter study in many ICU settings found similar outcomes when the transfusion trigger was 7 g/dL, and it challenged the idea that 100 g/L (10 g/dL) is required. Red-cell transfusion is linked to impaired immune function, infection, ARDS, and volume overload. A conservative strategy also had similar outcomes in septic shock, after cardiac surgery, and after hip surgery.'],
    ['A drug to protect the kidneys', 'No pharmacologic agent prevents kidney injury in critical illness. Low-dose dopamine, fenoldopam, and vasopressin are not effective. Acute kidney failure is common. The usual lesion is acute tubular necrosis from hypoperfusion, nephrotoxins, or both.']
  ];
  const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Prevention situations' });
  const feedback = h('p', { class: 'w-feedback ok' }, 'Choose a situation. The reply is this section’s rule.');
  items.forEach(([label, text]) => {
    const b = h('button', { type: 'button', 'aria-pressed': 'false' }, label);
    b.addEventListener('click', () => {
      Array.from(box.querySelectorAll('button')).forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      feedback.textContent = text;
    });
    box.append(b);
  });
  root.replaceChildren(
    h('p', { class: 'w-note' }, 'Six decisions from this section. Nothing here is a dose.'),
    box,
    feedback
  );
}
