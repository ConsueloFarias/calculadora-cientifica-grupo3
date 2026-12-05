(() => {
  const exprEl = document.getElementById("expr");
  const resultEl = document.getElementById("result");
  const listEl = document.getElementById("history-list");
  const emptyEl = document.getElementById("history-empty");
  const HISTORY_KEY = "calc-history";

  let angleMode = "deg";
  let ans = 0;
  let history = load();
  let previewTimer = null;
  let justEvaluated = false;

  function load() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
  }
  function save() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 50))); } catch {}
  }

  function format(n) {
    if (Number.isInteger(n) && Math.abs(n) < 1e15) return n.toLocaleString("es", { maximumFractionDigits: 0 });
    if (Math.abs(n) >= 1e15 || (Math.abs(n) < 1e-6 && n !== 0)) return n.toExponential(8).replace(/\.?0+e/, "e");
    return n.toLocaleString("es", { maximumFractionDigits: 10 });
  }

  async function callApi(expression) {
    const res = await fetch("/api/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expression, angle_mode: angleMode, ans }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Error en el cálculo");
    return data.result;
  }

  function showResult(text, kind) {
    resultEl.textContent = text;
    resultEl.classList.toggle("is-error", kind === "error");
    resultEl.classList.toggle("is-preview", kind === "preview");
  }

  async function equals() {
    clearTimeout(previewTimer);
    const expression = exprEl.value.trim();
    if (!expression) return;
    try {
      const result = await callApi(expression);
      ans = result;
      showResult(format(result));
      updateAngle(expression, result);
      history.unshift({ expression, result, angleMode });
      save();
      renderHistory();
      justEvaluated = true;
    } catch (err) {
      showResult(err.message, "error");
    }
  }

  // Vista previa en vivo mientras se escribe (sin errores ruidosos)
  function schedulePreview() {
    clearTimeout(previewTimer);
    const expression = exprEl.value.trim();
    if (!expression) { showResult("0"); return; }
    previewTimer = setTimeout(async () => {
      try {
        const result = await callApi(expression);
        if (!justEvaluated && exprEl.value.trim() === expression) {
          showResult(format(result), "preview");
          updateAngle(expression, result);
        }
      } catch { /* expresión incompleta: se ignora */ }
    }, 250);
  }

  function insert(text) {
    // Tras "=", un número empieza un cálculo nuevo; un operador continúa con Ans
    if (justEvaluated) {
      const startsNew = /^[0-9.(a-z]/i.test(text);
      exprEl.value = startsNew ? "" : "ans";
      exprEl.setSelectionRange(exprEl.value.length, exprEl.value.length);
      justEvaluated = false;
    }
    const start = exprEl.selectionStart ?? exprEl.value.length;
    const end = exprEl.selectionEnd ?? exprEl.value.length;
    exprEl.value = exprEl.value.slice(0, start) + text + exprEl.value.slice(end);
    const pos = start + text.length;
    exprEl.setSelectionRange(pos, pos);
    exprEl.focus();
    schedulePreview();
  }

  function backspace() {
    justEvaluated = false;
    const start = exprEl.selectionStart ?? exprEl.value.length;
    const end = exprEl.selectionEnd ?? exprEl.value.length;
    if (start !== end) {
      exprEl.value = exprEl.value.slice(0, start) + exprEl.value.slice(end);
      exprEl.setSelectionRange(start, start);
    } else if (start > 0) {
      exprEl.value = exprEl.value.slice(0, start - 1) + exprEl.value.slice(start);
      exprEl.setSelectionRange(start - 1, start - 1);
    }
    exprEl.focus();
    schedulePreview();
  }

  function clearAll() {
    exprEl.value = "";
    justEvaluated = false;
    showResult("0");
    exprEl.focus();
  }

  // ---- Gráfica de torta del ángulo ----
  const sliceEl = document.getElementById("angle-slice");
  const pieEl = document.getElementById("angle-pie");
  const angleOut = {
    deg: document.getElementById("angle-deg"),
    rad: document.getElementById("angle-rad"),
    pi: document.getElementById("angle-pi"),
    pct: document.getElementById("angle-pct"),
    note: document.getElementById("angle-note"),
  };

  // Argumento de la primera función trigonométrica directa: "sin(30)+1" -> "30"
  function trigArgument(expression) {
    const m = /\b(sin|cos|tan)\s*\(/.exec(expression);
    if (!m) return null;
    let depth = 1;
    const start = m.index + m[0].length;
    for (let i = start; i < expression.length; i++) {
      if (expression[i] === "(") depth++;
      else if (expression[i] === ")" && --depth === 0) return { fn: m[1], arg: expression.slice(start, i) };
    }
    return { fn: m[1], arg: expression.slice(start) };
  }

  // Fracción "bonita" de π: 0,5236 -> "π/6"
  function piFraction(rad) {
    const ratio = rad / Math.PI;
    for (let den = 1; den <= 12; den++) {
      const num = Math.round(ratio * den);
      if (Math.abs(ratio * den - num) < 1e-9) {
        if (num === 0) return "0";
        const n = Math.abs(num) === 1 ? "π" : `${Math.abs(num)}π`;
        return `${num < 0 ? "−" : ""}${n}${den === 1 ? "" : "/" + den}`;
      }
    }
    return `${format(+ratio.toFixed(4))}π`;
  }

  function slicePath(deg) {
    const cx = 60, cy = 60, r = 52;
    if (deg >= 359.999) return `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
    if (deg <= 0.0001) return "";
    // Sentido matemático: desde el eje +x, antihorario
    const a = (deg * Math.PI) / 180;
    const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a);
    return `M ${cx} ${cy} L ${cx + r} ${cy} A ${r} ${r} 0 ${deg > 180 ? 1 : 0} 0 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
  }

  async function updateAngle(expression, result) {
    let value = result;
    let note;
    const trig = trigArgument(expression);
    if (trig) {
      try { value = await callApi(trig.arg); } catch { return; }
      note = `Ángulo usado en ${trig.fn}(${trig.arg}).`;
    } else if (/\ba(sin|cos|tan)\s*\(/.test(expression)) {
      note = "Ángulo obtenido de la función inversa.";
    } else {
      note = `Resultado interpretado como ángulo en ${angleMode === "deg" ? "grados" : "radianes"}.`;
    }
    const deg = angleMode === "deg" ? value : (value * 180) / Math.PI;
    const rad = angleMode === "rad" ? value : (value * Math.PI) / 180;
    const turns = Math.floor(Math.abs(deg) / 360);
    let rest = Math.abs(deg) % 360;
    if (rest < 1e-9 && turns > 0) rest = 360;
    sliceEl.setAttribute("d", slicePath(rest));
    sliceEl.setAttribute("transform", deg < 0 ? "matrix(1 0 0 -1 0 120)" : "");
    pieEl.setAttribute("aria-label", `Ángulo de ${format(+deg.toFixed(4))} grados`);
    angleOut.deg.textContent = `${format(+deg.toFixed(4))}°`;
    angleOut.rad.textContent = format(+rad.toFixed(4));
    angleOut.pi.textContent = piFraction(rad);
    angleOut.pct.textContent = `${format(+((Math.abs(deg) / 360) * 100).toFixed(1))} %`;
    if (turns > 1 || (turns === 1 && rest !== 360)) note += ` Da ${turns} vuelta${turns > 1 ? "s" : ""} completa${turns > 1 ? "s" : ""}.`;
    if (deg < 0) note += " Negativo: se dibuja en sentido horario.";
    angleOut.note.textContent = note;
  }

  function renderHistory() {
    listEl.innerHTML = "";
    emptyEl.hidden = history.length > 0;
    for (const item of history) {
      const li = document.createElement("li");
      li.className = "history__item";
      li.tabIndex = 0;
      const e = document.createElement("div");
      e.className = "h-expr";
      e.textContent = `${item.expression}  (${item.angleMode.toUpperCase()})`;
      const r = document.createElement("div");
      r.className = "h-res";
      r.textContent = `= ${format(item.result)}`;
      li.append(e, r);
      const reuse = () => { exprEl.value = item.expression; justEvaluated = false; schedulePreview(); exprEl.focus(); };
      li.addEventListener("click", reuse);
      li.addEventListener("keydown", (ev) => { if (ev.key === "Enter") reuse(); });
      listEl.appendChild(li);
    }
  }

  document.querySelector(".keys").addEventListener("click", (ev) => {
    const btn = ev.target.closest("button");
    if (!btn) return;
    if (btn.dataset.insert !== undefined) insert(btn.dataset.insert);
    else if (btn.dataset.action === "equals") equals();
    else if (btn.dataset.action === "back") backspace();
    else if (btn.dataset.action === "clear") clearAll();
  });

  document.querySelectorAll("[data-angle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      angleMode = btn.dataset.angle;
      document.querySelectorAll("[data-angle]").forEach((b) => b.classList.toggle("is-active", b === btn));
      schedulePreview();
    });
  });

  exprEl.addEventListener("input", () => { justEvaluated = false; schedulePreview(); });
  exprEl.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") { ev.preventDefault(); equals(); }
    else if (ev.key === "Escape") { ev.preventDefault(); clearAll(); }
  });

  document.getElementById("clear-history").addEventListener("click", () => {
    history = [];
    save();
    renderHistory();
  });

  renderHistory();
  exprEl.focus();
})();
