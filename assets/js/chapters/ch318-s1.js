/* Chapter 318 section 1: CPP, neuraxis sorter, ICP steps, secondary insults, post-arrest signs, sodium ceiling. */
Site.ready(() => {
  const { h, esc } = Site;

  function clamp(n, min, max, fallback) {
    const x = Number(n);
    if (!Number.isFinite(x)) return fallback;
    return Math.max(min, Math.min(max, x));
  }

  function wavePath(amp, alarm) {
    const a = Math.max(8, Math.min(34, amp));
    const base = 64;
    const peak = Math.max(8, base - a);
    const cycles = 4;
    const span = 360 / cycles;
    let d = 'M0 ' + base;
    for (let c = 0; c < cycles; c++) {
      const x = c * span;
      const up = Math.max(0, x + span * 0.18);
      const notch = Math.max(0, x + span * 0.36);
      const down = Math.max(0, x + span * 0.72);
      d += ' L' + up.toFixed(1) + ' ' + peak.toFixed(1);
      d += ' L' + notch.toFixed(1) + ' ' + Math.max(8, base - a * 0.45).toFixed(1);
      d += ' L' + down.toFixed(1) + ' ' + base.toFixed(1);
    }
    return { d: d + ' L360 ' + base, alarm };
  }

  function screen(label) {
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

  function vital(ch, valueEl, unit) {
    const tile = h('div', { class: 'mon-vital' },
      h('span', { class: 'mon-ch' }, ch), valueEl, h('small', {}, unit));
    return tile;
  }

  function choices(names, onPick) {
    const box = h('div', { class: 'w-choices', role: 'group' });
    const buttons = names.map((name, i) => {
      const b = h('button', { type: 'button', 'aria-pressed': 'false' }, name);
      b.addEventListener('click', () => onPick(i, b, buttons));
      box.append(b);
      return b;
    });
    return { box, buttons };
  }

  /* ----- Table 318-1 localization ----- */
  (function setupAxis() {
    const root = document.querySelector('#w-axis .w-body');
    if (!root) return;
    const cases = [
      {
        stem: 'Nonconvulsive status epilepticus in a patient who will not wake.',
        options: ['Hemispheres · global encephalopathy', 'Hemispheres · focal deficit', 'Spinal cord', 'Muscle'],
        answer: 0,
        why: 'Table 318-1 lists seizure — postictal or nonconvulsive status epilepticus — under global encephalopathy of the cerebral hemispheres, not as a focal deficit and not as a cord or muscle syndrome.'
      },
      {
        stem: 'Subdural empyema with a new hemiparesis.',
        options: ['Hemispheres · global encephalopathy', 'Hemispheres · focal deficit', 'Brainstem/cerebellum', 'Neuromuscular junction'],
        answer: 1,
        why: 'Abscess and subdural empyema sit under focal deficits of the cerebral hemispheres, with ischemic stroke, tumor, intraparenchymal hemorrhage, and subdural/epidural hematoma.'
      },
      {
        stem: 'Quadriplegia a few days after a rapid rise in sodium. MRI later shows a pontine lesion.',
        options: ['Brainstem/cerebellum · central pontine myelinolysis', 'Hemispheres · Wernicke’s disease', 'Spinal cord · myelitis', 'Peripheral nerve · demyelinating'],
        answer: 0,
        why: 'Central pontine myelinolysis is listed under brainstem/cerebellum. Wernicke’s disease is listed separately, under hemispheric global encephalopathy. The preferred name in the text is osmotic demyelination syndrome.'
      },
      {
        stem: 'Back pain, fever, and a sensory level. Imaging shows a compressive epidural collection.',
        options: ['Spinal cord · mass effect (epidural abscess)', 'Hemispheres · meningitis', 'Brainstem · basilar artery thrombosis', 'Muscle · rhabdomyolysis'],
        answer: 0,
        why: 'Epidural abscess is under spinal-cord mass effect and compression, with disk herniation and epidural hematoma. Meningitis is a hemispheric global encephalopathy, not this cord syndrome.'
      },
      {
        stem: 'Flaccid weakness and areflexia after a long ICU stay. Nerve conduction shows an axonal neuropathy.',
        options: ['Peripheral nerve · axonal (critical illness polyneuropathy)', 'Peripheral nerve · demyelinating', 'Neuromuscular junction', 'Muscle · critical illness myopathy'],
        answer: 0,
        why: 'Critical illness polyneuropathy is the axonal peripheral-nerve row, with neuromuscular-blocking-agent complications, uremia, hyperglycemia, and chemotherapeutic or antiretroviral effects. Guillain-Barré and CIDP are the demyelinating rows.'
      },
      {
        stem: 'Ascending weakness and a demyelinating neuropathy on conduction studies, not a new ICU axonal injury.',
        options: ['Peripheral nerve · demyelinating', 'Peripheral nerve · axonal', 'Neuromuscular junction · botulism', 'Spinal cord · ischemia'],
        answer: 0,
        why: 'Guillain-Barré syndrome and chronic inflammatory demyelinating polyneuropathy are the demyelinating peripheral-nerve syndromes in the table.'
      },
      {
        stem: 'Fatiguing weakness after aminoglycosides, with a known defect of neuromuscular transmission.',
        options: ['Neuromuscular junction', 'Peripheral nerve · axonal', 'Muscle · electrolyte disturbance', 'Hemispheres · medication-related encephalopathy'],
        answer: 0,
        why: 'The neuromuscular-junction rows are prolonged neuromuscular blockade, aminoglycosides, and myasthenia gravis, Lambert-Eaton syndrome, or botulism. Sedatives that cloud consciousness are a hemispheric encephalopathy, a different problem.'
      },
      {
        stem: 'Profound weakness. Biopsy shows a thick-filament myopathy. Phosphate is very low.',
        options: ['Muscle', 'Peripheral nerve · axonal', 'Neuromuscular junction', 'Spinal cord · trauma'],
        answer: 0,
        why: 'Thick-filament myopathy is listed under critical illness myopathy. The muscle block also includes cachectic and acute necrotizing myopathy, hypokalemia or hyperkalemia, hypophosphatemia, and rhabdomyolysis.'
      }
    ];
    let i = 0;
    let locked = false;
    const stem = h('p', { class: 'w-stem' });
    const feedback = h('div', { class: 'w-feedback', role: 'status', 'aria-live': 'polite' });
    const next = h('button', { type: 'button', class: 'btn' }, 'Next finding');
    let buttons = [];
    const holder = h('div');

    function paint() {
      const c = cases[i];
      stem.textContent = 'Finding ' + (i + 1) + ' of ' + cases.length + '. ' + c.stem;
      feedback.hidden = true;
      feedback.className = 'w-feedback';
      feedback.textContent = '';
      locked = false;
      holder.replaceChildren();
      const built = choices(c.options, (pick, btn, all) => {
        if (locked) return;
        locked = true;
        all.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
        const ok = pick === c.answer;
        feedback.hidden = false;
        feedback.className = 'w-feedback ' + (ok ? 'ok' : 'no');
        feedback.textContent = (ok ? 'Matches Table 318-1. ' : 'Not this row. ') + c.why;
      });
      buttons = built.buttons;
      holder.append(built.box);
    }

    next.addEventListener('click', () => {
      i = (i + 1) % cases.length;
      paint();
    });
    root.append(
      h('p', { class: 'w-note' }, 'Sort the finding into the localization Table 318-1 actually prints. Global encephalopathy and a focal hemispheric lesion are different rows.'),
      stem,
      holder,
      feedback,
      next
    );
    paint();
  })();

  /* ----- CPP monitor ----- */
  (function setupCpp() {
    const root = document.querySelector('#w-cpp .w-body');
    if (!root) return;
    const saved = Site.store.get('ch318s1-cpp', { map: 80, icp: 24, auto: 'intact' });
    let auto = saved.auto === 'lost' ? 'lost' : 'intact';

    const mapIn = h('input', { id: 'cpp-map', type: 'range', min: '40', max: '160', step: '1', value: String(clamp(saved.map, 40, 160, 80)), 'aria-label': 'Mean arterial pressure in millimeters of mercury' });
    const icpIn = h('input', { id: 'cpp-icp', type: 'range', min: '0', max: '45', step: '1', value: String(clamp(saved.icp, 0, 45, 24)), 'aria-label': 'Intracranial pressure in millimeters of mercury' });
    const mapOut = h('output', { for: 'cpp-map' }, '80');
    const icpOut = h('output', { for: 'cpp-icp' }, '24');
    const vMap = h('b', {}, '80');
    const vIcp = h('b', {}, '24');
    const vCpp = h('b', {}, '56');
    const tileMap = vital('MAP', vMap, 'mmHg');
    const tileIcp = vital('ICP', vIcp, 'mmHg');
    const tileCpp = vital('CPP', vCpp, 'mmHg');
    const state = h('span', { class: 'mon-state' }, 'Checking');
    const drawn = screen('Arterial sketch that flattens when CPP is below 60 or ICP is 20 or higher');
    const alarm = h('p', { class: 'mon-alarm' });
    const autoBox = choices(['Autoregulation intact', 'Autoregulation lost'], (pick, btn, all) => {
      auto = pick === 0 ? 'intact' : 'lost';
      all.forEach((b, j) => b.setAttribute('aria-pressed', j === pick ? 'true' : 'false'));
      paint();
    });
    autoBox.buttons[auto === 'intact' ? 0 : 1].setAttribute('aria-pressed', 'true');

    function paint() {
      const map = clamp(mapIn.value, 40, 160, 80);
      const icp = clamp(icpIn.value, 0, 45, 24);
      const cpp = map - icp;
      mapIn.value = String(map);
      icpIn.value = String(icp);
      mapOut.textContent = String(map);
      icpOut.textContent = String(icp);
      vMap.textContent = String(map);
      vIcp.textContent = String(icp);
      vCpp.textContent = String(cpp);
      const icpBad = icp >= 20;
      const cppBad = cpp < 60;
      const bad = icpBad || cppBad;
      tileIcp.className = 'mon-vital' + (icpBad ? ' is-alarm' : '');
      tileCpp.className = 'mon-vital' + (cppBad ? ' is-alarm' : '');
      tileMap.className = 'mon-vital';
      const w = wavePath(bad ? 14 : Math.max(12, Math.min(32, 10 + cpp / 5)), bad);
      drawn.path.setAttribute('d', w.d);
      drawn.path.setAttribute('class', bad ? 'is-alarm' : '');
      let sentence;
      if (icpBad && cppBad) {
        sentence = 'ICP is not under 20 mmHg, and CPP is under 60 mmHg. CPP is MAP minus ICP. Table 318-2 treats ICP above 20–25 mmHg for more than 5 minutes, and the general goal is CPP at or above 60.';
      } else if (icpBad) {
        sentence = 'ICP is at or above 20 mmHg, so the printed goal (ICP under 20) is missed. CPP still meets ≥60 mmHg. Treatment in the table starts when ICP stays above 20–25 mmHg for more than 5 minutes.';
      } else if (cppBad) {
        sentence = 'CPP is under 60 mmHg. CPP = MAP − ICP, and the goal is CPP ≥60 mmHg even when you are not monitoring every patient.';
      } else {
        sentence = 'Both printed goals are met: ICP under 20 mmHg and CPP at or above 60 mmHg. CPP = MAP − ICP.';
      }
      if (auto === 'lost') {
        sentence += ' Autoregulation lost: Fig. 318-1 panel B, flow is pressure-dependent throughout, so this CPP is the driving pressure you still control.';
        state.textContent = bad ? 'Pressure passive' : 'Passive, on target';
        state.className = 'mon-state ' + (bad ? 'is-alarm' : 'is-warn');
      } else {
        sentence += ' Autoregulation intact: arterioles dilate when pressure falls and constrict when it rises, until the extreme high or low end, where flow tracks pressure. Vasodilation also adds intracranial blood volume and can push ICP up.';
        state.textContent = bad ? 'Off target' : 'On target';
        state.className = 'mon-state ' + (bad ? 'is-alarm' : '');
      }
      alarm.textContent = sentence;
      alarm.className = 'mon-alarm ' + (bad ? 'is-alarm' : 'is-ok');
      Site.store.set('ch318s1-cpp', { map, icp, auto });
    }

    mapIn.addEventListener('input', paint);
    icpIn.addEventListener('input', paint);
    root.append(
      h('p', { class: 'w-note' }, 'CPP = MAP − ICP. Goals from the chapter: ICP <20 mmHg and CPP ≥60 mmHg. Slider ends are the control range, not extra targets.'),
      h('div', { class: 'w-grid' },
        h('div', {},
          h('div', { class: 'w-row' }, h('label', { for: 'cpp-map' }, 'MAP'), mapOut, mapIn),
          h('div', { class: 'w-row' }, h('label', { for: 'cpp-icp' }, 'ICP'), icpOut, icpIn),
          h('p', { class: 'w-choice' }, 'Fig. 318-1'),
          autoBox.box
        ),
        h('div', { class: 'mon-screen' },
          h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'ART / ICP'), state),
          drawn.svg,
          h('div', { class: 'mon-vitals' }, tileMap, tileIcp, tileCpp),
          alarm
        )
      )
    );
    paint();
  })();

  /* ----- ICP next step ----- */
  (function setupIcp() {
    const root = document.querySelector('#w-icp .w-body');
    if (!root) return;
    const cases = [
      {
        ch: 'ICP 28',
        state: 'Hydrocephalus',
        alarm: true,
        stem: 'Subarachnoid hemorrhage with hydrocephalus. A ventriculostomy is in place. ICP has been 28 mmHg for 8 minutes. What is the principal step?',
        options: [
          'Drain CSF through the ventriculostomy',
          'Dexamethasone 4 mg every 6 h as the main treatment',
          'Decompressive craniectomy now',
          'Hyperventilate for the rest of the day'
        ],
        answer: 0,
        why: 'The principal cause is impaired CSF drainage, so ventricular drainage is likely to be sufficient and most appropriate (Table 318-2, step 2). You may change the order for the specific cause. Dexamethasone is for vasogenic edema from tumor or abscess. Craniectomy is second-tier, for refractory ICP. Hyperventilation, if used, is short-term to a Paco₂ of 30–35 mmHg, or skip it. Repeat CT if a mass could be evacuated.'
      },
      {
        ch: 'ICP 26',
        state: 'Cytotoxic',
        alarm: true,
        stem: 'Severe head trauma. Cytotoxic edema is the driver. No ventriculostomy. ICP 26 mmHg for 10 minutes. Which choice matches the chapter?',
        options: [
          'Head up and midline, then mannitol 25–100 g every 4 h (osmolality under 320 mosmol) or 30 mL of 23.4% saline. Do not give dexamethasone.',
          'Dexamethasone 4 mg every 6 h first, because all edema is vasogenic',
          'Hypotonic IV fluid to replace urinary losses',
          'Go straight to pentobarbital coma before osmotherapy'
        ],
        answer: 0,
        why: 'In head trauma and stroke, osmotic agents are an appropriate early step for cytotoxic edema. The table still lists head elevation and midline position first, drainage only if a ventriculostomy is in place, then osmotherapy. Glucocorticoids are avoided in head trauma and in ischemic and hemorrhagic stroke. Hypotonic fluids are avoided. Barbiturate coma is second-tier. Repeat CT looking for a mass to evacuate.'
      },
      {
        ch: 'ICP 24',
        state: 'Vasogenic',
        alarm: true,
        stem: 'Abscess with vasogenic edema. ICP 24 mmHg. Which glucocorticoid statement is the one in the table?',
        options: [
          'No glucocorticoid is ever used for raised ICP',
          'Dexamethasone 4 mg every 6 h is used for vasogenic edema from tumor or abscess',
          'Use the same dexamethasone dose for ischemic stroke',
          'Steroids replace osmotherapy and CSF drainage in every patient'
        ],
        answer: 1,
        why: 'Dexamethasone 4 mg every 6 h is the printed regimen for vasogenic edema from tumor or abscess. Avoid glucocorticoids in head trauma, ischemic stroke, and hemorrhagic stroke. Steroids do not replace the rest of the ladder, and the order can still be changed for the cause.'
      },
      {
        ch: 'Pupil',
        state: 'Late sign',
        alarm: true,
        stem: 'The patient is now comatose and one pupil has enlarged. You need the fastest fall in cerebral blood volume while a definitive step is set up.',
        options: [
          'Intubate and hyperventilate briefly',
          'Start a long hyperventilation run and stop it abruptly once ICP falls',
          'Give oral clonazepam',
          'This is only drowsiness, so watch for another hour'
        ],
        answer: 0,
        why: 'Drowsiness is early. Coma and a unilateral pupil are late and need immediate intervention. The fastest emergent step is intubation and hyperventilation, which vasoconstricts and lowers cerebral blood volume. Keep it short, to a Paco₂ of 30–35 mmHg, or skip it; the effect often lasts only several hours because the interstitium buffers pH, and abrupt cessation can rebound ICP. Clonazepam is for posthypoxic myoclonus, not this crisis.'
      },
      {
        ch: 'CPP 50',
        state: 'Low CPP',
        alarm: true,
        stem: 'ICP 24 mmHg, MAP 74 mmHg, so CPP is 50 mmHg. Autoregulation seems intact. The patient is euvolemic. What can a vasopressor do?',
        options: [
          'Raise MAP with phenylephrine, dopamine, or norepinephrine so CPP is at least 60. ICP may fall.',
          'Lower MAP, because a higher pressure always raises ICP',
          'Start norepinephrine and leave the patient hypovolemic',
          'Avoid pressors whenever autoregulation is intact'
        ],
        answer: 0,
        why: 'CPP = MAP − ICP, and the goal is ≥60 mmHg. If autoregulation is intact, raising MAP can relieve ischemia, allow vasoconstriction, shrink blood volume, and lower ICP. Keep euvolemia. The CPP target may be adjusted to that patient’s autoregulation. Pressors are step 7, not a substitute for treating the cause. Sedation with morphine, propofol, or midazolam, and paralysis if needed, means the patient is intubated by then if not before.'
      },
      {
        ch: 'Refractory',
        state: 'Second tier',
        alarm: true,
        stem: 'ICP stays above 25 mmHg after position, drainage, osmotherapy, the right steroid decision, sedation, a short hyperventilation trial, and pressors with euvolemia. Which second-tier statement matches the chapter?',
        options: [
          'Craniectomy, high-dose barbiturates (“pentobarb coma”), or hypothermia to 33°C. Only decompressive hemicraniectomy has been shown to improve outcome in select patients.',
          'All three second-tier options have the same proof of better outcome',
          'Hypothermia to 30°C is the first proven step',
          'Neuromuscular blockade alone is the second tier'
        ],
        answer: 0,
        why: 'Table steps 8a to 8c are decompressive craniectomy, pentobarb coma, and hypothermia to 33°C. They have significant side effects. Only decompressive hemicraniectomy has been shown to improve outcome in select patients. Keep repeating CT for a surgical mass. Paralysis is part of step 5, not the refractory tier.'
      }
    ];
    let i = 0;
    let locked = false;
    const stem = h('p', { class: 'w-stem' });
    const feedback = h('div', { class: 'w-feedback', role: 'status', 'aria-live': 'polite' });
    const state = h('span', { class: 'mon-state is-alarm' }, '');
    const alarm = h('p', { class: 'mon-alarm is-alarm' });
    const drawn = screen('Pressure trace while you choose the next ICP step');
    const vCh = h('b', {}, '');
    const tile = vital('ICP', vCh, 'case');
    const holder = h('div');
    const next = h('button', { type: 'button', class: 'btn' }, 'Next case');

    function paintCase() {
      const c = cases[i];
      stem.textContent = 'Case ' + (i + 1) + ' of ' + cases.length + '. ' + c.stem;
      state.textContent = c.state;
      vCh.textContent = c.ch;
      tile.className = 'mon-vital is-alarm';
      const w = wavePath(12, true);
      drawn.path.setAttribute('d', w.d);
      drawn.path.setAttribute('class', 'is-alarm');
      alarm.textContent = 'Goal on this screen is still ICP under 20 mmHg and CPP at or above 60 mmHg. Pick the step that matches the mechanism, not the first drug you remember.';
      feedback.hidden = true;
      feedback.className = 'w-feedback';
      feedback.textContent = '';
      locked = false;
      holder.replaceChildren();
      const built = choices(c.options, (pick, btn, all) => {
        if (locked) return;
        locked = true;
        all.forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
        const ok = pick === c.answer;
        feedback.hidden = false;
        feedback.className = 'w-feedback ' + (ok ? 'ok' : 'no');
        feedback.textContent = (ok ? 'That is the chapter’s step. ' : 'That choice fights the mechanism. ') + c.why;
        alarm.textContent = ok ? 'Channel matches the mechanism in the text.' : 'Reread the mechanism, then the table order. You may alter the order for the cause.';
        alarm.className = 'mon-alarm ' + (ok ? 'is-ok' : 'is-alarm');
        state.textContent = ok ? 'Matched' : 'Mismatch';
        state.className = 'mon-state ' + (ok ? '' : 'is-alarm');
      });
      holder.append(built.box);
    }

    next.addEventListener('click', () => {
      i = (i + 1) % cases.length;
      paintCase();
    });
    root.append(
      h('p', { class: 'w-note' }, 'Six decisions from Table 318-2 and the paragraphs around it. Throughout, consider repeat head CT for a mass you can evacuate.'),
      h('div', { class: 'mon-screen' },
        h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'ICP channel'), state),
        drawn.svg,
        h('div', { class: 'mon-vitals' }, tile),
        alarm
      ),
      stem,
      holder,
      feedback,
      next
    );
    paintCase();
  })();

  /* ----- Secondary insults ----- */
  (function setupInsults() {
    const root = document.querySelector('#w-insults .w-body');
    if (!root) return;
    const sbp = h('input', { id: 'ins-sbp', type: 'range', min: '60', max: '180', step: '1', value: '85', 'aria-label': 'Systolic blood pressure' });
    const spo = h('input', { id: 'ins-spo', type: 'range', min: '70', max: '100', step: '1', value: '88', 'aria-label': 'Pulse oximetry saturation' });
    const glu = h('input', { id: 'ins-glu', type: 'range', min: '2', max: '20', step: '0.1', value: '12', 'aria-label': 'Serum glucose in millimoles per liter' });
    const sbpOut = h('output', { for: 'ins-sbp' }, '85');
    const spoOut = h('output', { for: 'ins-spo' }, '88');
    const gluOut = h('output', { for: 'ins-glu' }, '12.0');
    const vSbp = h('b', {}, '85');
    const vSpo = h('b', {}, '88');
    const vGlu = h('b', {}, '12.0');
    const tileS = vital('SBP', vSbp, 'mmHg');
    const tileO = vital('SpO₂', vSpo, '%');
    const tileG = vital('GLU', vGlu, 'mmol/L');
    const state = h('span', { class: 'mon-state is-alarm' }, 'Insults');
    const alarm = h('p', { class: 'mon-alarm is-alarm' });
    const drawn = screen('Trace that alarms when systolic pressure, saturation, glucose, or temperature leaves the chapter targets');
    let mins = '10';
    let fever = true;
    const minBox = choices(['Under 10 min', '10 min or longer'], (pick, btn, all) => {
      mins = pick === 0 ? 'short' : '10';
      all.forEach((b, j) => b.setAttribute('aria-pressed', j === pick ? 'true' : 'false'));
      paint();
    });
    minBox.buttons[1].setAttribute('aria-pressed', 'true');
    const febBox = choices(['Normothermia', 'Fever'], (pick, btn, all) => {
      fever = pick === 1;
      all.forEach((b, j) => b.setAttribute('aria-pressed', j === pick ? 'true' : 'false'));
      paint();
    });
    febBox.buttons[1].setAttribute('aria-pressed', 'true');

    function paint() {
      const s = clamp(sbp.value, 60, 180, 85);
      const o = clamp(spo.value, 70, 100, 88);
      const g = clamp(Number(glu.value), 2, 20, 12);
      sbp.value = String(s);
      spo.value = String(o);
      glu.value = String(Math.round(g * 10) / 10);
      const gTxt = (Math.round(g * 10) / 10).toFixed(1);
      sbpOut.textContent = String(s);
      spoOut.textContent = String(o);
      gluOut.textContent = gTxt;
      vSbp.textContent = String(s);
      vSpo.textContent = String(o);
      vGlu.textContent = gTxt;
      const lowP = s < 90;
      const lowO = o < 90;
      const highG = g >= 10;
      tileS.className = 'mon-vital' + (lowP ? ' is-alarm' : '');
      tileO.className = 'mon-vital' + (lowO ? ' is-alarm' : '');
      tileG.className = 'mon-vital' + (highG ? ' is-alarm' : '');
      const bad = lowP || lowO || highG || fever;
      const w = wavePath(bad ? 12 : 28, bad);
      drawn.path.setAttribute('d', w.d);
      drawn.path.setAttribute('class', bad ? 'is-alarm' : '');
      state.textContent = bad ? 'Secondary hit' : 'Guarded';
      state.className = 'mon-state ' + (bad ? 'is-alarm' : '');
      const bits = [];
      if (lowP && mins === '10') bits.push('Systolic pressure is under 90 mmHg for 10 minutes or longer. Events that short have been shown to worsen outcome after traumatic brain injury, often without an obvious change in the exam.');
      else if (lowP) bits.push('Systolic pressure is under 90 mmHg. The chapter’s cited harm is an event as short as 10 minutes; the control is set shorter than that, which is not a free pass.');
      if (lowO && lowP) bits.push('SpO₂ is under 90% and hypotension is also present. Hypoxia, particularly combined with hypotension, causes secondary brain injury.');
      else if (lowO) bits.push('SpO₂ is under 90%. Hypoxia causes secondary injury and is worse when hypotension is present too.');
      if (highG) bits.push('Glucose is at or above the printed ceiling of 10.0 mmol/L (180 mg/dL). IV insulin is preferred over subcutaneous insulin because it regulates the level more tightly.');
      else bits.push('Glucose is under 10.0 mmol/L (180 mg/dL). Hypoglycemia appears equally detrimental, and the optimal target is still uncertain. This slider does not add a hypoglycemia cutoff the chapter does not print.');
      if (fever) bits.push('Fever is on. Fever worsens experimental ischemia and has been associated with worse outcome after stroke and head trauma. The goal is normothermia, which antipyretics and cooling blankets may not achieve.');
      else bits.push('Temperature is at the goal of normothermia.');
      if (!lowP && !lowO && !highG && !fever) {
        bits.length = 0;
        bits.push('None of the printed secondary-insult alarms are on: SBP is at least 90, SpO₂ is at least 90, glucose is under 10.0 mmol/L, and the goal is normothermia. These insults are often silent, so the exam can look unchanged while they accumulate. Episodes of hypoglycemia appear equally detrimental, and the chapter does not print a low cutoff, so a glucose under 10.0 is not proof the level is safe.');
      }
      alarm.textContent = bits.join(' ');
      alarm.className = 'mon-alarm ' + (bad ? 'is-alarm' : 'is-ok');
    }

    [sbp, spo, glu].forEach((el) => el.addEventListener('input', paint));
    root.append(
      h('p', { class: 'w-note' }, 'Thresholds printed for secondary injury after trauma or stroke. The slider limits are only the control range.'),
      h('div', { class: 'w-grid' },
        h('div', {},
          h('div', { class: 'w-row' }, h('label', { for: 'ins-sbp' }, 'Systolic'), sbpOut, sbp),
          h('p', { class: 'w-note' }, 'How long has SBP been under 90?'),
          minBox.box,
          h('div', { class: 'w-row' }, h('label', { for: 'ins-spo' }, 'SpO₂'), spoOut, spo),
          h('div', { class: 'w-row' }, h('label', { for: 'ins-glu' }, 'Glucose'), gluOut, glu),
          h('p', { class: 'w-note' }, 'Temperature goal'),
          febBox.box
        ),
        h('div', { class: 'mon-screen' },
          h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'Secondary'), state),
          drawn.svg,
          h('div', { class: 'mon-vitals' }, tileS, tileO, tileG),
          alarm
        )
      )
    );
    paint();
  })();

  /* ----- Post-arrest prognosis ----- */
  (function setupProg() {
    const root = document.querySelector('#w-prognosis .w-body');
    if (!root) return;
    const items = [
      ['pupil-ok', 'Normal pupillary light responses', 'better'],
      ['doll', 'Intact oculocephalic (doll’s eyes), oculovestibular (caloric), and corneal reflexes', 'better'],
      ['dilated', 'Persistently dilated pupils that do not react to light', 'concern'],
      ['day57', 'At 5–7 days: absent pupillary light reflex, or extensor or absent motor response to pain', 'poor'],
      ['day3', 'Day-3 motor function no better than extensor posturing, after mild hypothermia', 'day3'],
      ['n20', 'Bilateral absence of the N20 on SSEP after several days', 'poor'],
      ['burst', 'Burst-suppression myoclonic status on EEG, or a nonreactive EEG', 'poor'],
      ['nse', 'Neuron-specific enolase >60 μg/L in the first 1–3 days', 'poor'],
      ['meta', 'Metabolic disturbance still present', 'confound'],
      ['sed', 'High-dose sedative medication', 'confound'],
      ['hypo', 'Treated with mild hypothermia', 'confound']
    ];
    const box = h('div');
    const inputs = {};
    items.forEach(([id, label]) => {
      const input = h('input', { type: 'checkbox', id: 'px-' + id });
      inputs[id] = input;
      input.addEventListener('change', paint);
      box.append(h('label', { class: 'w-check', for: 'px-' + id }, input, label));
    });
    const state = h('span', { class: 'mon-state' }, 'No signs in');
    const alarm = h('p', { class: 'mon-alarm' });
    const drawn = screen('Slow trace used while you assemble a post-arrest prognosis');
    const vN = h('b', {}, '0');
    const tile = vital('Signs', vN, 'ticked');

    function paint() {
      const on = (id) => inputs[id].checked;
      const n = items.filter(([id]) => on(id)).length;
      vN.textContent = String(n);
      const poor = on('day57') || on('n20') || on('burst') || on('nse') || on('dilated');
      const better = on('pupil-ok') || on('doll');
      const confound = on('meta') || on('sed') || on('hypo');
      const bits = [];
      if (on('pupil-ok')) bits.push('Normal pupillary light responses are one sign of intact brainstem function, and the prognosis is better when brainstem function is intact. That is not a promise of full recovery.');
      if (on('doll')) bits.push('Intact oculocephalic (doll’s eyes), oculovestibular (caloric), and corneal reflexes are the other bedside signs of intact brainstem function named with the pupils.');
      if (on('dilated')) bits.push('Persistently dilated pupils that do not react to light are a concerning prognostic sign. The chapter names that finding together with absence of the pupillary, oculocephalic, oculovestibular, and corneal reflexes.');
      if (on('day57')) bits.push('An absent pupillary light reflex, or an extensor or absent motor response to pain at 5–7 days, suggests a lower likelihood of a favorable outcome — if metabolic disturbance, high-dose sedatives, and hypothermia are not confounding the sign.');
      if (on('n20')) bits.push('Bilateral absence of the N20 component of the SSEP after several days conveys a poor prognosis.');
      if (on('burst')) bits.push('Burst-suppression myoclonic status, or a nonreactive EEG, is associated with a lower likelihood of good functional outcome. Myoclonic status within 24 h of a primary circulatory arrest generally portends a poor prognosis even if the seizures are controlled.');
      if (on('nse')) bits.push('NSE above 60 μg/L in the first 1–3 days indicates brain damage after resuscitation and is associated with worse outcome.');
      if (on('day3')) bits.push('After mild hypothermia, motor function no better than extensor posturing at 3 days has a false-positive rate for poor outcome as high as 21% (95% CI 8–43%). Do not treat that early motor sign as certain. The 21% figure is this day-3 example, not the 5–7 day pupil or motor sign.');
      if (confound && (on('day57') || on('dilated') || on('pupil-ok') || on('doll'))) bits.push('Metabolic disturbance, high-dose sedatives, and hypothermia confound interpretation of the bedside signs.');
      bits.push('Use a multimodal reading: these tests plus CT or MRI, with the clinical exam. The minimum observation period is unclarified. Some patients awaken after a week or longer. Withdrawing support early is the self-fulfilling prophecy the chapter warns against.');
      const bad = poor || on('day3');
      state.textContent = bad && confound ? 'Confounded' : bad ? 'Lower likelihood' : better ? 'Brainstem on' : 'Incomplete';
      state.className = 'mon-state ' + (bad && !confound ? 'is-alarm' : bad ? 'is-warn' : '');
      tile.className = 'mon-vital' + (bad && !confound ? ' is-alarm' : bad ? ' is-warn' : '');
      const w = wavePath(bad ? 14 : 26, bad && !confound);
      drawn.path.setAttribute('d', w.d);
      drawn.path.setAttribute('class', bad && !confound ? 'is-alarm' : '');
      alarm.textContent = bits.join(' ');
      alarm.className = 'mon-alarm ' + (bad && !confound ? 'is-alarm' : 'is-ok');
    }

    root.append(
      h('p', { class: 'w-note' }, 'Tick only signs you would actually use. The screen assembles the chapter’s prognostic language, including the hypothermia caveat.'),
      h('div', { class: 'w-grid' },
        box,
        h('div', { class: 'mon-screen' },
          h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'Prognosis'), state),
          drawn.svg,
          h('div', { class: 'mon-vitals' }, tile),
          alarm
        )
      )
    );
    paint();
  })();

  /* ----- Sodium ceiling ----- */
  (function setupNa() {
    const root = document.querySelector('#w-na .w-body');
    if (!root) return;
    const saved = Site.store.get('ch318s1-na', { a: 108, b: 114, c: 121 });
    function field(id, label, val) {
      const input = h('input', {
        id, class: 'w-input', type: 'number', min: '90', max: '170', step: '1',
        value: String(clamp(val, 90, 170, 110)), inputmode: 'numeric', 'aria-label': label
      });
      const lab = h('label', { for: id }, label, input);
      return { lab, input };
    }
    const a = field('na-start', 'Sodium at the start, mmol/L', saved.a);
    const b = field('na-24', 'Sodium at 24 h, mmol/L', saved.b);
    const c = field('na-48', 'Sodium at 48 h, mmol/L', saved.c);
    const state = h('span', { class: 'mon-state' }, 'Checking');
    const alarm = h('p', { class: 'mon-alarm' });
    const drawn = screen('Trace that alarms when the sodium rise exceeds the chapter ceiling');
    const v24 = h('b', {}, '0');
    const v48 = h('b', {}, '0');
    const tile24 = vital('24 h', v24, 'mmol/L');
    const tile48 = vital('48 h', v48, 'mmol/L');
    const slow = h('button', { type: 'button', class: 'btn' }, 'Example within the ceiling');
    const fast = h('button', { type: 'button', class: 'btn' }, 'Example over the ceiling');

    function setVals(x, y, z) {
      a.input.value = String(x);
      b.input.value = String(y);
      c.input.value = String(z);
      paint();
    }

    function paint() {
      const s0 = clamp(a.input.value, 90, 170, 108);
      const s1 = clamp(b.input.value, 90, 170, 114);
      const s2 = clamp(c.input.value, 90, 170, 121);
      a.input.value = String(s0);
      b.input.value = String(s1);
      c.input.value = String(s2);
      const d24 = s1 - s0;
      const d48 = s2 - s0;
      v24.textContent = (d24 > 0 ? '+' : '') + String(d24);
      v48.textContent = (d48 > 0 ? '+' : '') + String(d48);
      const bad24 = d24 > 8;
      const bad48 = d48 > 15;
      const bad = bad24 || bad48;
      tile24.className = 'mon-vital' + (bad24 ? ' is-alarm' : '');
      tile48.className = 'mon-vital' + (bad48 ? ' is-alarm' : '');
      const w = wavePath(bad ? 12 : 26, bad);
      drawn.path.setAttribute('d', w.d);
      drawn.path.setAttribute('class', bad ? 'is-alarm' : '');
      state.textContent = bad ? 'Too fast' : 'Within ceiling';
      state.className = 'mon-state ' + (bad ? 'is-alarm' : '');
      const parts = [];
      parts.push('Rise at 24 h is ' + d24 + ' mmol/L. The printed limit for restoration of severe hyponatremia is ≤8 mmol/L (8 meq/L) within 24 h.');
      parts.push('Rise at 48 h is ' + d48 + ' mmol/L. The printed amount is 15 mmol/L (15 meq/L) within 48 h. A rise above that is past the chapter’s limit.');
      if (bad24 || bad48) parts.push('Over the printed limit. Most cases of osmotic demyelination are associated with rapid correction of hyponatremia or with hyperosmolar states. Symptoms are usually identified a few days later. The devastating picture is quadriplegia and pseudobulbar palsy; partial forms are confusion, dysarthria, and disturbed conjugate gaze without quadriplegia.');
      else parts.push('Inside both printed ceilings. Gradual correction is the therapy the chapter asks for. A rise that is inside the ceiling does not by itself rule out demyelination if a hyperosmolar state is also present.');
      if (d24 < 0 || d48 < 0) parts.push('A fall is not the osmotic-demyelination problem this calculator is built for. The limits above are ceilings on the rise.');
      alarm.textContent = parts.join(' ');
      alarm.className = 'mon-alarm ' + (bad ? 'is-alarm' : 'is-ok');
      Site.store.set('ch318s1-na', { a: s0, b: s1, c: s2 });
    }

    [a.input, b.input, c.input].forEach((el) => el.addEventListener('input', paint));
    slow.addEventListener('click', () => setVals(108, 114, 121));
    fast.addEventListener('click', () => setVals(108, 120, 128));
    root.append(
      h('p', { class: 'w-note' }, 'Printed limits for correction of severe hyponatremia: ≤8 mmol/L (8 meq/L) within 24 h and 15 mmol/L (15 meq/L) within 48 h. A rise above either amount is past the limit.'),
      h('div', { class: 'na-grid' }, a.lab, b.lab, c.lab),
      h('div', { class: 'w-choices' }, slow, fast),
      h('div', { class: 'mon-screen' },
        h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'Na⁺'), state),
        drawn.svg,
        h('div', { class: 'mon-vitals' }, tile24, tile48),
        alarm
      )
    );
    paint();
  })();

  /* silence unused helper if a refactor drops it */
  void esc;
});
