/* ARDS bedside modules: Berlin P/F and predicted-body-weight tidal volume, plus Table 312-3 grades. */
Site.ready(() => {
  const { h } = window.Site;
  setupVent();
  setupGrades();

  function setupVent() {
    const root = document.querySelector('#w-ards-vent .w-body');
    if (!root) return;

    const state = { sex: 'male' };
    const pao = slider('ards-pao', '40', '300', '80');
    const fio = slider('ards-fio', '21', '100', '40');
    const spo = slider('ards-spo', '50', '100', '88');
    const ht = slider('ards-ht', '140', '210', '170');
    const pplat = slider('ards-pplat', '10', '60', '26');
    const outs = {
      pao: h('output', { for: 'ards-pao' }, '80'),
      fio: h('output', { for: 'ards-fio' }, '40'),
      spo: h('output', { for: 'ards-spo' }, '88'),
      ht: h('output', { for: 'ards-ht' }, '170'),
      pplat: h('output', { for: 'ards-pplat' }, '26')
    };

    function slider(id, min, max, value) {
      return h('input', { id: id, type: 'range', min: min, max: max, step: '1', value: value });
    }

    function row(label, input, output, unit) {
      return h('div', { class: 'w-row' },
        h('label', { for: input.id }, label),
        h('span', {}, output, ' ', unit),
        input);
    }

    const sexBox = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Sex for predicted body weight' });
    [['male', 'Male'], ['female', 'Female']].forEach((pair) => {
      const b = h('button', {
        type: 'button',
        'aria-pressed': state.sex === pair[0] ? 'true' : 'false'
      }, pair[1]);
      b.addEventListener('click', () => {
        state.sex = pair[0];
        Array.from(sexBox.querySelectorAll('button')).forEach((x) => {
          x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
        });
        paint();
      });
      sexBox.append(b);
    });

    const example = h('button', { type: 'button', id: 'ards-example' }, 'Set PaO₂ 80 on 40%');
    example.addEventListener('click', () => {
      pao.value = '80';
      fio.value = '40';
      spo.value = '88';
      paint();
    });

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('fill', 'none');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 360 88');
    svg.setAttribute('class', 'mon-wave w-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Respiratory trace that changes with Berlin severity');
    svg.append(path);

    const nPbw = h('b', {}, '—');
    const nVt = h('b', {}, '—');
    const nPf = h('b', {}, '—');
    const nSf = h('b', {}, '—');
    const nPlat = h('b', {}, '—');
    const vPbw = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'PBW'), nPbw, h('small', {}, 'kg'));
    const vVt = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'VT 6'), nVt, h('small', {}, 'mL'));
    const vPf = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'P/F'), nPf, h('small', {}, 'mmHg'));
    const vSf = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'S/F'), nSf, h('small', {}, 'ratio'));
    const vPlat = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'Pplat'), nPlat, h('small', {}, 'cmH₂O'));
    const status = h('span', { class: 'mon-state' }, '—');
    const alarm = h('p', { class: 'mon-alarm', 'aria-live': 'polite' });

    function clamp(el, fallback) {
      const min = Number(el.min);
      const max = Number(el.max);
      const n = Number(el.value);
      const lo = Number.isFinite(min) ? min : fallback;
      const hi = Number.isFinite(max) ? max : fallback;
      if (!Number.isFinite(n)) return lo;
      return Math.max(lo, Math.min(hi, n));
    }

    function bandPf(pf) {
      if (pf <= 100) return { name: 'Severe', level: 'alarm' };
      if (pf <= 200) return { name: 'Moderate', level: 'warn' };
      if (pf <= 300) return { name: 'Mild', level: 'ok' };
      return { name: 'Above cutoff', level: 'ok' };
    }

    function bandSf(sf) {
      if (sf <= 148) return 'severe';
      if (sf <= 235) return 'moderate';
      if (sf <= 315) return 'mild';
      return 'above';
    }

    function waveD(level) {
      const amp = level === 'alarm' ? 26 : level === 'warn' ? 16 : 10;
      const base = 58;
      let d = 'M0 ' + base;
      const step = 6;
      for (let x = 0; x <= 360; x += step) {
        const cycle = (x % 60) / 60;
        const spike = cycle < 0.18 ? Math.sin((cycle / 0.18) * Math.PI) : 0;
        const y = base - spike * amp + Math.sin(x / 22) * (amp * 0.18);
        const yy = Math.max(6, Math.min(82, y));
        d += ' L' + x.toFixed(1) + ' ' + yy.toFixed(1);
      }
      return d;
    }

    function paint() {
      const pa = clamp(pao, 80);
      const fi = clamp(fio, 40);
      const sp = clamp(spo, 88);
      const cm = clamp(ht, 170);
      const plat = clamp(pplat, 26);
      pao.value = String(Math.round(pa));
      fio.value = String(Math.round(fi));
      spo.value = String(Math.round(sp));
      ht.value = String(Math.round(cm));
      pplat.value = String(Math.round(plat));
      outs.pao.textContent = String(Math.round(pa));
      outs.fio.textContent = String(Math.round(fi));
      outs.spo.textContent = String(Math.round(sp));
      outs.ht.textContent = String(Math.round(cm));
      outs.pplat.textContent = String(Math.round(plat));

      const frac = fi / 100;
      const pf = frac > 0 ? pa / frac : NaN;
      const sf = frac > 0 ? sp / frac : NaN;
      const base = state.sex === 'female' ? 45.5 : 50;
      const pbw = Math.max(0, base + 0.91 * (cm - 152.4));
      const vt6 = pbw * 6;
      const vt12 = pbw * 12;
      const pfBand = Number.isFinite(pf) ? bandPf(pf) : { name: '—', level: 'ok' };
      const platHigh = plat > 30;

      nPbw.textContent = Number.isFinite(pbw) ? pbw.toFixed(1) : '—';
      nVt.textContent = Number.isFinite(vt6) ? String(Math.round(vt6)) : '—';
      nPf.textContent = Number.isFinite(pf) ? String(Math.round(pf)) : '—';
      nSf.textContent = Number.isFinite(sf) ? String(Math.round(sf)) : '—';
      nPlat.textContent = String(Math.round(plat));

      const hot = pfBand.level === 'alarm' || platHigh;
      path.setAttribute('d', waveD(hot ? 'alarm' : pfBand.level));
      path.setAttribute('class', hot ? 'is-alarm' : '');
      vPf.className = 'mon-vital' + (pfBand.level === 'alarm' ? ' is-alarm' : pfBand.level === 'warn' ? ' is-warn' : '');
      vPlat.className = 'mon-vital' + (platHigh ? ' is-alarm' : '');
      vSf.className = 'mon-vital' + (sp > 97 ? '' : '');

      let stateName = pfBand.name;
      if (platHigh && pfBand.level === 'alarm') stateName = 'Severe · Pplat high';
      else if (platHigh) stateName = pfBand.name + ' · Pplat high';
      status.textContent = stateName;
      status.className = 'mon-state' + (hot ? ' is-alarm' : pfBand.level === 'warn' ? ' is-warn' : '');

      const bits = [];
      if (!Number.isFinite(pf)) {
        bits.push('FiO₂ must be above zero. The ratio is arterial oxygen tension divided by FiO₂ as a fraction.');
      } else if (pf <= 100) {
        bits.push('Severe by the 2012 Berlin rule: P/F at or below 100 mmHg. The ratio is meant to be measured on PEEP of at least 5 cmH₂O.');
      } else if (pf <= 200) {
        bits.push('Moderate: above 100 and up to 200 mmHg. Exactly 200, as in PaO₂ 80 on 40% oxygen, is still moderate, not mild.');
      } else if (pf <= 300) {
        bits.push('Mild: above 200 and up to 300 mmHg. Mild, moderate, and severe bands track mortality and how long survivors stay on the ventilator.');
      } else {
        bits.push('Above 300 mmHg, so the 2012 oxygenation criterion for ARDS is not met. Timing, bilateral opacities, and exclusion of hydrostatic edema still have to be judged separately.');
      }
      if (sp > 97) {
        bits.push('SpO₂ is above 97%, so the 2023 S/F bands in the table footnote do not apply.');
      } else if (Number.isFinite(sf)) {
        const sName = bandSf(sf);
        bits.push('S/F is ' + Math.round(sf) + ' (' + sName + ' on the 2023 proposal: severe at or below 148, moderate above 148 up to 235, mild above 235 up to 315). P/F and S/F do not always match; 2012 severity uses P/F.');
      }
      if (platHigh) {
        bits.push('Plateau pressure is above 30 cmH₂O. The low-tidal-volume arm targeted 30 or below; the conventional arm allowed up to 50.');
      } else {
        bits.push('Plateau pressure is within the low-tidal-volume limit of 30 cmH₂O or below, measured after a 0.5-second end-inspiratory pause.');
      }
      bits.push('Predicted body weight is ' + pbw.toFixed(1) + ' kg, so 6 mL/kg is about ' + Math.round(vt6) + ' mL. The conventional 12 mL/kg arm would have been about ' + Math.round(vt12) + ' mL, and that arm had 40% mortality against 31%.');
      if (state.sex === 'female') bits.push('The female constant is 45.5, not 50. Scale to height, not to weight gained in the ICU.');

      alarm.className = 'mon-alarm ' + (hot ? 'is-alarm' : 'is-ok');
      alarm.textContent = bits.join(' ');
    }

    [pao, fio, spo, ht, pplat].forEach((el) => el.addEventListener('input', paint));

    const screen = h('div', { class: 'mon-screen' },
      h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'ARDS'), status),
      svg,
      h('div', { class: 'mon-vitals' }, vPbw, vVt, vPf, vSf, vPlat),
      alarm);

    root.replaceChildren(h('div', { class: 'w-grid' },
      h('div', {},
        h('p', { class: 'w-note' }, 'Sex and height set predicted body weight. PaO₂ and FiO₂ set the 2012 Berlin band. SpO₂ is used for the 2023 S/F proposal only when it is 97% or lower. This is a teaching monitor, not a ventilator order.'),
        h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, 'Sex'), sexBox),
        row('Height', ht, outs.ht, 'cm'),
        row('PaO₂', pao, outs.pao, 'mmHg'),
        row('FiO₂', fio, outs.fio, '%'),
        row('SpO₂', spo, outs.spo, '%'),
        row('Plateau pressure', pplat, outs.pplat, 'cmH₂O'),
        example),
      screen));
    paint();
  }

  function setupGrades() {
    const root = document.querySelector('#w-ards-grade .w-body');
    if (!root) return;

    const items = [
      {
        name: 'Low tidal volume',
        grade: 0,
        right: 'Grade A. The ARDS Network trial is the strong randomized evidence: 6 mL/kg predicted body weight and plateau pressure at or below 30 cmH₂O, mortality 31% versus 40%.',
        wrong: 'It is not a “supportive but limited” grade B therapy. The table reserves A for this strategy.'
      },
      {
        name: 'Minimized left atrial filling pressures',
        grade: 1,
        right: 'Grade B. Fluid restriction and diuretics shorten ICU stay and ventilation, and they stop at hypotension or organ hypoperfusion.',
        wrong: 'It is not grade A. The support is real but more limited than the tidal-volume trial.'
      },
      {
        name: 'High-PEEP or “open lung”',
        grade: 1,
        right: 'Grade B. The footnote says there is no consensus on the best PEEP method, but an open-lung strategy that avoids overdistention is the general view, and some studies favor the higher PEEP–FiO₂ table.',
        wrong: 'Do not mark it D. The chapter does not reject higher PEEP; it says the setting method is unsettled.'
      },
      {
        name: 'Prone position',
        grade: 1,
        right: 'Grade B. One randomized trial in severe ARDS (P/F below 150 mmHg) cut 28-day mortality from 32.8% to 16.0%.',
        wrong: 'It is not grade A in this table, and it is not “no mortality benefit.” Earlier trials improved oxygenation only; the 2013 trial changed mortality in severe disease.'
      },
      {
        name: 'Recruitment maneuvers',
        grade: 2,
        right: 'Grade C, alternative therapy on indeterminate evidence. They can raise oxygenation, but combined with higher baseline PEEP they increased mortality in one study.',
        wrong: 'They are not grade B routine care. The chapter does not treat a recruitment maneuver as a standard step.'
      },
      {
        name: 'High-frequency ventilation',
        grade: 3,
        right: 'Grade D. High-frequency oscillatory ventilation, like airway pressure release ventilation, has not been proven better than standard modes, and the table lists high-frequency ventilation as not recommended.',
        wrong: 'It is not an indeterminate grade C alternative. The table places it with therapies that have evidence against efficacy.'
      },
      {
        name: 'ECMO',
        grade: 1,
        right: 'Grade B for selected severe ARDS as rescue. A UK referral study suggested a mortality benefit, though only 75% of referred patients received ECMO. A later study found initial ECMO was not superior to rescue ECMO.',
        wrong: 'It is not grade D, and it is not first-line for every moderate case. The chapter keeps it selective.'
      },
      {
        name: 'Early neuromuscular blockade (routine use)',
        grade: 2,
        right: 'Grade C for routine use. Cisatracurium for 48 hours helped severe ARDS in one trial and did not reduce mortality in a later moderate-to-severe trial. Use it for dyssynchrony despite sedation, not for everyone.',
        wrong: 'The positive trial does not make routine blockade grade A. The table’s letter is about routine use.'
      },
      {
        name: 'Glucocorticoid treatment',
        grade: 3,
        right: 'Grade D in this table: not recommended for ARDS itself on evidence against efficacy. The footnote still allows low-dose hydrocortisone for refractory septic shock and for severe community-acquired pneumonia. The marked 2024 update on this page is a separate, newer suggestion.',
        wrong: 'Do not upgrade the table to A because steroids help some overlapping illnesses. The row is about glucocorticoid treatment of ARDS.'
      },
      {
        name: 'Inhaled vasodilators (nitric oxide, epoprostenol)',
        grade: 2,
        right: 'Grade C. Inhaled nitric oxide and inhaled epoprostenol can transiently improve oxygenation in some patients. They have not been shown to improve survival or shorten ventilation.',
        wrong: 'A better saturation is not a survival benefit, so this is not grade A or B.'
      },
      {
        name: 'Surfactant replacement, ketoconazole, PGE₁, NSAIDs',
        grade: 3,
        right: 'Grade D. Surfactant replacement and these anti-inflammatory agents were disappointing and are not recommended.',
        wrong: 'They are not a grade C rescue. The table groups them as evidence against efficacy.'
      }
    ];
    const letters = ['A', 'B', 'C', 'D'];
    let index = 0;

    const nameEl = h('p', {}, h('b', { id: 'ards-grade-name' }, items[0].name));
    const choices = h('div', { class: 'w-choices', role: 'group', 'aria-label': 'Evidence grade' });
    const feedback = h('div', { class: 'w-feedback', 'aria-live': 'polite' });
    const next = h('button', { type: 'button' }, 'Next therapy');

    function show(i) {
      index = (i + items.length) % items.length;
      nameEl.replaceChildren(h('b', {}, items[index].name));
      choices.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      feedback.className = 'w-feedback';
      feedback.textContent = 'Choose the letter Table 312-3 assigns. A is strong trial evidence, B is supportive but limited, C is an alternative with indeterminate evidence, and D is not recommended.';
    }

    letters.forEach((letter, gi) => {
      const b = h('button', { type: 'button', 'aria-pressed': 'false' }, letter);
      b.setAttribute('aria-label', 'Grade ' + letter);
      b.addEventListener('click', () => {
        choices.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        const item = items[index];
        const ok = gi === item.grade;
        feedback.className = 'w-feedback ' + (ok ? 'ok' : 'no');
        feedback.textContent = (ok ? 'Matches the table. ' : 'Not the letter in the table. ') + item.right + ' ' + item.wrong;
      });
      choices.append(b);
    });
    next.addEventListener('click', () => show(index + 1));

    root.replaceChildren(
      h('p', { class: 'w-note' }, 'Eleven rows from Table 312-3. Grade the one on the screen, then move to the next. The letters are the chapter’s, including the footnotes.'),
      nameEl,
      choices,
      feedback,
      next);
    show(0);
  }
});
