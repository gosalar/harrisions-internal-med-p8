/* Chapter 318 treatment: PRES sort, the first MAP cut, the intubation line, and the weakness label. */
(function () {
Site.ready(() => {
  const root = document.body;
  if (!root || !window.Site) return;
  bindPres();
  bindMap();
  bindVent();
  bindWeak();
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

function byId(id) {
  return document.getElementById(id);
}

function setText(id, value) {
  const el = byId(id);
  if (el) el.textContent = value;
}

function setState(id, name, kind) {
  const el = byId(id);
  if (!el) return;
  el.textContent = name;
  el.className = 'mon-state' + (kind ? ' ' + kind : '');
}

function setMsg(id, text, kind) {
  const el = byId(id);
  if (!el) return;
  el.textContent = text;
  el.className = 'mon-alarm' + (kind ? ' ' + kind : '');
}

function drawWave(path, alarm) {
  if (!path) return;
  const cycles = alarm ? 5 : 3;
  const amp = alarm ? 28 : 16;
  const base = 62;
  const span = 360 / cycles;
  let d = 'M0 ' + base;
  for (let c = 0; c < cycles; c += 1) {
    const x = c * span;
    const peak = Math.max(6, base - amp);
    d += ' L' + Math.max(0, x + span * 0.18).toFixed(1) + ' ' + base;
    d += ' L' + Math.max(0, x + span * 0.32).toFixed(1) + ' ' + peak.toFixed(1);
    d += ' L' + Math.max(0, x + span * 0.5).toFixed(1) + ' ' + Math.max(6, base - amp * 0.35).toFixed(1);
    d += ' L' + Math.max(0, x + span * 0.74).toFixed(1) + ' ' + base;
  }
  path.setAttribute('d', d + ' L360 ' + base);
  path.classList.toggle('is-alarm', !!alarm);
}

function pressed(id) {
  const el = byId(id);
  return !!(el && el.getAttribute('aria-pressed') === 'true');
}

function bindToggle(id, paint) {
  const btn = byId(id);
  if (!btn) return;
  btn.addEventListener('click', () => {
    btn.setAttribute('aria-pressed', pressed(id) ? 'false' : 'true');
    paint();
  });
}

function bindPres() {
  const box = document.querySelector('#w-pres');
  if (!box) return;
  const rows = [...box.querySelectorAll('.pres-row')];
  const paint = () => {
    let done = 0;
    let correct = 0;
    let firstMiss = '';
    rows.forEach((row) => {
      const pick = row.querySelector('button[aria-pressed="true"]');
      if (!pick) return;
      done += 1;
      const right = pick.dataset.pick === row.dataset.answer;
      if (right) correct += 1;
      else if (!firstMiss) {
        const where = row.dataset.answer === 'pressure'
          ? 'disorders in which increased capillary pressure dominates'
          : 'disorders in which endothelial dysfunction dominates';
        const name = (row.querySelector('.pres-name') || {}).textContent || 'That row';
        firstMiss = name.trim() + ' is grouped with ' + where + '.';
      }
    });
    setText('pres-score', correct + '/' + rows.length);
    const score = byId('pres-score-v');
    if (score) {
      score.classList.toggle('is-alarm', done === rows.length && correct < rows.length);
      score.classList.toggle('is-warn', done > 0 && done < rows.length);
    }
    const all = done === rows.length && correct === rows.length;
    const bad = done === rows.length && correct < rows.length;
    setState('pres-state', all ? 'Matched' : (bad ? 'Recheck' : 'Unsorted'), all ? '' : (bad ? 'is-alarm' : (done ? 'is-warn' : '')));
    drawWave(byId('pres-wave'), bad);
    if (!done) {
      setMsg('pres-msg', 'Assign each etiology. Table 318-3 names which process dominates. Both processes likely play some role in each disorder.', '');
    } else if (all) {
      setMsg('pres-msg', 'All 7 match Table 318-3. Pressure dominates in hypertensive encephalopathy, postcarotid endarterectomy syndrome, and preeclampsia/eclampsia. Endothelium dominates with calcineurin inhibitors, the listed chemotherapeutic agents, HELLP, and HUS. Both processes likely still play some role in each.', 'is-ok');
    } else if (done < rows.length) {
      setMsg('pres-msg', correct + ' of ' + done + ' assigned rows match so far (' + done + ' of ' + rows.length + ' assigned). ' + (firstMiss || 'Keep going.') + ' Both processes likely play some role in each disorder.', '');
    } else {
      setMsg('pres-msg', correct + ' of ' + rows.length + ' match. ' + firstMiss, 'is-alarm');
    }
  };
  rows.forEach((row) => {
    const buttons = [...row.querySelectorAll('button')];
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((other) => other.setAttribute('aria-pressed', other === btn ? 'true' : 'false'));
        paint();
      });
    });
  });
  paint();
}

function bindMap() {
  const box = document.querySelector('#w-map');
  if (!box) return;
  const now = byId('map-now');
  const plan = byId('map-plan');
  if (!now || !plan) return;
  const ctx = [...box.querySelectorAll('button[data-ctx]')];
  const paint = () => {
    const current = Math.round(clamp(now.value, 50, 220, 180));
    const planned = Math.round(clamp(plan.value, 50, 220, 144));
    now.value = String(current);
    plan.value = String(planned);
    setText('map-now-out', String(current));
    setText('map-plan-out', String(planned));
    const target = Math.round(current * 0.8);
    setText('map-now-b', String(current));
    setText('map-cut-b', String(target));
    setText('map-plan-b', String(planned));
    const past = planned < target - 5;
    const short = planned > target + 5;
    const onLine = !past && !short;
    const planV = byId('map-plan-v');
    const cutV = byId('map-cut-v');
    if (cutV) cutV.classList.remove('is-alarm', 'is-warn');
    if (planV) {
      planV.classList.toggle('is-alarm', past);
      planV.classList.toggle('is-warn', short);
    }
    let kind = 'is-ok';
    let state = 'First cut';
    let stateKind = '';
    if (past) { kind = 'is-alarm'; state = 'Past ~20%'; stateKind = 'is-alarm'; }
    else if (short) { kind = ''; state = 'Short of ~20%'; stateKind = 'is-warn'; }
    setState('map-state', state, stateKind);
    drawWave(byId('map-wave'), past);
    const which = (ctx.find((b) => b.getAttribute('aria-pressed') === 'true') || {}).dataset;
    const ctxId = which && which.ctx ? which.ctx : 'pressure';
    let extra = '';
    if (ctxId === 'drug') {
      extra = ' A normal serum level does not exclude cyclosporine or tacrolimus; they can cause this syndrome at low doses or after years. Lower the dose or stop the drug. Sirolimus has very few recorded cases of neurotoxicity and may be an alternative.';
    } else if (ctxId === 'eclampsia') {
      extra = ' Treat the eclampsia itself. Anticonvulsants work when seizure activity is identified; in eclampsia there is evidence for magnesium sulfate for seizure control. Continuous EEG is often needed.';
    } else if (ctxId === 'eeg') {
      extra = ' Cortical visual loss is the typical focal deficit because the occiput is involved, but any deficit can occur. Nonconvulsive seizures are described, so keep a low threshold for EEG.';
    } else {
      extra = ' Judicious lowering uses an IV agent such as labetalol or nicardipine, plus removal of an offending drug and treatment of the underlying condition.';
    }
    const line = 'The calculated ~20% line is ' + target + ' mmHg. ';
    let lead = '';
    if (onLine) lead = 'Planned MAP sits on the book’s initial ~20% cut. Use it when you judge the pressure very elevated. Further lowering may cause secondary ischemia and possibly infarction. ';
    else if (past) lead = 'This plan is past the initial ~20%. Further lowering may cause secondary ischemia and possibly infarction as pressure drops below the lower range of autoregulatory capability. ';
    else lead = 'This plan has not yet taken the ~20% the book uses as the initial lowering when pressure is very elevated. ';
    setMsg('map-msg', line + lead + extra, kind);
  };
  now.addEventListener('input', paint);
  plan.addEventListener('input', paint);
  ctx.forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.forEach((other) => other.setAttribute('aria-pressed', other === btn ? 'true' : 'false'));
      paint();
    });
  });
  paint();
}

function bindVent() {
  const box = document.querySelector('#w-vent');
  if (!box) return;
  const vcInput = byId('vent-vc');
  if (!vcInput) return;
  const paint = () => {
    const vc = Math.round(clamp(vcInput.value, 0.3, 4, 1.8) * 10) / 10;
    vcInput.value = String(vc);
    setText('vent-vc-out', vc.toFixed(1));
    setText('vent-vc-b', vc.toFixed(1));
    const lowVc = vc < 1;
    const mif = pressed('vent-mif');
    const palate = pressed('vent-palate');
    const late = pressed('vent-late');
    const mg = pressed('vent-mg');
    const need = mif || lowVc || palate;
    const vcV = byId('vent-vc-v');
    const mifV = byId('vent-mif-v');
    const airV = byId('vent-air-v');
    if (vcV) vcV.classList.toggle('is-alarm', lowVc);
    if (mifV) mifV.classList.toggle('is-alarm', mif);
    if (airV) airV.classList.toggle('is-alarm', palate);
    setText('vent-mif-b', mif ? 'Below' : 'Holds');
    setText('vent-air-b', palate ? 'Weak' : 'OK');
    let kind = 'is-ok';
    let state = 'Holding';
    let stateKind = '';
    if (need) { kind = 'is-alarm'; state = 'Intubate'; stateKind = 'is-alarm'; }
    else if (late) { kind = ''; state = 'Gas late'; stateKind = 'is-warn'; }
    setState('vent-state', state, stateKind);
    drawWave(byId('vent-wave'), need);
    let msg = '';
    if (need) {
      msg = 'Consider endotracheal intubation. ';
      if (mif || lowVc) msg += 'The book’s line is an MIF that has fallen to below –25 cmH₂O or a VC under 1 L. ';
      if (palate) msg += 'Severe palatal weakness may require intubation to prevent acute upper airway obstruction or recurrent aspiration. ';
      if (!late) msg += 'Do this on clinical assessment. Do not wait until oxygen saturation drops or CO₂ retention develops. ';
      else msg += 'Saturation or CO₂ has already moved. That is late, not the signal you were supposed to wait for. ';
      if (mg && !palate && !late) msg += 'In myasthenia gravis, noninvasive ventilation may be considered initially in lieu of intubation. ';
      if (mg && (palate || late)) msg += 'Noninvasive ventilation is generally insufficient with severe bulbar weakness or ventilatory failure with hypercarbia. ';
    } else {
      msg = 'MIF is not marked below –25 cmH₂O, VC is not under 1 L, and palatal weakness is not marked severe. ';
      if (late) msg += 'A falling saturation or CO₂ retention means hypoventilation is already present. Decide from the clinical assessment rather than treating this moment as the start of the decision. ';
      else msg += 'Follow arterial blood gases and pulse oximetry, and reassess mechanics before the saturation falls. ';
      if (mg) msg += 'When ventilatory support is needed, noninvasive ventilation may be considered initially in myasthenia gravis in lieu of intubation. It is generally insufficient once bulbar weakness is severe or there is ventilatory failure with hypercarbia. ';
    }
    msg += 'Principles of mechanical ventilation are discussed in Chap. 313.';
    setMsg('vent-msg', msg, kind);
  };
  vcInput.addEventListener('input', paint);
  ['vent-mif', 'vent-palate', 'vent-late', 'vent-mg'].forEach((id) => bindToggle(id, paint));
  paint();
}

function bindWeak() {
  const box = document.querySelector('#w-weak');
  if (!box) return;
  const buttons = [...box.querySelectorAll('button[data-case]')];
  const cases = {
    cip: {
      state: 'Neuropathy',
      site: 'Nerve',
      clock: 'Wk–mo',
      text: 'Critical illness polyneuropathy, the most common PNS complication of prolonged critical illness, sepsis, and multisystem organ failure. Findings are diffuse weakness, decreased reflexes, and distal sensory loss, with a diffuse symmetric distal axonal sensorimotor neuropathy and axonal degeneration. Cytokines associated with sepsis and SIRS are thought to play a role. Up to 70% of patients with the sepsis syndrome have some neuropathy; far fewer need prolonged ventilation. Aggressive glycemic control with insulin infusions appears to decrease the risk. Treatment is supportive. Recovery is usual but may take weeks to months.'
    },
    block: {
      state: 'Blockade',
      site: 'Junction',
      clock: 'Days',
      text: 'Prolonged neuromuscular blockade from a nondepolarizing blocker such as pancuronium, vecuronium, rocuronium, or cisatracurium. Risk rises with female sex, metabolic acidosis, and renal failure. It does not appear to produce permanent damage to the PNS. Once the drug is stopped, full strength returns, although this may take days. Use the lowest dose and a peripheral nerve stimulator. Aminoglycosides and beta-blocking agents can also impair transmission, but in the ICU these blockers are most commonly responsible.'
    },
    thick: {
      state: 'Myosin loss',
      site: 'Muscle',
      clock: 'Wk–mo',
      text: 'Thick-filament myopathy: true muscle damage with loss of thick (myosin) filaments, not lingering blockade at the junction. The usual setting is asthma treated with high-dose glucocorticoids and an nd-NMBA; it has occasionally been described with high-dose glucocorticoids or sepsis alone. It is recognized when weaning fails after the lung recovers. If the patient survives the critical illness, the myopathy invariably improves and most patients return to normal, over weeks or months, and tracheotomy with prolonged ventilatory support may be necessary. Some patients keep residual long-term weakness, with atrophy and fatigue limiting ambulation. Avoiding nd-NMBAs is the only prevention offered, and it is not always possible. A nerve stimulator is more likely to prevent prolonged junctional blockade than this myopathy.'
    },
    necro: {
      state: 'Necrosis',
      site: 'Muscle',
      clock: 'Days',
      warn: true,
      text: 'Acute necrotizing intensive care myopathy, the less common pattern in profound sepsis. Weakness reaches a profound level over just a few days, and serum creatine kinase and urine myoglobin may rise. EMG and biopsy may be normal at first, then show abnormal spontaneous activity and panfascicular necrosis with inflammation. Acute rhabdomyolysis can also come from alcohol ingestion or from compartment syndromes.'
    },
    cache: {
      state: 'Cachectic',
      site: 'Muscle',
      clock: 'Catabolic',
      text: 'Cachectic myopathy: the catabolic picture attributed to elevated cortisol, catecholamine release, and other circulating factors induced by SIRS. Serum creatine kinase and EMG are normal. Muscle biopsy shows type II fiber atrophy.'
    }
  };
  const paint = () => {
    const btn = buttons.find((b) => b.getAttribute('aria-pressed') === 'true');
    const item = btn ? cases[btn.dataset.case] : null;
    if (!item) {
      setState('weak-state', 'Pick one', '');
      setText('weak-type', '—');
      setText('weak-clock', '—');
      setMsg('weak-msg', 'Five pictures from this chapter. Sensory loss points at nerve. A normal creatine kinase with type II atrophy is not the same disease as myosin loss.', '');
      drawWave(byId('weak-wave'), false);
      const typeV = byId('weak-type-v');
      const clockV = byId('weak-clock-v');
      if (typeV) typeV.classList.remove('is-alarm', 'is-warn');
      if (clockV) clockV.classList.remove('is-alarm', 'is-warn');
      return;
    }
    setState('weak-state', item.state, item.warn ? 'is-alarm' : '');
    setText('weak-type', item.site);
    setText('weak-clock', item.clock);
    setMsg('weak-msg', item.text, item.warn ? 'is-alarm' : 'is-ok');
    drawWave(byId('weak-wave'), !!item.warn);
    const typeV = byId('weak-type-v');
    const clockV = byId('weak-clock-v');
    if (typeV) {
      typeV.classList.toggle('is-alarm', !!item.warn);
      typeV.classList.toggle('is-warn', item.site === 'Junction');
    }
    if (clockV) clockV.classList.toggle('is-warn', item.clock === 'Days' && !!item.warn);
  };
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((other) => other.setAttribute('aria-pressed', other === btn ? 'true' : 'false'));
      paint();
    });
  });
  paint();
}
})();
