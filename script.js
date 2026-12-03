// Expense Tracker - plain JavaScript, data stored in the browser (localStorage)

const CATS = ['Food', 'Travel', 'Shopping', 'Bills', 'Study', 'Fun', 'Other'];
const MODES = ['UPI', 'Card', 'Netbanking', 'Cash'];
const MODE_COLORS = ['primary', 'success', 'warning', 'info'];
const STORAGE_KEY = 'expense-tracker:v1';

let state = { items: [], budget: 0 };

// ---------- Storage ----------
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.items)) {
      state.items = saved.items;
      state.budget = Number(saved.budget) || 0;
    }
  } catch (e) { /* start fresh */ }
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { }
}

// ---------- Helpers ----------
const $ = (id) => document.getElementById(id);

function inr(n) {
  return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function todayStr() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function esc(s) {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

function fillSelect(el, values, firstLabel) {
  el.innerHTML = (firstLabel ? `<option value="">${firstLabel}</option>` : '') +
    values.map((v) => `<option>${v}</option>`).join('');
}

function sumBy(items, key, list) {
  const out = {};
  list.forEach((k) => (out[k] = 0));
  items.forEach((i) => (out[i[key]] = (out[i[key]] || 0) + i.amount));
  return out;
}

function monthItems() {
  const m = $('month').value;
  return state.items.filter((i) => i.date.slice(0, 7) === m);
}

// ---------- Rendering ----------
function render() {
  const items = monthItems();
  const total = items.reduce((s, i) => s + i.amount, 0);

  // Summary
  const m = $('month').value;
  $('monthLabel').textContent = m
    ? 'Spent in ' + new Date(m + '-01T00:00:00').toLocaleString('en-IN', { month: 'long', year: 'numeric' })
    : 'Spent this month';
  $('total').textContent = inr(total);
  $('countText').textContent = items.length + (items.length === 1 ? ' expense' : ' expenses');

  // Budget bar
  const bar = $('budgetBar');
  if (state.budget > 0) {
    bar.style.width = Math.min(100, (total / state.budget) * 100) + '%';
    const over = total > state.budget;
    bar.className = 'progress-bar ' + (over ? 'bg-danger' : 'bg-primary');
    $('budgetText').innerHTML = over
      ? `<strong>${inr(total - state.budget)}</strong> over your ${inr(state.budget)} budget`
      : `<strong>${inr(state.budget - total)}</strong> left of ${inr(state.budget)}`;
  } else {
    bar.style.width = '0%';
    $('budgetText').textContent = 'Set a monthly budget to track your limit.';
  }

  renderBreakdown(items, total);
  renderList(items);
}

function renderBreakdown(items, total) {
  if (total <= 0) {
    $('modes').innerHTML = '<p class="text-body-secondary mb-0">Nothing to show yet. Add an expense to see your split by payment method and category.</p>';
    $('cats').innerHTML = '';
    return;
  }

  const byMode = sumBy(items, 'mode', MODES);
  $('modes').innerHTML =
    '<div class="progress-stacked">' +
    MODES.map((k, i) => byMode[k]
      ? `<div class="progress" style="width:${(byMode[k] / total) * 100}%"><div class="progress-bar bg-${MODE_COLORS[i]}" style="width:100%"></div></div>`
      : '').join('') +
    '</div>' +
    '<div class="legend">' +
    MODES.map((k, i) => `<span><span class="dot bg-${MODE_COLORS[i]}"></span>${k} <strong>${inr(byMode[k])}</strong></span>`).join('') +
    '</div>';

  const byCat = sumBy(items, 'cat', CATS);
  const max = Math.max(...CATS.map((k) => byCat[k]));
  $('cats').innerHTML = CATS
    .filter((k) => byCat[k] > 0)
    .sort((a, b) => byCat[b] - byCat[a])
    .map((k) => `
      <div class="cat-row">
        <span>${k}</span>
        <div class="progress"><div class="progress-bar bg-primary" style="width:${(byCat[k] / max) * 100}%"></div></div>
        <span>${inr(byCat[k])}</span>
      </div>`).join('');
}

function renderList(items) {
  const filter = $('fcat').value;
  const shown = items
    .filter((i) => !filter || i.cat === filter)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));

  if (!shown.length) {
    $('list').innerHTML = `<div class="text-body-secondary py-2">${
      items.length ? 'No expenses in this category.' : 'No expenses this month. Add your first one above.'}</div>`;
    return;
  }

  $('list').innerHTML = shown.map((i) => {
    const d = new Date(i.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    return `
      <div class="list-group-item d-flex align-items-center gap-3 px-0">
        <div class="flex-grow-1">
          <div class="fw-medium">${esc(i.note || i.cat)}</div>
          <div class="small text-body-secondary">${esc(i.cat)} · ${esc(i.mode)} · ${d}</div>
        </div>
        <div class="amount">${inr(i.amount)}</div>
        <button class="btn btn-sm btn-outline-danger" data-id="${i.id}" aria-label="Delete expense">Delete</button>
      </div>`;
  }).join('');
}

// ---------- Events ----------
$('addForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = parseFloat($('amount').value);
  if (!(amount > 0) || !$('date').value) return;

  state.items.push({
    id: Date.now() + Math.random(),
    amount: Math.round(amount * 100) / 100,
    cat: $('cat').value,
    mode: $('mode').value,
    date: $('date').value,
    note: $('note').value.trim(),
  });
  save();

  $('month').value = $('date').value.slice(0, 7);
  $('amount').value = '';
  $('note').value = '';
  $('amount').focus();
  render();
});

$('list').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-id]');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  state.items = state.items.filter((i) => i.id !== id);
  save();
  render();
});

$('month').addEventListener('change', render);
$('fcat').addEventListener('change', render);
$('budget').addEventListener('input', function () {
  state.budget = Math.max(0, parseFloat(this.value) || 0);
  save();
  render();
});

// ---------- Light/dark mode follows the device ----------
const dark = window.matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  document.documentElement.setAttribute('data-bs-theme', dark.matches ? 'dark' : 'light');
}
dark.addEventListener('change', applyTheme);
applyTheme();

// ---------- Start ----------
load();
fillSelect($('cat'), CATS);
fillSelect($('mode'), MODES);
fillSelect($('fcat'), CATS, 'All categories');
$('date').value = todayStr();
$('month').value = todayStr().slice(0, 7);
$('budget').value = state.budget || '';
render();
