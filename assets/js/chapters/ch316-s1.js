/* Chapter 316: catheter patterns, vasoactive choice, edema orders. */
Site.ready(() => {
  const { h } = Site;

  function wave(path, amp, alarm) {
    const a = Math.max(8, Math.min(34, amp));
    const base = 64;
    const peak = Math.max(8, base - a);
    const cycles = 4;
    const span = 360 / cycles;
    let d = 'M0 ' + base;
    for (let c = 0; c < cycles; c++) {
      const x = c * span;
      const up = Math.max(0, x + span * 0.22);
      const notch = Math.max(0, x + span * 0.38);
      const down = Math.max(0, x + span * 0.7);
      d += ' L' + up.toFixed(1) + ' ' + peak.toFixed(1);
      d += ' L' + notch.toFixed(1) + ' ' + (base - a * 0.35).toFixed(1);
      d += ' L' + down.toFixed(1) + ' ' + base.toFixed(1);
    }
    path.setAttribute('d', d + ' L360 ' + base);
    path.setAttribute('class', alarm ? 'is-alarm' : '');
  }

  function screenSvg(label) {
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

  function vital(ch, valueEl, unit, cls) {
    return h('div', { class: 'mon-vital' + (cls ? ' ' + cls : '') },
      h('span', { class: 'mon-ch' }, ch), valueEl, h('small', {}, unit));
  }

  /* ----- Table 316-3 pattern ----- */
  (function setupPattern() {
    const root = document.querySelector('#w-pattern .w-body');
    if (!root) return;

    const rows = [
      {
        id: 'lv', label: 'CS · LV failure',
        ra: '↔↑', pcw: '↑', ci: '↓', svr: '↔↑', alarm: true, state: 'Low output',
        note: 'LV failure: wedge pressure is up and cardiac index is down. Right-sided pressures are unchanged or up. SVR is unchanged or up. This is the common infarct-shock row, about 80% of cases.'
      },
      {
        id: 'rv', label: 'CS · RV failure',
        ra: '↑', pcw: '↓↔↑', ci: '↓', svr: '↑', alarm: true, state: 'RV preload',
        note: 'Predominant RV failure: right atrial pressure is up and cardiac index is down. Wedge and pulmonary artery pressures may rise only after volume loading, when the septum shifts into the LV. That is why the table prints a bidirectional mark, not a simple rise.'
      },
      {
        id: 'tamp', label: 'Tamponade',
        ra: '↑', pcw: '↔↑', ci: '↓', svr: '↑', alarm: true, state: 'Equalization',
        note: 'Tamponade: right atrial and right-ventricular diastolic pressures are up, cardiac index is down, SVR is up. Equalization of diastolic pressures suggests tamponade. Echocardiography is more definitive than the catheter.'
      },
      {
        id: 'mr', label: 'Acute MR',
        ra: '↔↑', pcw: '↑', ci: '↔↓', svr: '↔↑', alarm: true, state: 'Wedge up',
        note: 'Acute mitral regurgitation: pulmonary artery systolic pressure and wedge pressure are up. Cardiac index is unchanged or down. The right ventricle generates a higher systolic pressure than in plain LV failure.'
      },
      {
        id: 'vsr', label: 'Septal rupture',
        ra: '↑', pcw: '↔↑', ci: '↑PBF ↓SBF', svr: '↔↑', alarm: true, state: 'Shunt',
        note: 'Ventricular septal rupture is the only shock row whose flow is split: pulmonary blood flow up, systemic blood flow down. Right atrial pressure and right-ventricular diastolic pressure are up. Echo shows the left-to-right shunt.'
      },
      {
        id: 'hypo', label: 'Hypovolemic',
        ra: '↓', pcw: '↓', ci: '↓', svr: '↑', alarm: true, state: 'Empty',
        note: 'Hypovolemic shock: filling pressures and cardiac index are down, SVR is up. Do not confuse this with LV failure, where the wedge pressure is high. The tank is empty, not overfilled.'
      },
      {
        id: 'septic', label: 'Septic',
        ra: '↓', pcw: '↓', ci: '↑', svr: '↓', alarm: false, state: 'High output',
        note: 'Septic shock in this table: filling pressures down, cardiac index up, SVR down. Myocardial depression can still occur in sepsis, but the printed pattern is vasodilated and high output, the opposite of LV failure.'
      },
      {
        id: 'edema', label: 'Pulmonary edema',
        ra: '↔↑', pcw: '↑', ci: '↔↓', svr: '↑', alarm: false, state: 'Wet lungs',
        note: 'Pulmonary edema without the shock row: wedge, pulmonary artery systolic, and pulmonary artery diastolic pressures are up. Cardiac index is unchanged or down. SVR is up. Stable non-reperfused MI without edema (Forrester subset 1) is different: wedge about 13 mmHg (5–18) and index about 2.7 (2.2–4.3).'
      }
    ];

    let current = 'lv';
    const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Hemodynamic pattern' });
    const buttons = rows.map((row) => {
      const b = h('button', { type: 'button', 'aria-pressed': row.id === current ? 'true' : 'false' }, row.label);
      b.addEventListener('click', () => {
        current = row.id;
        buttons.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        paint();
      });
      box.append(b);
      return b;
    });

    const drawn = screenSvg('Arterial sketch that flattens when the chosen pattern is low output');
    const vRa = h('b', {}, '↔↑');
    const vPw = h('b', {}, '↑');
    const vCi = h('b', {}, '↓');
    const vSvr = h('b', {}, '↔↑');
    const tileRa = vital('RA', vRa, 'table', '');
    const tilePw = vital('PCW', vPw, 'table', '');
    const tileCi = vital('CI', vCi, 'table', 'is-alarm');
    const tileSvr = vital('SVR', vSvr, 'table', '');
    const status = h('span', { class: 'mon-state is-alarm' }, 'Low output');
    const alarm = h('p', { class: 'mon-alarm is-alarm' });

    function paint() {
      const row = rows.find((r) => r.id === current) || rows[0];
      vRa.textContent = row.ra;
      vPw.textContent = row.pcw;
      vCi.textContent = row.ci;
      vSvr.textContent = row.svr;
      status.textContent = row.state;
      status.className = 'mon-state' + (row.alarm ? ' is-alarm' : '');
      tileCi.className = 'mon-vital' + (row.id === 'septic' ? '' : ' is-alarm');
      tilePw.className = 'mon-vital' + (row.pcw.indexOf('↑') >= 0 && row.pcw.indexOf('↓') !== 0 ? ' is-warn' : '');
      wave(drawn.path, row.id === 'septic' ? 30 : 14, row.alarm);
      alarm.className = 'mon-alarm ' + (row.alarm ? 'is-alarm' : 'is-ok');
      alarm.textContent = row.note;
    }

    const controls = h('div', {},
      h('p', { class: 'w-note' }, 'Arrows are the symbols in Table 316-3, not a new measurement. ↔ unchanged, ↑ up, ↓ down.'),
      h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Pattern'), box)
    );
    const screen = h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'PAC · study'), status),
      drawn.svg,
      h('div', { class: 'mon-vitals' }, tileRa, tilePw, tileCi, tileSvr),
      alarm
    );
    root.replaceChildren(h('div', { class: 'w-grid' }, controls, screen));
    paint();
  })();

  /* ----- vasoactive choice from this chapter ----- */
  (function setupVaso() {
    const root = document.querySelector('#w-vaso .w-body');
    if (!root) return;
    const rows = [
      {
        id: 'ne', label: 'Need a first pressor',
        drug: 'NE', dose: '2–4', unit: 'μg/min', alarm: false, state: 'First pressor',
        note: 'Norepinephrine is the first-line vasopressor. Start at 2–4 μg/min and titrate to blood pressure. Versus dopamine, in a trial of several kinds of circulatory shock, it caused fewer adverse events, including arrhythmias, and survival was better in a prespecified cardiogenic-shock subgroup. Versus epinephrine it was associated with lower lactate and less refractory shock. No vasopressor has been shown to change outcome in large trials, so use the lowest dose for the shortest time. Usual perfusion target: mean pressure 60–65 mmHg, or systolic pressure about 90 mmHg.'
      },
      {
        id: 'da', label: 'Dopamine for the kidney',
        drug: 'DA', dose: 'Avoid', unit: 'first-line', alarm: true, state: 'Not first-line',
        note: 'Do not start dopamine as first-line therapy for myocardial infarction with cardiogenic shock. Low doses stimulate renal dopaminergic receptors. Higher doses stimulate β-adrenergic receptors, then α-adrenergic receptors, and patients differ. The reasons to avoid it are hemodynamic and proarrhythmic. Norepinephrine is the pressor this chapter starts.'
      },
      {
        id: 'dob', label: 'Output is low, pressure holds',
        drug: 'DOB', dose: '2.5', unit: 'μg/kg/min', alarm: false, state: 'Inotrope',
        note: 'Dobutamine is a positive inotrope with little chronotropy at 2.5 μg/kg per min and moderate chronotropy at higher doses. Its vasodilation often rules it out when you need vasoconstriction. Use it for the output problem, not as the drug that holds the blood pressure up.'
      },
      {
        id: 'mil', label: 'Milrinone instead of dobutamine',
        drug: 'MIL', dose: 'No gain', unit: 'vs DOB', alarm: true, state: 'No benefit',
        note: 'Milrinone, a phosphodiesterase-3 inhibitor and inodilator, was recently shown to have no benefit compared with dobutamine. In pulmonary edema with severe LV dysfunction the chapter’s dose is 50 μg/kg, then 0.25–0.75 μg/kg per min, and little clinical data are published.'
      },
      {
        id: 'lev', label: 'Levosimendan',
        drug: 'LEVO', dose: 'Unproven', unit: 'here', alarm: false, state: 'No trial here',
        note: 'Levosimendan may be appealing despite a lack of randomized data in this setting. It was not beneficial for organ dysfunction in sepsis, and it was not beneficial in high-risk patients undergoing cardiovascular surgery. It is not the drug this chapter tells you to start.'
      }
    ];
    let current = 'ne';
    const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Vasoactive problem' });
    const buttons = rows.map((row) => {
      const b = h('button', { type: 'button', 'aria-pressed': row.id === current ? 'true' : 'false' }, row.label);
      b.addEventListener('click', () => {
        current = row.id;
        buttons.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        paint();
      });
      box.append(b);
      return b;
    });
    const drawn = screenSvg('Pressure trace that alarms when the chosen drug is not the one this chapter starts');
    const doseEl = h('b', {}, '2–4');
    const tile = vital('DOSE', doseEl, 'μg/min', '');
    const status = h('span', { class: 'mon-state' }, 'First pressor');
    const alarm = h('p', { class: 'mon-alarm is-ok' });
    function paint() {
      const row = rows.find((r) => r.id === current) || rows[0];
      doseEl.textContent = row.dose;
      tile.querySelector('small').textContent = row.unit;
      tile.className = 'mon-vital' + (row.alarm ? ' is-alarm' : '');
      status.textContent = row.state;
      status.className = 'mon-state' + (row.alarm ? ' is-alarm' : '');
      wave(drawn.path, row.alarm ? 12 : 26, row.alarm);
      alarm.className = 'mon-alarm ' + (row.alarm ? 'is-alarm' : 'is-ok');
      alarm.textContent = row.note;
    }
    const controls = h('div', {},
      h('p', { class: 'w-note' }, 'The doses are the ones printed for norepinephrine, dobutamine, and milrinone. Dopamine and levosimendan are limits, not start rates.'),
      h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Problem'), box)
    );
    const screen = h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'VASO'), status),
      drawn.svg,
      h('div', { class: 'mon-vitals' }, tile),
      alarm
    );
    root.replaceChildren(h('div', { class: 'w-grid' }, controls, screen));
    paint();
  })();

  /* ----- pulmonary edema orders from this chapter ----- */
  (function setupEdema() {
    const root = document.querySelector('#w-edema .w-body');
    if (!root) return;
    const cases = [
      {
        stem: 'Acute cardiogenic edema. Blood pressure is 170/100. Nothing has been given yet.',
        options: [
          'IV nitroprusside for every wet film, before a nitrate',
          'Nesiritide, because the history may be an infarct',
          'Sublingual nitroglycerin 0.4 mg, up to three doses, every 5 min',
          'Furosemide 1 mg/kg in every patient, before a nitrate'
        ],
        answer: 2,
        why: 'Sublingual nitroglycerin, 0.4 mg × 3 every 5 min, is first-line for acute cardiogenic pulmonary edema. IV nitroglycerin at 5–10 μg/min comes only if edema persists and the patient is not hypotensive. Nitroprusside is for edema plus hypertension when coronary perfusion is not reduced. Nesiritide is reserved for refractory edema and is not used in ischemia or MI. Furosemide starts at or under 0.5 mg/kg unless a reason for 1 mg/kg is present.'
      },
      {
        stem: 'Three sublingual tablets are in, blood pressure is 160/90, edema persists, and this is an acute coronary syndrome.',
        options: [
          'IV nitroprusside, 0.1 μg/kg per min, because the pressure is high',
          'IV nitroglycerin, starting at 5–10 μg/min',
          'Nesiritide, because nitrates have already failed',
          'Stop oxygen until the saturation falls under 92%'
        ],
        answer: 1,
        why: 'When edema persists without hypotension, follow sublingual nitroglycerin with IV nitroglycerin at 5–10 μg/min. Nitroprusside is not recommended when coronary perfusion is reduced, which an acute coronary syndrome is. Nesiritide is not used in ischemia or MI. Stopping oxygen is not a step in this chapter. The saturation goal is 92% or more, and a saturation above 98% may be detrimental.'
      },
      {
        stem: 'Pulmonary edema, already on a loop diuretic at home, and the creatinine has been rising.',
        options: [
          'Skip the loop diuretic. Low albumin would make it useless.',
          'Stay at or under 0.5 mg/kg and do not increase it.',
          'Furosemide 1 mg/kg. Chronic diuretic use or renal insufficiency is a reason for the higher dose.',
          'Digitalis as the diuretic, because it is still the mainstay.'
        ],
        answer: 2,
        why: 'The initial furosemide dose should be at or under 0.5 mg/kg. Use 1 mg/kg in renal insufficiency, chronic diuretic use, hypervolemia, or after a lower dose fails. Loops still work with hypoalbuminemia, hyponatremia, or hypochloremia. Furosemide venodilates before it diureses. Digitalis is rarely used now, and not as a diuretic.'
      },
      {
        stem: 'You have just drained a longstanding pleural effusion. The patient is hypotensive and oliguric, with new pulmonary edema.',
        options: [
          'Furosemide 1 mg/kg and IV nitroglycerin',
          'Diuretics and preload reduction are contraindicated. Support gas exchange and replace volume.',
          'Nitroprusside, because the film is wet',
          'High-altitude treatment: descent and inhaled nitric oxide'
        ],
        answer: 1,
        why: 'Reexpansion edema follows removal of longstanding pleural air or fluid. Fluid shifts into the lung. Diuretics and preload reduction are contraindicated, and intravascular volume often needs to be replaced while oxygenation is supported. That is the opposite of ordinary cardiogenic edema. High-altitude edema is a different illness.'
      },
      {
        stem: 'The patient is normotensive and already receiving nitroglycerin. A colleague wants nitroprusside and a full-dose ACE inhibitor at the same time.',
        options: [
          'Add both. Combinations are preferred when the pressure is normal.',
          'Add morphine, because registries showed it lowers mortality.',
          'Use low doses of one agent at a time. Stacked vasodilators can cause iatrogenic shock.',
          'Replace all three with an intra-aortic balloon pump, the usual treatment of edema with shock.'
        ],
        answer: 2,
        why: 'Vasodilators, particularly in combination, can drop blood pressure, coronary perfusion, and produce shock. A hypertensive response to edema generally tolerates these drugs. In a normotensive patient, use low doses of single agents, one after another, and watch closely. Registries associated morphine with higher, not lower, mortality. An intra-aortic balloon pump is not typically used for pulmonary edema with cardiogenic shock. It may help rare acute mitral regurgitation.'
      },
      {
        stem: 'Cardiogenic edema, saturation 99% on a non-rebreather, and the patient is tiring.',
        options: [
          'The goal is saturation above 98%, so 99% means the work of breathing can be ignored.',
          'Aim for 92% or more. Above 98% may be harmful. If oxygen is not enough, start positive-pressure ventilation.',
          'High-flow nasal cannula is worse than BiPAP when Paco₂ is normal and the patient is not in cardiogenic shock.',
          'Intubate only after a Cochrane review has been shown to find no benefit from noninvasive ventilation.'
        ],
        answer: 1,
        why: 'The saturation goal is 92% or more, and a saturation above 98% may be detrimental, so 99% is not a trophy. When supplemental oxygen does not secure oxygenation or ventilation, start positive pressure by mask or by intubation. Positive end-expiratory pressure lowers preload and afterload, shifts alveolar water into the extraalveolar space, and holds lung volume open. In non-cardiogenic-shock hypoxemic failure with a normal Paco₂, high-flow nasal cannula had better outcomes than BiPAP. The book says Cochrane analyses had not yet proved a noninvasive-ventilation benefit. The correction on this page says the 2019 review found less hospital death and less intubation.'
      }
    ];
    let index = 0;
    let picked = -1;
    const stem = h('p', { class: 'w-note' });
    const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Next order' });
    const next = h('button', { type: 'button' }, 'Next case');
    const drawn = screenSvg('Trace that alarms when the chosen edema order is not the one in this chapter');
    const mark = h('b', {}, '–');
    const tile = vital('ORDER', mark, 'case', '');
    const status = h('span', { class: 'mon-state' }, 'Choose');
    const alarm = h('p', { class: 'mon-alarm' }, 'Pick the order this chapter would write.');
    const buttons = [];

    function paintCase() {
      const item = cases[index];
      picked = -1;
      stem.textContent = 'Case ' + (index + 1) + ' of ' + cases.length + '. ' + item.stem;
      box.replaceChildren();
      buttons.length = 0;
      item.options.forEach((text, i) => {
        const b = h('button', { type: 'button', 'aria-pressed': 'false' }, text);
        b.addEventListener('click', () => {
          picked = i;
          buttons.forEach((x, j) => x.setAttribute('aria-pressed', j === i ? 'true' : 'false'));
          paint();
        });
        box.append(b);
        buttons.push(b);
      });
      paint();
    }

    function paint() {
      const item = cases[index];
      const answered = picked >= 0;
      const right = answered && picked === item.answer;
      mark.textContent = answered ? (right ? 'Yes' : 'No') : '–';
      tile.className = 'mon-vital' + (answered && !right ? ' is-alarm' : '');
      status.textContent = !answered ? 'Choose' : (right ? 'Matches' : 'Not this order');
      status.className = 'mon-state' + (answered && !right ? ' is-alarm' : '');
      wave(drawn.path, answered && !right ? 12 : 26, answered && !right);
      alarm.className = 'mon-alarm ' + (!answered || right ? 'is-ok' : 'is-alarm');
      alarm.textContent = answered ? item.why : 'Pick the order this chapter would write. The explanation uses only the doses and stop-rules on this page.';
    }

    next.addEventListener('click', () => {
      index = (index + 1) % cases.length;
      paintCase();
    });

    const controls = h('div', {},
      stem,
      h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Order'), box),
      next
    );
    const screen = h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'EDEMA'), status),
      drawn.svg,
      h('div', { class: 'mon-vitals' }, tile),
      alarm
    );
    root.replaceChildren(h('div', { class: 'w-grid' }, controls, screen));
    paintCase();
  })();
});
