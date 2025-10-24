// Calculator with precise arithmetic and history
(function () {
  const valueEl = document.getElementById('value');
  const exprEl = document.getElementById('expr');
  const historyList = document.getElementById('historyList');
  const clearHistoryBtn = document.getElementById('clearHistory');

  let current = '0';
  let previous = null; // number
  let operator = null; // '+', '-', '*', '/'
  let justComputed = false;
  let lastOperator = null; // repeated equals support
  let lastOperand = null;  // number used for repeat

  // Use significant-digit rounding to reduce floating errors
  function precise(n) {
    if (!isFinite(n)) return n; // handle divide by zero gracefully
    return Number(Number(n).toPrecision(12));
  }

  function format(nStr) {
    const n = Number(nStr);
    if (!isFinite(n)) return 'Error';
    // Big number formatting with trimming
    let out = String(n);
    if (Math.abs(n) < 1e12) {
      out = n.toString();
      if (out.includes('e')) out = n.toFixed(8);
      // remove trailing zeros on decimals
      if (out.includes('.')) out = out.replace(/\.0+$/,'').replace(/(\.\d*?)0+$/,'$1');
    } else {
      out = n.toExponential(6);
    }
    return out;
  }

  function render() {
    valueEl.textContent = format(current);
    const opSymbol = operatorToSymbol(operator);
    exprEl.textContent = operator && previous !== null ? `${format(previous)} ${opSymbol}` : '';
  }

  function operatorToSymbol(op) {
    switch (op) {
      case '+': return '+';
      case '-': return '−';
      case '*': return '×';
      case '/': return '÷';
      default: return '';
    }
  }

  function inputDigit(d) {
    if (justComputed && operator === null) {
      // start fresh after equals
      current = String(d);
      justComputed = false;
      return render();
    }
    if (current === '0') current = String(d);
    else current += String(d);
    render();
  }

  function inputDot() {
    if (justComputed && operator === null) {
      current = '0.';
      justComputed = false;
      return render();
    }
    if (!current.includes('.')) current += '.';
    render();
  }

  function clearAll() {
    current = '0'; previous = null; operator = null; justComputed = false; lastOperator = null; lastOperand = null;
    render();
  }

  function toggleSign() { current = String(precise(-Number(current))); render(); }

  function percent() {
    current = String(precise(Number(current) / 100));
    render();
  }

  function setOperator(op) {
    if (operator && !justComputed) {
      // chain operations if user types another operator
      equals(false); // compute without logging
    }
    previous = Number(current);
    operator = op;
    justComputed = false;
    render();
  }

  function equals(log = true) {
    if (operator === null) {
      // Repeat last operation if available (2 + 3 = = -> 8)
      if (lastOperator !== null && lastOperand !== null) {
        const a = Number(current);
        const res = compute(a, lastOperand, lastOperator);
        finalizeEquals(a, lastOperand, lastOperator, res, log);
      }
      return render();
    }

    const a = previous !== null ? previous : 0;
    const b = Number(current);
    const res = compute(a, b, operator);
    finalizeEquals(a, b, operator, res, log);
    render();
  }

  function finalizeEquals(a, b, op, res, log) {
    const rounded = precise(res);
    current = String(rounded);
    previous = rounded;
    justComputed = true;
    lastOperator = op;
    lastOperand = b;
    operator = null;
    if (log) addHistory(`${format(a)} ${operatorToSymbol(op)} ${format(b)}`, format(rounded));
  }

  function compute(a, b, op) {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return b === 0 ? Infinity : a / b;
      default: return b;
    }
  }

  // History handling
  let history = [];

  function loadHistory() {
    try {
      const raw = localStorage.getItem('calc_history');
      history = raw ? JSON.parse(raw) : [];
    } catch { history = []; }
    renderHistory();
  }

  function saveHistory() {
    try { localStorage.setItem('calc_history', JSON.stringify(history)); } catch {}
  }

  function addHistory(expression, result) {
    const item = {
      expression,
      result,
      ts: new Date().toLocaleString()
    };
    history.unshift(item);
    if (history.length > 200) history.pop();
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    historyList.innerHTML = '';
    for (const h of history) {
      const li = document.createElement('li');
      const expr = document.createElement('div');
      expr.className = 'expr';
      expr.textContent = `${h.expression} =`;
      const res = document.createElement('div');
      res.className = 'result';
      res.textContent = h.result;
      const time = document.createElement('div');
      time.className = 'time';
      time.style.fontSize = '11px';
      time.style.color = '#9ca3af';
      time.textContent = h.ts;
      li.appendChild(expr);
      li.appendChild(res);
      li.appendChild(time);
      historyList.appendChild(li);
    }
  }

  function clearHistory() { history = []; saveHistory(); renderHistory(); }

  // Wire up buttons
  document.querySelectorAll('.btn-num').forEach(btn => {
    const num = btn.dataset.num;
    const act = btn.dataset.action;
    btn.addEventListener('click', () => {
      if (act === 'dot') inputDot();
      else inputDigit(Number(num));
    });
  });

  document.querySelectorAll('.btn-op').forEach(btn => {
    btn.addEventListener('click', () => setOperator(btn.dataset.op));
  });

  document.querySelectorAll('.btn-fn').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      if (action === 'clear') return clearAll();
      if (action === 'sign') return toggleSign();
      if (action === 'percent') return percent();
    });
  });

  document.querySelector('[data-action="equals"]').addEventListener('click', () => equals(true));

  clearHistoryBtn.addEventListener('click', clearHistory);

  // Keyboard support
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (/^[0-9]$/.test(k)) { e.preventDefault(); inputDigit(Number(k)); }
    else if (k === '.') { e.preventDefault(); inputDot(); }
    else if (k === 'Enter' || k === '=') { e.preventDefault(); equals(true); }
    else if (k === '+') setOperator('+');
    else if (k === '-') setOperator('-');
    else if (k === '*') setOperator('*');
    else if (k === '/') setOperator('/');
    else if (k === 'Escape') clearAll();
    else if (k === '%') percent();
    else if (k === '_') toggleSign();
  });

  // Init
  loadHistory();
  render();
})();