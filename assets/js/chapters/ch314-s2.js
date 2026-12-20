/* Initial treatment of shock: SV-variation rules, the 30 mL/kg minimum, and the agent or specific act. */
Site.ready(() => {
  const { h } = Site;

  function clamp(n, lo, hi, fallback) {
    const x = Number(n);
    const v = Number.isFinite(x) ? x : fallback;
    return Math.max(lo, Math.min(hi, v));
  }

  function wavePath(amp, alarm) {
    const cycles = 4;
    const span = 360 / cycles;
    const base = 64;
    const a = Math.max(8, Math.min(36, amp));
    let d = "M0 " + base;
    for (let c = 0; c < cycles; c++) {
      const x = c * span;
      const peak = Math.max(6, base - a);
      const notch = Math.max(6, base - a * 0.45);
      d += " L" + (x + span * 0.16).toFixed(1) + " " + base.toFixed(1);
      d += " L" + (x + span * 0.28).toFixed(1) + " " + peak.toFixed(1);
      d += " L" + (x + span * 0.42).toFixed(1) + " " + notch.toFixed(1);
      d += " L" + (x + span * 0.72).toFixed(1) + " " + base.toFixed(1);
    }
    d += " L360 " + base;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", "none");
    if (alarm) path.setAttribute("class", "is-alarm");
    return path;
  }

  function makeSvg(label) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 360 88");
    svg.setAttribute("class", "mon-wave w-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", label);
    return svg;
  }

  function paintWave(svg, amp, alarm) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.appendChild(wavePath(amp, alarm));
  }

  function choices(label, options, current, onPick) {
    const box = h("div", { class: "w-choices", role: "group", "aria-label": label });
    options.forEach((opt) => {
      const b = h("button", {
        type: "button",
        "data-id": opt.id,
        "aria-pressed": current === opt.id ? "true" : "false"
      }, opt.label);
      b.addEventListener("click", () => {
        Array.prototype.forEach.call(box.querySelectorAll("button"), (x) => {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        onPick(opt.id);
      });
      box.appendChild(b);
    });
    return h("div", { class: "w-choice" }, h("p", { class: "w-note" }, label), box);
  }

  function say(node, title, text) {
    node.textContent = "";
    node.appendChild(h("b", {}, title + ". "));
    node.appendChild(document.createTextNode(text));
  }

  /* ------------------------------------------------ volume channel */
  (function volume() {
    const root = document.querySelector("#w-volume .w-body");
    if (!root) return;

    const state = { mode: "vc", pressure: "stable", rhythm: "regular" };
    const range = h("input", {
      id: "svv-range", type: "range", min: "0", max: "30", step: "1", value: "14",
      "aria-valuemin": "0", "aria-valuemax": "30", "aria-valuenow": "14"
    });
    const out = h("output", { for: "svv-range" }, "14");
    const weight = h("input", {
      id: "vol-kg", type: "range", min: "40", max: "180", step: "1", value: "70",
      "aria-valuemin": "40", "aria-valuemax": "180", "aria-valuenow": "70"
    });
    const kgOut = h("output", { for: "vol-kg" }, "70");

    const svg = makeSvg("Stroke-volume variation sketch. Taller beats mean a larger variation.");
    const volSvg = makeSvg("Flat volume trace for the septic crystalloid minimum. Not a pressure alarm.");
    const stSvv = h("b", {}, "14");
    const stVol = h("b", {}, "2100");
    const vital = h("div", { class: "mon-vital" }, h("span", { class: "mon-ch" }, "SVV"), stSvv, h("small", {}, "%"));
    const volVital = h("div", { class: "mon-vital" }, h("span", { class: "mon-ch" }, "VOL"), stVol, h("small", {}, "mL"));
    const status = h("span", { class: "mon-state" }, "Responsive");
    const volStatus = h("span", { class: "mon-state" }, "30 mL/kg");
    const alarm = h("p", { class: "mon-alarm is-ok" });
    const volAlarm = h("p", { class: "mon-alarm is-ok" });

    function readSvv() {
      const n = clamp(range.value, 0, 30, 14);
      range.setAttribute("aria-valuenow", String(Math.round(n)));
      return Math.round(n);
    }

    function readKg() {
      const n = clamp(weight.value, 40, 180, 70);
      weight.setAttribute("aria-valuenow", String(Math.round(n)));
      return Math.round(n);
    }

    function paintSvv() {
      const svv = readSvv();
      out.textContent = String(svv);
      stSvv.textContent = String(svv);
      const valid = state.mode === "vc" && state.pressure === "stable" && state.rhythm === "regular";
      const above = svv > 12;
      const failed = [];
      if (state.mode !== "vc") failed.push("the ventilator is not in a volume cycle mode");
      if (state.pressure !== "stable") failed.push("intrathoracic pressure is changing from breath to breath");
      if (state.rhythm !== "regular") failed.push("an arrhythmia is present");

      let tone = "ok";
      let name = "Responsive";
      let text = "";
      if (!valid) {
        tone = "alarm";
        name = "Not valid";
        text = "Stroke-volume variation above 12% suggests a volume-responsive state only in a volume cycle mode, without breath-to-breath variation in intrathoracic pressure, and without arrhythmias. This reading fails because " + failed.join(", and ") + ". The studies also used tidal volumes larger than those now used to limit ventilator-induced lung injury.";
      } else if (above) {
        tone = "ok";
        name = "Responsive";
        text = "Variation is above 12%, and the three conditions hold, so this chapter reads the patient as volume responsive. Those studies used larger tidal volumes than current lung-protective ventilation, so the number is a clue, not an order to keep pouring fluid. Give the next volume as a bolus with an endpoint. Do not judge a passive leg raise by blood pressure alone.";
      } else {
        tone = "warn";
        name = "Not above 12";
        text = "The variation is not above 12%, so this threshold for a volume-responsive state is not met. That does not prove more volume will fail. Reassess with the examination, a passive leg raise judged by cardiac output or pulse pressure variation, or echocardiography (IVC diameter and collapse, or serial LV function).";
      }

      vital.className = "mon-vital" + (tone === "alarm" ? " is-alarm" : tone === "warn" ? " is-warn" : "");
      status.textContent = name;
      status.className = "mon-state" + (tone === "alarm" ? " is-alarm" : tone === "warn" ? " is-warn" : "");
      alarm.className = "mon-alarm" + (tone === "alarm" ? " is-alarm" : tone === "ok" ? " is-ok" : "");
      paintWave(svg, 8 + svv * 0.9, tone === "alarm");
      say(alarm, name, text);
    }

    function paintVol() {
      const kg = readKg();
      const ml = Math.round(kg * 30);
      kgOut.textContent = String(kg);
      stVol.textContent = String(ml);
      paintWave(volSvg, 12, false);
      say(volAlarm, "Septic minimum",
        kg + " kg times 30 mL/kg is " + ml + " mL of actual body weight. This chapter cites that minimum as the initial volume for suspected septic shock, most commonly as crystalloid, given as a bolus with a predefined endpoint. It is not the cautious cardiogenic replacement, which waits on a careful volume assessment. The 2026 update beside that sentence allows this actual-weight product, or adjusted or ideal body weight when body mass index is above 30 kg/m².");
    }

    range.addEventListener("input", paintSvv);
    weight.addEventListener("input", paintVol);

    const controls = h("div", {},
      h("div", { class: "w-row" },
        h("label", { for: "svv-range" }, "Stroke-volume variation"),
        h("span", {}, out, " %"),
        range),
      choices("Ventilator mode", [
        { id: "vc", label: "Volume cycle" },
        { id: "other", label: "Other mode" }
      ], state.mode, (id) => { state.mode = id; paintSvv(); }),
      choices("Intrathoracic pressure", [
        { id: "stable", label: "Stable breath to breath" },
        { id: "swing", label: "Pressure swings" }
      ], state.pressure, (id) => { state.pressure = id; paintSvv(); }),
      choices("Rhythm", [
        { id: "regular", label: "No arrhythmia" },
        { id: "af", label: "Arrhythmia" }
      ], state.rhythm, (id) => { state.rhythm = id; paintSvv(); }),
      h("p", { class: "w-note" }, "Chapter rule, not a bedside calculator. Above 12% suggests volume responsiveness only when all three conditions hold.")
    );

    const weightBox = h("div", {},
      h("div", { class: "w-row" },
        h("label", { for: "vol-kg" }, "Actual body weight"),
        h("span", {}, kgOut, " kg"),
        weight),
      h("p", { class: "w-note" }, "30 mL/kg is the septic minimum cited from the Surviving Sepsis Campaign. Cardiogenic volume stays cautious and is not this product.")
    );

    const screen = h("div", { class: "mon-screen" },
      h("div", { class: "mon-top" }, h("span", { class: "mon-ch" }, "SVV"), status),
      svg,
      h("div", { class: "mon-vitals" }, vital),
      alarm
    );
    const volScreen = h("div", { class: "mon-screen" },
      h("div", { class: "mon-top" }, h("span", { class: "mon-ch" }, "VOL"), volStatus),
      volSvg,
      h("div", { class: "mon-vitals" }, volVital),
      volAlarm
    );

    root.replaceChildren(
      h("div", { class: "w-grid" }, controls, screen),
      h("div", { class: "w-grid" }, weightBox, volScreen)
    );
    paintSvv();
    paintVol();
  })();

  /* --------------------------------------- agent and specific act */
  (function plan() {
    const root = document.querySelector("#w-plan .w-body");
    if (!root) return;

    const agents = {
      ne: {
        ch: "AGENT", state: "NE first", tone: "ok",
        title: "Norepinephrine",
        text: "Norepinephrine is the first-choice vasopressor in septic shock. Distributive shock is aimed at raising SVR. Potent α₁ effect: vasoconstriction. Potent β₁ effect: positive inotropy and chronotropy. Start it when volume is optimized and hypotension with poor perfusion persists."
      },
      vp: {
        ch: "AGENT", state: "Second agent", tone: "ok",
        title: "Vasopressin",
        text: "Vasopressin is a safe second agent for hypotension in septic shock, not the first. Deficiency may be present in distributive shock. It acts on vasopressin receptors to reverse vasodilation and redistribute flow to the splanchnic circulation. In a randomized trial, low-dose vasopressin added to norepinephrine did not reduce all-cause 28-day mortality versus norepinephrine alone, but suggested a potential benefit in the less sick."
      },
      da: {
        ch: "AGENT", state: "Not first-line", tone: "alarm",
        title: "Do not start with dopamine",
        text: "Dopamine has no role as a first-line agent in distributive shock. A randomized trial in all-cause circulatory shock showed no survival benefit and more arrhythmia. The cardiogenic subgroup had increased mortality."
      },
      dob: {
        ch: "AGENT", state: "Dobutamine", tone: "ok",
        title: "Dobutamine",
        text: "Dobutamine is first-line in cardiogenic shock. It is a synthetic catecholamine with primarily β-mediated effects and minimal α effect. β₁ increases inotropy. β₂ vasodilates and decreases afterload."
      },
      mix: {
        ch: "AGENT", state: "Mixed shock", tone: "ok",
        title: "Dobutamine with norepinephrine",
        text: "Mixed distributive and cardiogenic shock can be treated with dobutamine plus norepinephrine. Dobutamine supplies the β₁ inotropy and the β₂ fall in afterload. Norepinephrine is the vasoconstrictor aimed at SVR. This is also a setting in which a pulmonary artery catheter should be considered."
      },
      epi: {
        ch: "AGENT", state: "Dose dependent", tone: "warn",
        title: "Epinephrine, with the harms in view",
        text: "At higher doses epinephrine has a profile similar to norepinephrine. At lower doses the β effects predominate. It is associated with tachyarrhythmia, myocardial ischemia, decreased splanchnic blood flow, pulmonary hypertension, and acidosis. Selectivity here is dose dependent."
      }
    };

    const acts = {
      ana: {
        ch: "ACT", state: "Anaphylaxis", tone: "alarm",
        title: "Anaphylaxis",
        text: "Remove the inciting allergen, give epinephrine, and support the circulation with intravenous fluid and vasopressors. The allergen has to come out. A vasoconstrictor without epinephrine and without stopping the exposure is not the act this chapter names."
      },
      adr: {
        ch: "ACT", state: "Steroids", tone: "warn",
        title: "Adrenal insufficiency",
        text: "Adrenal insufficiency requires replacement with IV stress-dose steroids. The chapter limits that sentence to adrenal insufficiency. The update under this heading, not the chapter, is what discusses corticosteroids for septic shock in general."
      },
      rhy: {
        ch: "ACT", state: "Rhythm", tone: "alarm",
        title: "Arrhythmia",
        text: "Cardiogenic shock with an arrhythmia may need treatment from advanced cardiac life support algorithms, or placement of an artificial pacemaker."
      },
      isc: {
        ch: "ACT", state: "Revascularize", tone: "alarm",
        title: "Acute ischemia",
        text: "In an acute ischemic event, consideration must be given to revascularization and temporary mechanical supportive measures."
      },
      valv: {
        ch: "ACT", state: "Valve", tone: "warn",
        title: "Valve dysfunction",
        text: "Emergency surgery may be considered. The chapter says may, not must, for every regurgitant or stenotic valve."
      },
      trau: {
        ch: "ACT", state: "Operate", tone: "alarm",
        title: "Traumatic hemorrhage",
        text: "Hypovolemic shock from hemorrhage in trauma may require surgical intervention. Replace with packed red cells, and in massive transfusion add platelets and fresh frozen plasma so those components are not diluted away."
      },
      gi: {
        ch: "ACT", state: "GI source", tone: "alarm",
        title: "Gastrointestinal bleeding",
        text: "A gastrointestinal source of blood loss may need an endoscopic or interventional radiology procedure. Trauma is the setting in which surgery may be required."
      },
      occ: {
        ch: "ACT", state: "Find the blood", tone: "warn",
        title: "Occult bleeding",
        text: "Sources of occult bleeding can include soft tissue injury sites, including bleeding after long-bone fractures, retroperitoneal bleeding, and the GI tract."
      },
      ptx: {
        ch: "ACT", state: "Decompress", tone: "alarm",
        title: "Tension pneumothorax",
        text: "Immediate decompression. Another vasopressor titration does not replace it. Do not confuse this with proximal pulmonary embolism, which is evaluated for thrombolysis or surgical clot removal."
      },
      pe: {
        ch: "ACT", state: "Embolism", tone: "alarm",
        title: "Proximal pulmonary embolism",
        text: "Evaluate for thrombolytic therapy or surgical removal of the clot. This is not needle decompression, which is the act for tension pneumothorax."
      },
      dis: {
        ch: "ACT", state: "Ascending aorta", tone: "alarm",
        title: "Ascending aortic dissection",
        text: "Dissection of the ascending aorta may require surgical intervention. The chapter says may, and it does not name thrombolysis or simple decompression as the treatment."
      }
    };

    let current = agents.ne;
    const svg = makeSvg("Monitor trace for the chosen agent or specific act");
    const status = h("span", { class: "mon-state" }, "NE first");
    const chName = h("span", { class: "mon-ch" }, "AGENT");
    const alarm = h("p", { class: "mon-alarm is-ok" });
    const vital = h("div", { class: "mon-vital" }, h("span", { class: "mon-ch" }, "PLAN"), h("b", {}, "NE"));

    function paint() {
      const tone = current.tone;
      chName.textContent = current.ch;
      status.textContent = current.state;
      status.className = "mon-state" + (tone === "alarm" ? " is-alarm" : tone === "warn" ? " is-warn" : "");
      vital.className = "mon-vital" + (tone === "alarm" ? " is-alarm" : tone === "warn" ? " is-warn" : "");
      const letter = vital.querySelector("b");
      if (letter) letter.textContent = current.ch === "ACT" ? "ACT" : "DRUG";
      alarm.className = "mon-alarm" + (tone === "alarm" ? " is-alarm" : tone === "ok" ? " is-ok" : "");
      paintWave(svg, tone === "alarm" ? 28 : tone === "warn" ? 18 : 14, tone === "alarm");
      say(alarm, current.title, current.text);
    }

    const agentBox = choices("Which agent question?", [
      { id: "ne", label: "Septic, first drip" },
      { id: "vp", label: "Septic, second drip" },
      { id: "da", label: "Dopamine first?" },
      { id: "dob", label: "Cardiogenic" },
      { id: "mix", label: "Mixed shock" },
      { id: "epi", label: "Epinephrine" }
    ], "ne", (id) => {
      current = agents[id];
      Array.prototype.forEach.call(causeRow.querySelectorAll("button"), (b) => b.setAttribute("aria-pressed", "false"));
      paint();
    });

    const causeRow = choices("Which specific cause?", [
      { id: "ana", label: "Anaphylaxis" },
      { id: "adr", label: "Adrenal crisis" },
      { id: "rhy", label: "Arrhythmia" },
      { id: "isc", label: "Ischemia" },
      { id: "valv", label: "Valve" },
      { id: "trau", label: "Trauma bleed" },
      { id: "gi", label: "GI bleed" },
      { id: "occ", label: "Occult bleed" },
      { id: "ptx", label: "Tension PTX" },
      { id: "pe", label: "Proximal PE" },
      { id: "dis", label: "Ascending dissection" }
    ], "", (id) => {
      current = acts[id];
      Array.prototype.forEach.call(agentBox.querySelectorAll("button"), (b) => b.setAttribute("aria-pressed", "false"));
      paint();
    });

    /* The cause group is built with current "" so none start pressed. Agent group starts on norepinephrine. */
    const screen = h("div", { class: "mon-screen" },
      h("div", { class: "mon-top" }, chName, status),
      svg,
      h("div", { class: "mon-vitals" }, vital),
      alarm
    );

    root.replaceChildren(
      h("div", { class: "w-grid" },
        h("div", {}, agentBox, causeRow, h("p", { class: "w-note" }, "One screen. The last button you press is the plan. Alarm red means the chapter rejects that first choice, or the cause needs an act that a vasopressor will not replace. Warning means read the limit (dose, “may,” or a second-line role).")),
        screen)
    );
    paint();
  })();
});
