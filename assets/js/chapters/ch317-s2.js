/* Prevention of SCD: ICD gate from the chapter’s thresholds, and the Figure 317-3 paradox. */
Site.ready(() => {
  const { h } = Site;

  function clamp(el, lo, hi, fb) {
    const n = Number(el && el.value);
    const x = Number.isFinite(n) ? n : fb;
    return Math.max(lo, Math.min(hi, x));
  }

  function wave(tone) {
    const amp = tone === 'ok' ? 28 : tone === 'no' ? 10 : 16;
    const cycles = 4;
    const span = 360 / cycles;
    const base = 64;
    let d = 'M0 ' + base;
    for (let c = 0; c < cycles; c++) {
      const x = c * span;
      const peak = Math.max(8, base - amp);
      const notch = Math.max(8, base - amp * 0.35);
      d += ' L' + (x + span * 0.18).toFixed(1) + ' ' + base.toFixed(1);
      d += ' L' + (x + span * 0.32).toFixed(1) + ' ' + peak.toFixed(1);
      d += ' L' + (x + span * 0.46).toFixed(1) + ' ' + notch.toFixed(1);
      d += ' L' + (x + span * 0.72).toFixed(1) + ' ' + base.toFixed(1);
    }
    return d + ' L360 ' + base;
  }

  function screen(label) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 360 88');
    svg.setAttribute('class', 'mon-wave w-svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(path);
    const state = h('span', { class: 'mon-state' }, 'Set a case');
    const v1 = h('b', {}, '–');
    const v2 = h('b', {}, '–');
    const v3 = h('b', {}, '–');
    const t1 = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'LVEF'), v1, h('small', {}, '%'));
    const t2 = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'NYHA'), v2, h('small', {}, 'class'));
    const t3 = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'MI'), v3, h('small', {}, 'days'));
    const alarm = h('p', { class: 'mon-alarm' }, 'Choose a case. The sentence is from this chapter.');
    const face = h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, label), state),
      svg,
      h('div', { class: 'mon-vitals' }, t1, t2, t3),
      alarm);
    return { face, path, state, v1, v2, v3, t1, t2, t3, alarm };
  }

  (function icdGate() {
    const root = document.querySelector('#w-icd-gate .w-body');
    if (!root) return;

    const s = { disease: 'cad', nyha: 3, revascMode: 'none' };
    const mi = h('input', { id: 'icd-mi', type: 'range', min: '1', max: '400', step: '1', value: '12' });
    const rv = h('input', { id: 'icd-rv', type: 'range', min: '0', max: '400', step: '1', value: '20' });
    const ef = h('input', { id: 'icd-ef', type: 'range', min: '10', max: '70', step: '1', value: '28' });
    const miOut = h('output', { for: 'icd-mi' }, '12');
    const rvOut = h('output', { for: 'icd-rv' }, '20');
    const efOut = h('output', { for: 'icd-ef' }, '28');

    function row(id, label, input, output, unit) {
      return h('div', { class: 'w-row' },
        h('label', { for: id }, label),
        h('span', {}, output, ' ', unit),
        input);
    }

    const boxes = {};
    function check(id, key, label, on) {
      const input = h('input', { type: 'checkbox', id: id });
      input.checked = !!on;
      boxes[key] = input;
      input.addEventListener('change', paint);
      return h('label', { class: 'w-check' }, input, h('span', {}, label));
    }

    function choices(legend, key, options) {
      const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': legend });
      const buttons = options.map((opt) => {
        const b = h('button', { type: 'button', 'aria-pressed': s[key] === opt.id ? 'true' : 'false' }, opt.label);
        b.addEventListener('click', () => {
          s[key] = opt.id;
          buttons.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
          paint();
        });
        box.append(b);
        return b;
      });
      return h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, legend), box);
    }

    const diseaseChoice = choices('Disease the paragraph is about', 'disease', [
      { id: 'cad', label: 'Coronary disease after MI' },
      { id: 'dcm', label: 'Nonischemic DCM' },
      { id: 'other', label: 'HCM, ARVC, sarcoid, Brugada, LQTS' }
    ]);
    const nyhaChoice = choices('NYHA class', 'nyha', [
      { id: 1, label: 'I' },
      { id: 2, label: 'II' },
      { id: 3, label: 'III' },
      { id: 4, label: 'IV' }
    ]);
    const revascChoice = choices('Myocardial revascularization', 'revascMode', [
      { id: 'none', label: 'None recent' },
      { id: 'days', label: 'Days since revascularization' }
    ]);

    const rvRow = row('icd-rv', 'Days since revascularization', rv, rvOut, 'days');
    const cadBox = h('div', {},
      row('icd-mi', 'Days since MI', mi, miOut, 'days'),
      revascChoice,
      rvRow);

    const mon = screen('ICD');
    const fb = h('div', { class: 'w-feedback', 'aria-live': 'polite' });

    const presets = [
      { label: 'Day 12 after MI', disease: 'cad', mi: 12, revascMode: 'none', nyha: 3, lvef: 25, ep: false, gdmt: true, year: true },
      { label: 'Class II, EF 28%', disease: 'cad', mi: 120, revascMode: 'none', nyha: 2, lvef: 28, ep: false, gdmt: true, year: true },
      { label: 'Class I, EF 28%', disease: 'cad', mi: 160, revascMode: 'none', nyha: 1, lvef: 28, ep: false, gdmt: true, year: true },
      { label: 'EF exactly 35%', disease: 'cad', mi: 100, revascMode: 'none', nyha: 2, lvef: 35, ep: false, gdmt: true, year: true },
      { label: 'Revasc day 20 + EP', disease: 'cad', mi: 50, revascMode: 'days', revasc: 20, nyha: 2, lvef: 38, ep: true, gdmt: true, year: true },
      { label: 'Nonischemic DCM', disease: 'dcm', mi: 90, revascMode: 'none', nyha: 3, lvef: 30, ep: false, gdmt: true, year: true },
      { label: 'Survival under a year', disease: 'dcm', mi: 90, revascMode: 'none', nyha: 3, lvef: 30, ep: false, gdmt: true, year: false }
    ];
    const presetRow = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Load a case from this chapter' });
    presets.forEach((p) => {
      const b = h('button', { type: 'button' }, p.label);
      b.addEventListener('click', () => load(p));
      presetRow.append(b);
    });

    function setPressed(container, key) {
      const buttons = container.querySelectorAll('button');
      const options = container === diseaseChoice
        ? ['cad', 'dcm', 'other']
        : container === nyhaChoice
          ? [1, 2, 3, 4]
          : ['none', 'days'];
      buttons.forEach((btn, i) => btn.setAttribute('aria-pressed', options[i] === s[key] ? 'true' : 'false'));
    }

    function load(p) {
      s.disease = p.disease;
      s.nyha = p.nyha;
      s.revascMode = p.revascMode;
      mi.value = String(p.mi);
      rv.value = String(p.revasc == null ? 20 : p.revasc);
      ef.value = String(p.lvef);
      boxes.ep.checked = !!p.ep;
      boxes.gdmt.checked = !!p.gdmt;
      boxes.year.checked = !!p.year;
      ['incessant', 'psych', 'ref4', 'syncope', 'ablate', 'reversible'].forEach((k) => { boxes[k].checked = false; });
      setPressed(diseaseChoice, 'disease');
      setPressed(nyhaChoice, 'nyha');
      setPressed(revascChoice, 'revascMode');
      paint();
    }

    function read() {
      return {
        disease: s.disease,
        nyha: s.nyha,
        revascMode: s.revascMode,
        mi: clamp(mi, 1, 400, 80),
        revasc: clamp(rv, 0, 400, 30),
        lvef: clamp(ef, 10, 70, 28),
        ep: boxes.ep.checked,
        gdmt: boxes.gdmt.checked,
        year: boxes.year.checked,
        incessant: boxes.incessant.checked,
        psych: boxes.psych.checked,
        ref4: boxes.ref4.checked,
        syncope: boxes.syncope.checked,
        ablate: boxes.ablate.checked,
        reversible: boxes.reversible.checked
      };
    }

    function decide(c) {
      const stops = [];
      if (!c.year) stops.push('Patients who do not have a reasonable expectation of survival with an acceptable functional status for at least 1 year should not undergo ICD placement, even if they meet ICD implantation criteria.');
      if (c.incessant) stops.push('Patients with incessant VT or VF.');
      if (c.psych) stops.push('Patients with significant psychiatric illnesses that may be aggravated by device implantation or that may preclude systematic follow-up.');
      if (c.ref4) stops.push('Patients with drug-refractory New York Heart Association class IV congestive heart failure who are not candidates for cardiac transplantation or cardiac resynchronization therapy.');
      if (c.syncope) stops.push('Syncope of undetermined cause in a patient without inducible ventricular tachyarrhythmias and without structural heart disease.');
      if (c.ablate) stops.push('VF or VT is amenable to surgical or catheter ablation in patients without other disease predisposing to sudden cardiac arrest (e.g., atrial arrhythmias associated with Wolff-Parkinson-White syndrome, RV or LV outflow tract VT, idiopathic VT, or fascicular VT in the absence of structural heart disease).');
      if (c.reversible) stops.push('Patients with ventricular tachyarrhythmias due to a completely reversible disorder in the absence of structural heart disease (e.g., electrolyte imbalance, drugs, or trauma).');
      if (stops.length) {
        let text = stops[0];
        if (stops.length > 1) text += ' Another not-indicated row in Table 317-4 is also checked. Any one of those rows withholds the device.';
        return { tone: 'no', state: 'Do not implant', short: 'A Table 317-4 stop is on.', text: text };
      }
      if (c.disease === 'other') {
        return {
          tone: 'warn',
          state: 'Open the table',
          short: 'An ejection fraction does not answer this disease.',
          text: 'Primary prevention ICDs are currently indicated in select high-risk patients with HCM, arrhythmogenic right ventricular dysplasia, cardiac sarcoidosis, Brugada syndrome, and congenital LQTS. Match the row in Table 317-3. This module will not turn LVEF into a yes for those diseases.'
        };
      }
      if (c.disease === 'dcm') return decideDcm(c);
      return decideCad(c);
    }

    function decideCad(c) {
      const earlyMi = c.mi <= 40;
      const earlyRv = c.revascMode === 'days' && c.revasc <= 90;
      const ii = c.nyha === 2 || c.nyha === 3;
      const prose35 = ii && c.lvef < 35;
      const table35 = ii && c.lvef <= 35;
      const prose30 = c.nyha === 1 && c.lvef < 30;
      const table30 = c.nyha === 1 && c.lvef <= 30;
      const proseEp = c.ep && c.lvef < 40;
      const tableEp = c.ep && c.lvef <= 40;
      const wearable = c.lvef <= 35
        ? ' High-risk patients with low LVEFs may be considered for a wearable defibrillator with later reassessment of ventricular function and ICD placement.'
        : '';
      if (earlyRv) {
        return {
          tone: 'warn',
          state: 'Reassess later',
          short: 'Inside 90 days of revascularization.',
          text: 'In general, these criteria are not applied to patients who are within 90 days of myocardial revascularization, since some will experience improvement in ventricular function and older trial data suggested there was no benefit with ICDs in these patients. The LVEF and EP-study criteria are the ones that sentence withholds.' + wearable
        };
      }
      if (earlyMi && proseEp) {
        const therapy = c.gdmt ? '' : ' Optimal medical therapy is not marked, and an ICD is recommended when that risk continues on optimal medical therapy.';
        return {
          tone: c.gdmt ? 'ok' : 'warn',
          state: c.gdmt ? 'EP pathway' : 'Therapy first',
          short: 'Recent or old MI with the EP pathway.',
          text: 'ICDs have not been found to be beneficial when implanted within 40 days of an MI. Those with recent or old MI, nonsustained VT, LVEF <40%, and inducible sustained VT at EP study also warrant an ICD. Day ' + c.mi + ' is recent, and that pathway is checked. Class II–III with LVEF <35%, and class I with LVEF <30%, are written for a history of MI >40 days ago.' + therapy
        };
      }
      if (earlyMi) {
        return {
          tone: 'warn',
          state: 'Too early',
          short: 'Inside 40 days of MI.',
          text: 'ICDs have not been found to be beneficial when implanted within 40 days of an MI. The EP pathway is not met: it needs nonsustained VT, LVEF <40%, and inducible sustained VT. Class II–III with LVEF <35%, and class I with LVEF <30%, are written for a history of MI >40 days ago.' + wearable
        };
      }
      if (c.nyha === 4) {
        return {
          tone: 'warn',
          state: 'Not class II–III',
          short: 'Class IV is a different row.',
          text: 'The post-MI sentence is class II–III HF with LVEF <35%, or class I with LVEF <30%. Class IV is neither. Drug-refractory class IV heart failure that is not a candidate for transplantation or resynchronization is not indicated (Table 317-4). Awaiting transplant, or a destination LVAD, is a separate Class IIa row in Table 317-3.'
        };
      }
      const hits = [];
      if (prose35) hits.push('class II–III HF and LVEF <35%');
      if (prose30) hits.push('NYHA class I with LVEF <30%');
      if (proseEp) hits.push('nonsustained VT, LVEF <40%, and inducible sustained VT at EP study');
      if (hits.length && !c.gdmt) {
        return {
          tone: 'warn',
          state: 'Therapy first',
          short: 'Numbers meet; optimal therapy is off.',
          text: 'The numbers meet ' + hits.join('; and ') + ', and the MI is more than 40 days ago. An ICD is recommended when that risk continues on optimal medical therapy.'
        };
      }
      if (hits.length) {
        return {
          tone: 'ok',
          state: 'Indicated',
          short: 'A primary-prevention sentence is met.',
          text: 'History of MI is more than 40 days ago, and revascularization is not inside 90 days. Primary prevention ICDs are indicated for ' + hits.join('; and for ') + '. The coronary rows of Table 317-3 print ≤ where these sentences print <.'
        };
      }
      const edges = [];
      if (table35 && !prose35) edges.push('LVEF is 35% with class II–III. The sentence requires LVEF <35%. Table 317-3 prints LVEF ≤35% + NYHA II–III as Class I in both columns, level A.');
      if (table30 && !prose30) edges.push('LVEF is 30% in class I. The sentence requires LVEF <30%. Table 317-3 prints LVEF ≤30% (AHA) + NYHA I as Class I, level A. The ESC class I row is LVEF ≤35%, Class IIa.');
      if (tableEp && !proseEp) edges.push('LVEF is 40% with the EP pathway checked. The sentence requires LVEF <40%. Table 317-3 prints LVEF ≤40% + NSVT + inducible monomorphic VT as ESC Class IIa and AHA/ACC/HRS Class I, level B.');
      if (edges.length) {
        return {
          tone: 'warn',
          state: 'On the line',
          short: 'The sentence uses < . The table prints ≤.',
          text: edges.join(' ')
        };
      }
      return {
        tone: 'warn',
        state: 'Criteria not met',
        short: 'Not the post-MI thresholds.',
        text: 'Not met: class II–III with LVEF <35%, class I with LVEF <30%, or nonsustained VT plus inducible sustained VT with LVEF <40%. The MI is already past 40 days, and revascularization is not inside 90 days.'
      };
    }

    function decideDcm(c) {
      const ii = c.nyha === 2 || c.nyha === 3;
      if (c.nyha === 4) {
        return {
          tone: 'warn',
          state: 'Outside II or III',
          short: 'Class IV is not the DCM sentence.',
          text: 'The recommendation is LVEF ≤35% and NYHA class II or III on guideline-directed medical therapy. Class IV is outside it. DANISH enrolled NYHA II–IV and did not show an overall mortality benefit. Awaiting transplant or a destination LVAD is Class IIa in Table 317-3. Drug-refractory class IV that is not a transplant or resynchronization candidate is not indicated.'
        };
      }
      if (ii && c.lvef <= 35) {
        const base = 'ICDs are recommended for nonischemic DCM with LVEF ≤35% and NYHA class II or III on guideline-directed medical therapy. Table 317-3 prints NYHA functional class II–II; that printed range should be II–III. The row stays ESC Class IIa and AHA/ACC/HRS Class I, level A. DANISH, with LVEF ≤35%, elevated NT-proBNP, and NYHA II–IV, reduced SCD without an overall mortality benefit. Subgroup mortality benefit was in younger patients, whose competing risk was lower.';
        if (!c.gdmt) {
          return { tone: 'warn', state: 'Therapy first', short: 'EF and class meet; GDMT is off.', text: base + ' The recommendation requires guideline-directed medical therapy.' };
        }
        return { tone: 'warn', state: 'Weigh DANISH', short: 'Recommended, then competing risk.', text: base };
      }
      if (c.nyha === 1 && c.lvef <= 35) {
        return {
          tone: 'warn',
          state: 'Class I only',
          short: 'The paragraph wants class II or III.',
          text: 'LVEF ≤35% with NYHA class I is not the sentence, which requires class II or III. Table 317-3 lists that class I row as AHA/ACC/HRS Class IIb, level B. The ESC cell is a dash.'
        };
      }
      if (c.lvef > 35) {
        return {
          tone: 'warn',
          state: 'Above 35%',
          short: 'Not the ≤35% sentence.',
          text: 'LVEF is above 35%, so the class II or III recommendation is not met. ESC Class IIa applies when LVEF is >35% and at least two risk factors are present (syncope, LGE on CMR, inducible VT at PES, pathogenic mutations in PLN, FLNC, and RBM20). LMNA rows are separate.'
        };
      }
      return {
        tone: 'warn',
        state: 'Criteria not met',
        short: 'DCM thresholds not met.',
        text: 'Not met: LVEF ≤35% with NYHA class II or III symptoms on guideline-directed medical therapy.'
      };
    }

    function paint() {
      const c = read();
      miOut.textContent = String(c.mi);
      rvOut.textContent = String(c.revasc);
      efOut.textContent = String(c.lvef);
      cadBox.hidden = c.disease !== 'cad';
      rvRow.hidden = c.revascMode !== 'days';
      const d = decide(c);
      const ny = ['', 'I', 'II', 'III', 'IV'][c.nyha] || '–';
      mon.v1.textContent = String(c.lvef);
      mon.v2.textContent = ny;
      mon.v3.textContent = c.disease === 'cad' ? String(c.mi) : (c.disease === 'dcm' ? 'DCM' : 'Other');
      mon.t3.querySelector('small').textContent = c.disease === 'cad' ? 'days' : 'disease';
      mon.path.setAttribute('d', wave(d.tone));
      mon.path.setAttribute('class', d.tone === 'no' ? 'is-alarm' : (d.tone === 'warn' ? 'is-warn' : ''));
      mon.state.textContent = d.state;
      mon.state.className = 'mon-state' + (d.tone === 'no' ? ' is-alarm' : (d.tone === 'warn' ? ' is-warn' : ''));
      mon.t1.className = 'mon-vital' + (d.tone === 'no' ? ' is-alarm' : (d.tone === 'warn' ? ' is-warn' : ''));
      mon.alarm.className = 'mon-alarm' + (d.tone === 'no' ? ' is-alarm' : (d.tone === 'ok' ? ' is-ok' : ''));
      mon.alarm.textContent = d.short + ' ' + d.text;
      fb.className = 'w-feedback' + (d.tone === 'ok' ? ' ok' : (d.tone === 'no' ? ' no' : ''));
      fb.textContent = d.text;
    }

    [mi, rv, ef].forEach((el) => el.addEventListener('input', paint));

    root.append(
      h('p', { class: 'w-note' }, 'Load a case, or set the gates yourself. Stops from Table 317-4 override a “yes.”'),
      h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Cases'), presetRow),
      h('div', { class: 'w-grid' },
        h('div', {},
          diseaseChoice,
          cadBox,
          nyhaChoice,
          row('icd-ef', 'LVEF', ef, efOut, '%'),
          check('icd-ep', 'ep', 'Nonsustained VT and inducible sustained VT at EP study', false),
          check('icd-gdmt', 'gdmt', 'On optimal medical therapy (guideline-directed for nonischemic DCM)', true),
          check('icd-year', 'year', 'Reasonable expectation of survival with acceptable function for at least 1 year', true),
          h('p', { class: 'w-note' }, 'Table 317-4 stops. Any one withholds the ICD.'),
          h('div', { class: 'stop-list' },
            check('icd-incessant', 'incessant', 'Incessant VT or VF', false),
            check('icd-psych', 'psych', 'Significant psychiatric illness that may be aggravated by the device or preclude follow-up', false),
            check('icd-ref4', 'ref4', 'Drug-refractory NYHA class IV heart failure, not a transplant or CRT candidate', false),
            check('icd-syncope', 'syncope', 'Syncope of undetermined cause, no inducible VT, no structural heart disease', false),
            check('icd-ablate', 'ablate', 'VT/VF amenable to ablation, no other disease that predisposes to sudden arrest, no structural disease', false),
            check('icd-rev', 'reversible', 'VT/VF from a completely reversible cause, no structural heart disease', false))),
        h('div', {}, mon.face, fb)));
    paint();
  })();

  (function paradox() {
    const root = document.querySelector('#w-paradox .w-body');
    if (!root) return;
    const groups = [
      { id: 'vt', label: 'VT/VF arrest 7.2%', name: 'Sustained VT/VF arrest', rate: '7.2%', n: 7.2, line: 'above',
        text: 'Above the line labeled Threshold for ICD Demonstrate benefit. Panel A prints sustained VT/VF as 5% of all sudden deaths, inside Patients treated with ICDs. Personal risk is high. The share of all deaths is small.' },
      { id: 'madit', label: 'MADIT 6.0%', name: 'Ischemic CM, LVEF <30% (MADIT)', rate: '6.0%', n: 6, line: 'above',
        text: 'Above the 3% line. Panel A groups LVEF <30–35% as 15% of sudden deaths, also inside the ICD-treated bracket.' },
      { id: 'heft', label: 'SCD-HEFT 3.0%', name: 'Ischemic + nonischemic CM, LVEF ≤35%, NYHA II–III (SCD-HEFT)', rate: '3.0%', n: 3, line: 'on',
        text: 'This bar is the line. The figure labels it Threshold for ICD Demonstrate benefit, and the axis is marked 3%/year. SCD-HEFT is printed at 3.0%.' },
      { id: 'danish', label: 'DANISH 1.5%', name: 'Nonischemic CM, LVEF ≤35%, NYHA II–IV, NT-proBNP >200 (DANISH)', rate: '1.5%', n: 1.5, line: 'below',
        text: 'Below the line. The bar label prints NT-proBNP >200. DANISH reduced the incidence of SCD and did not show an overall mortality benefit. Younger patients were the subgroup with a mortality benefit.' },
      { id: 'hfpef', label: 'HFpEF 1.5%', name: 'Heart failure with preserved ejection fraction (HFPEF)', rate: '1.5%', n: 1.5, line: 'below',
        text: 'Below the line, at 1.5%. Preserved ventricular function is the group that would not qualify for a primary-prevention ICD. Only about 20% of all SCDs occur in poor left ventricular function.' },
      { id: 'post', label: 'Post-MI, EF >35%, 1.0%', name: 'Post-MI, LVEF >35%', rate: '1.0%', n: 1, line: 'below',
        text: 'Below the line. Absolute SCD risk in CHD or HF with LVEF >35% is not high enough to warrant an ICD, even though the rate is higher than in the general population. Panel A names this group inside the 80% marked Other, and does not print a separate percent for it.' },
      { id: 'multi', label: 'Risk factors 0.8%', name: 'Multiple cardiac risk factors', rate: '0.8%', n: 0.8, line: 'below',
        text: 'Well below the line, at 0.8% per year. Prevention here is modification of risk factors, not a defibrillator.' },
      { id: 'gen', label: 'General population 0.08%', name: 'General population', rate: '0.08%', n: 0.08, line: 'below',
        text: 'The bar prints 0.08% per year. The text estimates 50–90 sudden deaths per 100,000 general adults, which is why a risk score has had limited clinical utility. The broad tools are not smoking, a healthy weight, moderate exercise, and a Mediterranean-type diet.' }
    ];
    let current = groups[0];
    const mon = screen('SCD');
    const fb = h('div', { class: 'w-feedback', 'aria-live': 'polite' });
    const row = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Clinical subgroup from Figure 317-3' });
    const buttons = groups.map((g) => {
      const b = h('button', { type: 'button', 'aria-pressed': g === current ? 'true' : 'false' }, g.label);
      b.addEventListener('click', () => {
        current = g;
        buttons.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        paint();
      });
      row.append(b);
      return b;
    });

    function paint() {
      const g = current;
      const tone = g.line === 'above' || g.line === 'on' ? 'ok' : 'warn';
      const where = g.line === 'above' ? 'Above the 3% line' : (g.line === 'on' ? 'On the 3% line' : 'Below the 3% line');
      const lineWord = g.line === 'above' ? 'Above' : (g.line === 'on' ? 'On it' : 'Below');
      const pie = ' Panel A, separate from this bar, prints sustained VT/VF as 5% of sudden deaths and LVEF <30–35% as 15%, both inside Patients treated with ICDs. Other is 80%. No known heart disease is 50%.';
      mon.v1.textContent = g.rate;
      mon.v2.textContent = lineWord;
      mon.v3.textContent = g.id === 'vt' ? '5%' : '–';
      mon.t1.querySelector('small').textContent = 'per year';
      mon.t2.querySelector('small').textContent = 'vs 3% line';
      mon.t3.querySelector('small').textContent = g.id === 'vt' ? 'of all SCD' : 'not on the pie';
      mon.path.setAttribute('d', wave(tone === 'ok' ? 'ok' : 'warn'));
      mon.path.setAttribute('class', tone === 'warn' ? 'is-warn' : '');
      mon.state.textContent = where;
      mon.state.className = 'mon-state' + (tone === 'warn' ? ' is-warn' : '');
      mon.t1.className = 'mon-vital' + (tone === 'warn' ? ' is-warn' : '');
      mon.alarm.className = 'mon-alarm' + (tone === 'ok' ? ' is-ok' : '');
      mon.alarm.textContent = where + '. ' + g.name + ' is printed at ' + g.rate + '.';
      fb.className = 'w-feedback' + (tone === 'ok' ? ' ok' : '');
      fb.textContent = g.text.indexOf('Panel A') === -1 ? g.text + pie : g.text;
    }

    const ch = mon.t1.querySelector('.mon-ch');
    if (ch) ch.textContent = 'Rate';
    mon.t2.querySelector('.mon-ch').textContent = 'Line';
    mon.t3.querySelector('.mon-ch').textContent = 'Share';
    root.append(row, h('div', { class: 'w-grid' }, h('div', {}, mon.face), h('div', {}, fb)));
    paint();
  })();
});
