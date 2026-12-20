/* Sample widget: shock-pattern monitor. Teaching model, not a clinical calculator. */
Site.ready(() => {
  const root = document.querySelector('#w-shock-monitor .w-body');
  if (!root || !window.Site) return;
  const { h } = Site;

  const state = { skin: 'warm', veins: 'flat' };

  const hr = h('input', { id: 'shock-hr', type: 'range', min: '40', max: '180', step: '1', value: '118' });
  const sbp = h('input', { id: 'shock-sbp', type: 'range', min: '70', max: '200', step: '1', value: '88' });
  const dbp = h('input', { id: 'shock-dbp', type: 'range', min: '30', max: '130', step: '1', value: '46' });
  const hrOut = h('output', { for: 'shock-hr' }, '118');
  const sbpOut = h('output', { for: 'shock-sbp' }, '88');
  const dbpOut = h('output', { for: 'shock-dbp' }, '46');

  function row(label, input, output, unit) {
    return h('div', { class: 'w-row' },
      h('label', { for: input.id }, label),
      h('span', {}, output, ' ', unit),
      input);
  }

  function choiceGroup(label, key, options) {
    const box = h('div', { class: 'w-choices', role: 'group', 'aria-label': label });
    options.forEach((opt) => {
      const b = h('button', { type: 'button', 'aria-pressed': state[key] === opt.id ? 'true' : 'false' }, opt.label);
      b.addEventListener('click', () => {
        state[key] = opt.id;
        Array.from(box.querySelectorAll('button')).forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        paint();
      });
      box.append(b);
    });
    return h('div', { class: 'w-choice' }, h('p', { class: 'w-note' }, label), box);
  }

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 360 88');
  svg.setAttribute('class', 'mon-wave w-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Arterial pressure sketch that changes with heart rate and pulse pressure');
  path.setAttribute('fill', 'none');
  svg.append(path);

  const stHr = h('b', {}, '118');
  const stMap = h('b', {}, '60');
  const stPp = h('b', {}, '42');
  const vHr = h('div', { class: 'mon-vital is-warn' }, h('span', { class: 'mon-ch' }, 'HR'), stHr, h('small', {}, '/min'));
  const vMap = h('div', { class: 'mon-vital is-alarm' }, h('span', { class: 'mon-ch' }, 'MAP'), stMap, h('small', {}, 'mmHg'));
  const vPp = h('div', { class: 'mon-vital' }, h('span', { class: 'mon-ch' }, 'PP'), stPp, h('small', {}, 'mmHg'));
  const status = h('span', { class: 'mon-state is-alarm' }, 'MAP low');
  const alarm = h('p', { class: 'mon-alarm is-alarm' });

  function num(el, fallback) {
    const n = Number(el.value);
    return Number.isFinite(n) ? n : fallback;
  }

  function waveD(rate, pp) {
    const base = 64;
    const cycles = Math.max(2, Math.min(5, Math.round(rate / 36)));
    const amp = Math.max(8, Math.min(36, pp * 0.55));
    const span = 360 / cycles;
    let d = `M0 ${base}`;
    for (let c = 0; c < cycles; c++) {
      const x = c * span;
      const peak = Math.max(6, base - amp);
      const notch = base - amp * 0.42;
      d += ` L${(x + span * 0.16).toFixed(1)} ${base} L${(x + span * 0.28).toFixed(1)} ${peak.toFixed(1)} L${(x + span * 0.4).toFixed(1)} ${notch.toFixed(1)} L${(x + span * 0.7).toFixed(1)} ${base}`;
    }
    return d + ' L360 64';
  }

  function paint() {
    const rate = Math.max(40, Math.min(180, num(hr, 118)));
    const sys = Math.max(70, Math.min(200, num(sbp, 88)));
    let dia = Math.max(30, Math.min(130, num(dbp, 46)));
    if (dia > sys - 4) dia = Math.max(30, sys - 4);
    const map = Math.round((sys + 2 * dia) / 3);
    const pp = Math.max(0, Math.round(sys - dia));
    hrOut.textContent = String(Math.round(rate));
    sbpOut.textContent = String(Math.round(sys));
    dbpOut.textContent = String(Math.round(dia));
    stHr.textContent = String(Math.round(rate));
    stMap.textContent = String(map);
    stPp.textContent = String(pp);
    path.setAttribute('d', waveD(rate, pp));
    path.setAttribute('class', map < 65 ? 'is-alarm' : '');

    vHr.classList.toggle('is-alarm', rate >= 130 || rate < 45);
    vHr.classList.toggle('is-warn', rate >= 110 && rate < 130);
    vMap.classList.toggle('is-alarm', map < 65);
    vPp.classList.toggle('is-warn', pp >= 55);

    let name = 'Mixed pattern';
    let text = 'Warm skin with distended veins does not fit one box. Repeat the exam and look for mixed shock before you force a label.';
    if (state.skin === 'warm' && state.veins === 'flat') {
      name = 'Distributive pattern';
      text = 'Warm skin and flat veins point to vasodilation. In the ICU that is usually sepsis. Ask for the source, and do not treat a low number with a reflex fluid bolus.';
      if (pp < 30) text += ' The pulse pressure is narrower than classic vasodilation — recheck the diastolic reading and the skin.';
    } else if (state.skin === 'cold' && state.veins === 'flat') {
      name = 'Hypovolemic pattern';
      text = 'Cool skin and empty veins mean low preload. Find the loss and replace volume. A vasopressor alone squeezes an empty tank.';
    } else if (state.skin === 'cold' && state.veins === 'raised') {
      name = 'Cardiogenic or obstructive pattern';
      text = 'Cool skin plus congested veins is a full, low-output circulation. Pump failure and obstruction — tamponade, massive pulmonary embolism, tension pneumothorax — look the same on these three numbers. Ultrasound separates them before more volume.';
    }
    const low = map < 65;
    status.textContent = low ? 'MAP low' : 'MAP at target';
    status.className = 'mon-state ' + (low ? 'is-alarm' : '');
    alarm.className = 'mon-alarm ' + (low ? 'is-alarm' : 'is-ok');
    alarm.textContent = '';
    alarm.append(h('b', {}, name + '. '), text + (low ? ' MAP is under 65 mmHg, the usual initial perfusion target in septic shock — a target, not a diagnosis.' : ' MAP is at least 65 mmHg. Perfusion can still be inadequate; follow the exam, lactate trend, and urine, not this average alone.'));
  }

  [hr, sbp, dbp].forEach((el) => el.addEventListener('input', paint));

  const controls = h('div', {},
    row('Heart rate', hr, hrOut, '/min'),
    row('Systolic pressure', sbp, sbpOut, 'mmHg'),
    row('Diastolic pressure', dbp, dbpOut, 'mmHg'),
    choiceGroup('Skin', 'skin', [{ id: 'warm', label: 'Warm' }, { id: 'cold', label: 'Cool' }]),
    choiceGroup('Neck veins', 'veins', [{ id: 'flat', label: 'Flat' }, { id: 'raised', label: 'Distended' }]),
    h('p', { class: 'w-note' }, 'Teaching model. MAP ≈ (SBP + 2 × DBP) / 3. If diastolic is set above systolic, the trace uses a diastolic 4 mmHg lower. Not a clinical calculator.')
  );

  const screen = h('div', { class: 'mon-screen' },
    h('div', { class: 'mon-top' }, h('span', { class: 'mon-ch' }, 'ART · study trace'), status),
    svg,
    h('div', { class: 'mon-vitals' }, vHr, vMap, vPp),
    alarm
  );

  root.replaceChildren(h('div', { class: 'w-grid' }, controls, screen));
  paint();
});
