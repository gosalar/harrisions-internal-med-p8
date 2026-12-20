/* Ch 317-s1 widgets: name the event, substrate to rhythm, downtime, next order, ICD. */
Site.ready(() => {
  const { h } = Site;

  function wave(kind) {
    const base = 46;
    if (kind === 'flat') return 'M0 46 H360';
    if (kind === 'vf') {
      let d = 'M0 46';
      for (let i = 0; i < 36; i++) {
        const x = Math.max(0, i * 10);
        const y = Math.max(8, Math.min(80, base + ((i % 5) - 2) * 14));
        d += ' L' + x + ' ' + y;
      }
      return d;
    }
    if (kind === 'vt') {
      let d = 'M0 46';
      for (let i = 0; i < 6; i++) {
        const x = Math.max(0, i * 60);
        d += ' L' + (x + 8) + ' 46 L' + (x + 16) + ' 14 L' + (x + 28) + ' 62 L' + (x + 48) + ' 46';
      }
      return d;
    }
    let d = 'M0 50';
    for (let i = 0; i < 4; i++) {
      const x = Math.max(0, i * 90);
      d += ' L' + (x + 18) + ' 50 L' + (x + 28) + ' 22 L' + (x + 40) + ' 58 L' + (x + 70) + ' 50';
    }
    return d + ' L360 50';
  }

  function screen(ch, stateText, alarmClass) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('d', wave('flat'));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 360 88');
    svg.setAttribute('class', 'mon-wave w-svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(path);
    const state = h('span', { class: 'mon-state' + (alarmClass ? ' ' + alarmClass : '') }, stateText);
    const line = h('p', { class: 'mon-alarm' });
    const vitals = h('div', { class: 'mon-vitals' });
    return {
      path,
      state,
      line,
      vitals,
      node: h('div', { class: 'mon-screen' },
        h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, ch), state),
        svg,
        vitals,
        line)
    };
  }

  function vital(label, alarm) {
    const b = h('b', {}, '–');
    const tile = h('div', { class: 'mon-vital' + (alarm ? ' is-alarm' : '') },
      h('span', { class: 'mon-ch' }, label), b, h('small', {}, ''));
    return { tile, b, set(text, unit, flag) {
      b.textContent = text;
      tile.querySelector('small').textContent = unit || '';
      tile.classList.toggle('is-alarm', flag === 'alarm');
      tile.classList.toggle('is-warn', flag === 'warn');
    } };
  }

  function choices(label, options, onPick) {
    const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': label });
    const buttons = options.map((opt, i) => {
      const b = h('button', { type: 'button', 'aria-pressed': 'false' }, opt);
      b.addEventListener('click', () => {
        buttons.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        onPick(i);
      });
      box.append(b);
      return b;
    });
    return { box, buttons };
  }

  function nameEvent() {
    const root = document.querySelector('#w-name-the-event .w-body');
    if (!root) return;
    const cases = [
      {
        stem: 'She stands up, loses consciousness, and is awake with a normal pulse within a minute. Nobody treats her.',
        options: ['Cardiovascular collapse', 'Cardiac arrest', 'Sudden cardiac death'],
        answer: 0,
        ok: 'Cardiovascular collapse that reverted on its own. Table 317-1 includes transient events that present as syncope. Arrest requires loss of circulation that does not resolve spontaneously. She is alive, so this is not sudden cardiac death.',
        no: 'Spontaneous return, before any resuscitation, is syncope — collapse, not arrest. Sudden cardiac death requires that the person die.'
      },
      {
        stem: 'Pulseless at the scene. Defibrillation restores circulation. He dies in the ICU on day 18.',
        options: ['Cardiovascular collapse only', 'Cardiac arrest, and not an SCD because he lived past 1 hour', 'Sudden cardiac death'],
        answer: 2,
        ok: 'Deaths during hospitalization or within 30 days after a resuscitated cardiac arrest are usually counted as sudden cardiac deaths. He also had an arrest. The 1-hour window is the witnessed definition of unexpected death, not a rule that cancels the label after ROSC.',
        no: 'Once a resuscitated arrest has occurred, death in hospital or within 30 days is usually counted as SCD. Living past the first hour does not remove that epidemiologic label.'
      },
      {
        stem: 'Pulseless VT is defibrillated. She leaves the hospital alive.',
        options: ['Sudden cardiac death', 'Cardiac arrest (SCA), not SCD', 'Neither — syncope, because she survived'],
        answer: 1,
        ok: 'This was cardiac arrest: abrupt cessation of cardiac function, reversed by emergency care. SCD is the death. Survival to discharge is the outcome in fewer than 10% of out-of-hospital victims, but survival means the event is not called SCD.',
        no: 'Survival excludes sudden cardiac death. Spontaneous syncope is the wrong label too: circulation did not return until defibrillation.'
      },
      {
        stem: 'Found dead at home. He was well when seen 18 hours earlier. No witness, no autopsy.',
        options: ['Not SCD, because nobody saw a rhythm', 'Sudden cardiac death, with less certainty', 'Cardiac arrest that must have been VF'],
        answer: 1,
        ok: 'Unwitnessed deaths are often included when the person was well within the preceding 24 hours. About half of SCDs are unwitnessed. That expansion lowers certainty: noncardiac causes (cerebral hemorrhage, aortic rupture, pulmonary embolism) cannot be excluded without an autopsy, and they may make up more of these deaths than expected.',
        no: 'The expanded 24-hour definition still counts many of these deaths as SCD. It does not prove the rhythm was VF, and the cardiac label is a presumption.'
      }
    ];
    let n = 0;
    let picked = null;
    const sc = screen('EVENT', 'Unlabeled', '');
    const tag = vital('CASE');
    sc.vitals.append(tag.tile);
    const fb = h('div', { class: 'w-feedback', hidden: true });
    const stem = h('p', {});
    let group = choices('Label for this outcome', cases[0].options, (i) => { picked = i; });

    function show() {
      const c = cases[n];
      picked = null;
      stem.textContent = c.stem;
      tag.set(String(n + 1) + ' / ' + cases.length, 'story', '');
      sc.state.textContent = 'Pick a label';
      sc.state.className = 'mon-state';
      sc.path.setAttribute('d', wave(n === 3 ? 'flat' : 'vt'));
      sc.path.classList.remove('is-alarm');
      sc.line.className = 'mon-alarm';
      sc.line.textContent = 'Use Table 317-1: reversibility, whether anyone had to intervene, and whether the person died.';
      group.buttons.forEach((b, i) => {
        b.textContent = c.options[i];
        b.setAttribute('aria-pressed', 'false');
      });
      fb.hidden = true;
      fb.textContent = '';
      fb.className = 'w-feedback';
    }

    const check = h('button', { type: 'button', class: 'btn primary' }, 'Check label');
    check.addEventListener('click', () => {
      const c = cases[n];
      if (picked == null) {
        fb.hidden = false;
        fb.className = 'w-feedback no';
        fb.textContent = 'Choose collapse, arrest, or sudden cardiac death first.';
        return;
      }
      const good = picked === c.answer;
      fb.hidden = false;
      fb.className = 'w-feedback ' + (good ? 'ok' : 'no');
      fb.textContent = good ? c.ok : c.no;
      sc.state.textContent = good ? 'Matches the table' : 'Relabel';
      sc.state.className = 'mon-state' + (good ? '' : ' is-alarm');
      sc.path.classList.toggle('is-alarm', !good);
      sc.line.className = 'mon-alarm ' + (good ? 'is-ok' : 'is-alarm');
      sc.line.textContent = good ? 'Label held.' : 'The near miss treats survival, the clock, or an unseen rhythm as if it changed the definition.';
    });
    const next = h('button', { type: 'button', class: 'btn' }, 'Next story');
    next.addEventListener('click', () => { n = (n + 1) % cases.length; show(); });
    show();
    root.replaceChildren(
      h('p', { class: 'w-note' }, 'Four outcomes. The label is the one Table 317-1 would put on the result, not every process that also happened.'),
      stem,
      h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Which term fits the outcome?'), group.box),
      h('div', { class: 'w-choices' }, check, next),
      h('div', { class: 'w-grid' }, fb, sc.node)
    );
  }

  function substrate() {
    const root = document.querySelector('#w-substrate .w-body');
    if (!root) return;
    const rows = [
      { label: 'Acute ischemia or infarction', ok: [0, 2, 3, 4], note: 'The most common CAD mechanism is acute MI or transient ischemia leading to polymorphic VT/VF. The same cell also lists bradyarrhythmia and pulseless electrical activity, including rupture and tamponade. VT on that cell is the healed-scar line.' },
      { label: 'Scar from a healed infarct', ok: [1, 2], note: 'Scar increases reentrant VT, which often degenerates to VF. The table pairs VT and VF with the healed-infarct line.' },
      { label: 'Wolff-Parkinson-White', ok: [5], note: 'An accessory atrioventricular connection. The presentation is pre-excited AF/VF, not a scar VT and not PEA.' },
      { label: 'Long QT, Brugada, CPVT, drug QT, or severe hypokalemia', ok: [0], note: 'Abnormal cellular electrophysiology without structural heart disease. The rhythm is polymorphic VT/VF.' },
      { label: 'Commotio cordis', ok: [0], note: 'Blunt precordial impact. Polymorphic VT/VF in an otherwise healthy person.' },
      { label: 'Pulmonary embolism', ok: [3], note: 'PEA. Exsanguination, tension pneumothorax, and sepsis are PEA on the same noncardiac list.' },
      { label: 'Aortic dissection', ok: [2, 3], note: 'PEA or VF. Dissection is one of the noncardiac rows that can present with VF.' },
      { label: 'Aortic stenosis', ok: [0, 3, 4], note: 'Outflow obstruction and hypertrophy. The table lists bradyarrhythmia, pulseless electrical activity, and polymorphic VT/VF.' }
    ];
    const rhythms = ['Polymorphic VT/VF', 'VT (monomorphic or unspecified)', 'VF', 'PEA', 'Bradyarrhythmia', 'Pre-excited AF/VF'];
    let cause = 0;
    let rhythm = null;
    const sc = screen('RHYTHM', 'Unset', '');
    const who = vital('CAUSE');
    sc.vitals.append(who.tile);
    const fb = h('div', { class: 'w-feedback', hidden: true });
    const causeUi = choices('Substrate', rows.map((r) => r.label), (i) => {
      cause = i;
      rhythm = null;
      rhythmUi.buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      paintIdle();
    });
    causeUi.buttons[0].setAttribute('aria-pressed', 'true');
    const rhythmUi = choices('Rhythm you expect', rhythms, (i) => { rhythm = i; });

    function paintIdle() {
      const row = rows[cause];
      who.set(String(cause + 1), 'of 8', '');
      sc.state.textContent = 'Choose the rhythm';
      sc.state.className = 'mon-state';
      sc.path.setAttribute('d', wave('pea'));
      sc.path.classList.remove('is-alarm');
      sc.line.className = 'mon-alarm';
      sc.line.textContent = row.label + '. Commit to a rhythm from Table 317-2 before you check.';
      fb.hidden = true;
    }

    const check = h('button', { type: 'button', class: 'btn primary' }, 'Check against the table');
    check.addEventListener('click', () => {
      const row = rows[cause];
      if (rhythm == null) {
        fb.hidden = false;
        fb.className = 'w-feedback no';
        fb.textContent = 'Pick a rhythm first.';
        return;
      }
      const good = row.ok.indexOf(rhythm) !== -1;
      fb.hidden = false;
      fb.className = 'w-feedback ' + (good ? 'ok' : 'no');
      const listed = row.ok.map((i) => rhythms[i]).join('; ');
      let miss = 'Not the rhythm on that row. Table 317-2 lists: ' + listed + '. ';
      if (row.label === 'Acute ischemia or infarction' && rhythm === 1) {
        miss = 'VT is on the coronary cell, but it is the healed-scar line, not acute ischemia. ';
      }
      if (row.label === 'Scar from a healed infarct' && rhythm === 0) {
        miss = 'Polymorphic VT/VF is the acute-ischemia line of the coronary cell, not the scar line. ';
      }
      fb.textContent = (good ? 'Listed. ' : miss) + row.note;
      sc.state.textContent = good ? 'On the row' : 'Wrong rhythm';
      sc.state.className = 'mon-state' + (good ? '' : ' is-alarm');
      sc.path.setAttribute('d', wave(rhythm === 3 || rhythm === 4 ? 'pea' : rhythm === 1 ? 'vt' : 'vf'));
      sc.path.classList.toggle('is-alarm', !good);
      sc.line.className = 'mon-alarm ' + (good ? 'is-ok' : 'is-alarm');
      sc.line.textContent = good ? 'That presentation is on the row.' : 'Alarm: that rhythm is not how this substrate is listed.';
    });
    paintIdle();
    root.replaceChildren(
      h('p', { class: 'w-note' }, 'One substrate, then the rhythm Table 317-2 allows. Several rows list more than one presentation; any listed rhythm counts.'),
      h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Substrate'), causeUi.box),
      h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Rhythm'), rhythmUi.box),
      check,
      h('div', { class: 'w-grid' }, fb, sc.node)
    );
  }

  function downtime() {
    const root = document.querySelector('#w-downtime .w-body');
    if (!root) return;
    const cpr = h('input', { id: 'w317-cpr', type: 'range', min: '0', max: '20', step: '1', value: '4' });
    const rosc = h('input', { id: 'w317-rosc', type: 'range', min: '1', max: '30', step: '1', value: '5' });
    const cprOut = h('output', { for: 'w317-cpr' }, '4');
    const roscOut = h('output', { for: 'w317-rosc' }, '5');
    let by = false;
    let rhythm = 'vt';
    const sc = screen('ROSC', 'Early window', '');
    const vCpr = vital('CPR');
    const vRosc = vital('ROSC');
    const vRhy = vital('RHY');
    sc.vitals.append(vCpr.tile, vRosc.tile, vRhy.tile);
    const rhy = choices('Rhythm at EMT arrival', ['VT', 'VF', 'PEA', 'Asystole'], (i) => {
      rhythm = ['vt', 'vf', 'pea', 'asystole'][i];
      paint();
    });
    rhy.buttons[0].setAttribute('aria-pressed', 'true');
    const byBtns = choices('Bystander CPR', ['No bystander CPR', 'Bystander CPR'], (i) => { by = i === 1; paint(); });
    byBtns.buttons[0].setAttribute('aria-pressed', 'true');

    function num(input, lo, hi, fallback) {
      const n = Number(input.value);
      return Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : fallback));
    }

    function paint() {
      const c = num(cpr, 0, 20, 4);
      const r = num(rosc, 1, 30, 5);
      cprOut.textContent = String(Math.round(c));
      roscOut.textContent = String(Math.round(r));
      const late = c > 5;
      const neuro = r >= 5 && !by;
      vCpr.set(String(Math.round(c)), 'min', late ? 'alarm' : '');
      vRosc.set(String(Math.round(r)), 'min', neuro ? 'alarm' : r >= 5 ? 'warn' : '');
      const rank = { vt: 'Best', vf: 'Worse', pea: 'Poor', asystole: 'Poor' }[rhythm];
      vRhy.set(rank, rhythm === 'asystole' ? 'asystole' : rhythm.toUpperCase(), rank === 'Poor' ? 'alarm' : rank === 'Worse' ? 'warn' : '');
      sc.path.setAttribute('d', wave(rhythm === 'asystole' ? 'flat' : rhythm === 'vt' ? 'vt' : rhythm === 'vf' ? 'vf' : 'pea'));
      sc.path.classList.toggle('is-alarm', late || neuro || rank === 'Poor');
      sc.state.textContent = late ? 'After 5 min' : 'Early window';
      sc.state.className = 'mon-state' + (late || neuro ? ' is-alarm' : rank === 'Worse' ? ' is-warn' : '');
      const bits = [];
      bits.push(late
        ? 'CPR started after 5 min. Success decreases markedly after 5 min from collapse to the start of resuscitation.'
        : 'CPR is at or before 5 min. Success is strongly related to that interval and falls off sharply after it.');
      bits.push('At EMT arrival the book ranks the rhythm best for VT, worse for VF, and poor for PEA and asystole. Age, clinical state, and comorbidities still change the outcome.');
      if (r >= 5 && !by) {
        bits.push('Time to ROSC is at least 5 min and there was no bystander CPR. The probability of successful neurologic recovery is under 30% at that point.');
      } else if (r >= 5) {
        bits.push('Recovery still falls rapidly as time to ROSC lengthens. The under-30% figure is stated for 5 min without bystander CPR. The clock is imprecise, and hypotensive VT before complete collapse means a long reported wait does not always preclude recovery.');
      } else {
        bits.push('Under 5 min to ROSC the chapter does not quote a higher neurologic percentage.');
      }
      if (r < c) bits.push('These sliders are independent: time to ROSC is not shorter than time to first compression in a real arrest. Read each threshold on its own control.');
      sc.line.className = 'mon-alarm ' + (late || neuro || rank === 'Poor' ? 'is-alarm' : 'is-ok');
      sc.line.textContent = bits.join(' ');
    }

    function row(label, input, output, unit) {
      return h('div', { class: 'w-row' },
        h('label', { for: input.id }, label),
        h('span', {}, output, ' ', unit),
        input);
    }
    cpr.addEventListener('input', paint);
    rosc.addEventListener('input', paint);
    paint();
    root.replaceChildren(
      h('div', { class: 'w-grid' },
        h('div', {},
          row('Minutes until CPR starts', cpr, cprOut, 'min'),
          row('Minutes until ROSC', rosc, roscOut, 'min'),
          h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Rhythm EMS finds'), rhy.box),
          h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Bystander CPR before EMS'), byBtns.box),
          h('p', { class: 'w-note' }, 'No survival curve is calculated. The trace only marks the 5-minute thresholds and the rhythm order in this chapter.')
        ),
        sc.node)
    );
  }

  function nextOrder() {
    const root = document.querySelector('#w-next-order .w-body');
    if (!root) return;
    const steps = [
      {
        stem: 'Untrained bystander. The adult is unresponsive and gasping. What do they start?',
        options: [
          'Hands-only compressions at 100–120/min, sternum 5 cm (2 in.), full recoil',
          'A 30-second pulse check, then two breaths before any compression',
          'Heimlich maneuver for every collapse',
          'Wait for the AED before any compression'
        ],
        answer: 0,
        why: 'Gasping is common in arrest and is misread as breathing. Untrained lay rescuers should do hands-only CPR, similar benefit to 30:2 and more likely to be done. A trained provider’s pulse check is no longer than 10 seconds. Two breaths per 30 compressions are for a trained rescuer. Heimlich is only if aspiration or obstruction is suspected. A second person can fetch the AED while compressions continue.'
      },
      {
        stem: 'The AED says shock. VF is on the screen. What is the shock, and what happens for the next 2 minutes?',
        options: [
          'Synchronized 50 J, then a long pause to feel for a pulse',
          '200-J biphasic, then immediate CPR for 2 min; a second maximal-energy shock if VT/VF persists',
          'Epinephrine 1 mg before any shock',
          'Amiodarone 300 mg, and do not shock again'
        ],
        answer: 1,
        why: 'As soon as VF or VT is diagnosed, deliver a 200-J biphasic shock. Compressions continue while the device charges and resume immediately for 2 minutes. If VT/VF is still there, a second maximal-energy shock follows. Epinephrine and amiodarone come after access, not instead of the first shock. Monomorphic VT, when monitoring shows a QRS to sync to, is the synchronized shock — not the first AED shock for VF.'
      },
      {
        stem: 'VT/VF has recurred after shocks. An IV is in. First antiarrhythmic bolus?',
        options: [
          'Lidocaine first; amiodarone only if lidocaine fails',
          'Atropine 1 mg IV',
          'Amiodarone 300 mg IV, then 150 mg if it recurs',
          'Amiodarone 150 mg as the opening dose'
        ],
        answer: 2,
        why: 'Amiodarone 300 mg IV or IO, hoping the next shock holds, then 150 mg if VT/VF recurs. Lidocaine is used if amiodarone fails. Atropine 1 mg and pacing are for bradycardia (Fig. 317-2), not for recurrent VF. The 150 mg dose is the repeat, not the first bolus.'
      },
      {
        stem: 'ROSC, not fully conscious. The arterial blood gas shows metabolic acidosis and ventilation is adequate. What may you give?',
        options: [
          '1 mEq/kg NaHCO3',
          'Routine bicarbonate before any blood gas',
          'A large volume of cold saline in the ambulance to start hypothermia',
          'Corticosteroids to improve postarrest outcome'
        ],
        answer: 0,
        why: 'If metabolic acidosis persists after successful defibrillation and with adequate ventilation, 1 mEq/kg NaHCO3 may be administered. Check acidosis and hypoxia with an arterial blood gas when circulation is not restored or the patient is not fully conscious. Cold saline before the hospital increased pulmonary edema and did not help. Corticosteroids have not been shown to improve postarrest outcome.'
      },
      {
        stem: 'The rhythm is PEA. Which package matches this chapter?',
        options: [
          'Defibrillate like VF, then amiodarone 300 mg',
          'CPR, ventilation, epinephrine, and a search for a reversible cause',
          'ICD before ROSC',
          'Synchronized cardioversion and no epinephrine'
        ],
        answer: 1,
        why: 'PEA and asystole are managed with CPR, ventilation, and epinephrine 1 mg every 3–5 min. Look for airway obstruction, hypoxia, hypovolemia, acidosis, hyperkalemia, hypothermia, toxins, tamponade, tension pneumothorax, pulmonary embolism, and MI. Naloxone if opiate overdose is suspected. Fig. 317-2 adds atropine 1 mg and external or transvenous pacing for bradycardia. Do not defibrillate PEA. An ICD is a later decision, after survival, and not for a clearly reversible cause.'
      }
    ];
    let n = 0;
    let picked = null;
    const sc = screen('ALS', 'Step 1', '');
    const stepV = vital('STEP');
    sc.vitals.append(stepV.tile);
    const stem = h('p', {});
    const fb = h('div', { class: 'w-feedback', hidden: true });
    const ui = choices('Next order', steps[0].options, (i) => { picked = i; });

    function show() {
      const s = steps[n];
      picked = null;
      stem.textContent = s.stem;
      stepV.set(String(n + 1), 'of ' + steps.length, '');
      sc.state.textContent = 'Decide';
      sc.state.className = 'mon-state is-warn';
      sc.path.setAttribute('d', wave(n === 4 ? 'pea' : 'vf'));
      sc.path.classList.add('is-alarm');
      sc.line.className = 'mon-alarm is-alarm';
      sc.line.textContent = 'Shockable rhythms get a shock before a drug. PEA does not get a shock.';
      ui.buttons.forEach((b, i) => {
        b.textContent = s.options[i];
        b.setAttribute('aria-pressed', 'false');
      });
      fb.hidden = true;
      fb.textContent = '';
    }
    const check = h('button', { type: 'button', class: 'btn primary' }, 'Check this step');
    check.addEventListener('click', () => {
      const s = steps[n];
      if (picked == null) {
        fb.hidden = false;
        fb.className = 'w-feedback no';
        fb.textContent = 'Choose an order first.';
        return;
      }
      const good = picked === s.answer;
      fb.hidden = false;
      fb.className = 'w-feedback ' + (good ? 'ok' : 'no');
      fb.textContent = s.why;
      sc.state.textContent = good ? 'Matches' : 'Not this order';
      sc.state.className = 'mon-state' + (good ? '' : ' is-alarm');
      sc.path.classList.toggle('is-alarm', !good);
      sc.line.className = 'mon-alarm ' + (good ? 'is-ok' : 'is-alarm');
      sc.line.textContent = good ? 'That order is the one in this section.' : 'The tempting choice swaps a drug, a pause, or a shock into the wrong rhythm.';
    });
    const next = h('button', { type: 'button', class: 'btn' }, 'Next step');
    next.addEventListener('click', () => { n = (n + 1) % steps.length; show(); });
    show();
    root.replaceChildren(
      h('p', { class: 'w-note' }, 'Work down Fig. 317-2. Doses are the ones printed in this section.'),
      stem,
      ui.box,
      h('div', { class: 'w-choices' }, check, next),
      h('div', { class: 'w-grid' }, fb, sc.node)
    );
  }

  function icd() {
    const root = document.querySelector('#w-icd .w-body');
    if (!root) return;
    const opts = ['ICD now', 'Wearable defibrillator, reassess later', 'Revascularization may be enough', 'No ICD'];
    const cases = [
      {
        stem: 'Out-of-hospital VF. No reversible cause. Prior infarct, LVEF 30%, expects to live. Most of these patients have CAD.',
        answer: 0,
        why: 'Shockable arrest (VF or VT), not a transient reversible cause, reasonable life expectancy: implant an ICD for secondary prevention. Most such patients have coronary disease.'
      },
      {
        stem: 'VF at hour 12 of a documented STEMI. Artery opened. Modest infarct, not a large scar.',
        answer: 3,
        why: 'VF within the first 48 h of a documented acute MI generally does not require an ICD. Sudden-death risk over the next 5 years is similar to infarct survivors who did not arrest.'
      },
      {
        stem: 'Large infarct, LVEF acutely 28% (under 35%). VF during the first day. Early ICD has not improved overall survival.',
        answer: 1,
        why: 'Acutely depressed LVEF after a large infarct raises later scar-reentry risk, but an ICD early after MI does not improve survival: many sudden deaths in the first 3 months are recurrent ischemia or rupture. A wearable defibrillator can treat VT/VF during remodeling; reassess when the infarct has healed. The share of such large infarcts has fallen with better revascularization.'
      },
      {
        stem: 'VF on hospital day 4, more than 48 h after MI. Ischemia clearly started immediately before VF. No prior infarct. Ischemia is treated.',
        answer: 2,
        why: 'If ischemia immediately preceded VF and there is no prior MI, coronary revascularization may be adequate. Others in this >48 h group may still warrant an ICD. Evaluate and treat ischemia either way.'
      },
      {
        stem: 'Sustained monomorphic VT. Troponin up. A stenosis was stented. An old infarct scar is likely.',
        answer: 0,
        why: 'Recurrence of scar-related VT is significant whether or not troponin was elevated. Even after revascularization for ischemia, an ICD is usually warranted.'
      },
      {
        stem: 'Torsades from a QT-prolonging drug. The drug is stopped and potassium repleted. No structural disease. The cause can be prevented.',
        answer: 3,
        why: 'A treatable reversible cause — hyperkalemia, or drug toxicity with QT prolongation causing torsades — that can be addressed and prevented does not usually need an ICD.'
      },
      {
        stem: 'Aborted VF. Brugada pattern. No reversible trigger found.',
        answer: 0,
        why: 'VT or VF without a clearly reversible cause usually gets an ICD, particularly with a sudden-death syndrome such as Brugada or long QT, or with hypertrophic, dilated, or arrhythmogenic cardiomyopathy, or cardiac sarcoidosis.'
      },
      {
        stem: 'End-stage dilated cardiomyopathy. Recurrent VF. Not a candidate for transplant or a ventricular assist device.',
        answer: 3,
        why: 'The arrhythmia can be the terminal rhythm of end-stage heart disease. An ICD will not change that course and should not be implanted unless cardiac replacement — transplant or a ventricular assist device — is a real prospect.'
      }
    ];
    let n = 0;
    let picked = null;
    const sc = screen('ICD', 'Undecided', '');
    const v = vital('CASE');
    sc.vitals.append(v.tile);
    const stem = h('p', {});
    const fb = h('div', { class: 'w-feedback', hidden: true });
    const ui = choices('Defibrillator decision', opts, (i) => { picked = i; });

    function show() {
      picked = null;
      stem.textContent = cases[n].stem;
      v.set(String(n + 1), 'of ' + cases.length, '');
      sc.state.textContent = 'Decide';
      sc.state.className = 'mon-state is-warn';
      sc.path.setAttribute('d', wave('vt'));
      sc.path.classList.remove('is-alarm');
      sc.line.className = 'mon-alarm';
      sc.line.textContent = 'Secondary prevention is for shockable arrest without a reversible cause. Early VF in acute MI, a cause you can remove, and end-stage disease without replacement therapy are the exceptions.';
      ui.buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      fb.hidden = true;
      fb.textContent = '';
    }
    const check = h('button', { type: 'button', class: 'btn primary' }, 'Check decision');
    check.addEventListener('click', () => {
      const c = cases[n];
      if (picked == null) {
        fb.hidden = false;
        fb.className = 'w-feedback no';
        fb.textContent = 'Choose one of the four paths first.';
        return;
      }
      const good = picked === c.answer;
      fb.hidden = false;
      fb.className = 'w-feedback ' + (good ? 'ok' : 'no');
      fb.textContent = (good ? 'Yes. ' : 'Not that path. ') + c.why;
      sc.state.textContent = good ? opts[c.answer] : 'Reconsider';
      sc.state.className = 'mon-state' + (good ? '' : ' is-alarm');
      sc.path.classList.toggle('is-alarm', !good);
      sc.line.className = 'mon-alarm ' + (good ? 'is-ok' : 'is-alarm');
      sc.line.textContent = good ? 'Decision matches this section.' : 'The miss is usually implanting for early VF in acute MI, or withholding for scar-related monomorphic VT.';
    });
    const next = h('button', { type: 'button', class: 'btn' }, 'Next survivor');
    next.addEventListener('click', () => { n = (n + 1) % cases.length; show(); });
    show();
    root.replaceChildren(
      h('p', { class: 'w-note' }, 'Secondary prevention after survival with neurologic recovery. Life expectancy and a reversible cause are part of the decision.'),
      stem,
      ui.box,
      h('div', { class: 'w-choices' }, check, next),
      h('div', { class: 'w-grid' }, fb, sc.node)
    );
  }

  nameEvent();
  substrate();
  downtime();
  nextOrder();
  icd();
});
