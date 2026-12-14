// app.js — UPEIS Monitor Controller

const STORAGE_KEY = 'upeis_records_v1';
let records = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');

const form = document.getElementById('entryForm');
const recordsBody = document.getElementById('recordsBody');
const totalSpendEl = document.getElementById('totalSpend');
const totalConsumptionEl = document.getElementById('totalConsumption');
const avgCostEl = document.getElementById('avgCost');
const searchInput = document.getElementById('searchFacility');
const filterSelect = document.getElementById('filterBillingType');
const recordsCountLabel = document.getElementById('recordsCountLabel');

document.getElementById('date').valueAsDate = new Date();

function money(val) {
  return `KSh ${(Number(val) || 0).toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function units(val) {
  return `${(Number(val) || 0).toLocaleString('en-KE', {
    maximumFractionDigits: 2
  })} kWh`;
}

function escapeHTML(str) {
  return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function renderOverview() {
  let totalSpend = 0;
  let totalConsumption = 0;
  let measuredSpend = 0;

  for (const r of records) {
    totalSpend += r.amount;
    if (r.consumption > 0) {
      totalConsumption += r.consumption;
      measuredSpend += r.amount;
    }
  }

  const avgCost = totalConsumption > 0 ? measuredSpend / totalConsumption : 0;

  totalSpendEl.textContent = money(totalSpend);
  totalConsumptionEl.textContent = units(totalConsumption);
  avgCostEl.textContent = money(avgCost);
}

function renderRecords() {
  const query = (searchInput?.value || '').trim().toLowerCase();
  const typeFilter = filterSelect?.value || 'all';

  const filtered = records
    .map((r, originalIndex) => ({ ...r, originalIndex }))
    .filter((r) => {
      const matchesType = typeFilter === 'all' || r.billingType === typeFilter;
      const matchesQuery =
        !query ||
        r.facility.toLowerCase().includes(query) ||
        r.date.toLowerCase().includes(query);
      return matchesType && matchesQuery;
    });

  if (recordsCountLabel) {
    recordsCountLabel.textContent =
      filtered.length === records.length
        ? `Showing ${records.length} record${records.length === 1 ? '' : 's'}`
        : `Showing ${filtered.length} of ${records.length} records`;
  }

  if (filtered.length === 0) {
    recordsBody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">
          ${records.length === 0 ? 'No electricity entries saved yet.' : 'No records match your search or filter.'}
        </td>
      </tr>`;
    return;
  }

  recordsBody.innerHTML = filtered
    .map(
      (r) => `
      <tr>
        <td>${escapeHTML(r.date)}</td>
        <td><span class="facility-name">${escapeHTML(r.facility)}</span></td>
        <td>
          <span class="type-pill ${escapeHTML(r.billingType)}">
            ${r.billingType === 'prepaid' ? 'Prepaid' : 'Postpaid'}
          </span>
        </td>
        <td>${r.consumption > 0 ? units(r.consumption) : '—'}</td>
        <td>${Number.isFinite(r.remainingBalance) ? units(r.remainingBalance) : '—'}</td>
        <td>${money(r.amount)}</td>
        <td>
          <button type="button" class="btn-secondary" onclick="deleteRecord(${r.originalIndex})">Delete</button>
        </td>
      </tr>`
    )
    .join('');
}

function renderChartsHTML(facilities) {
  const active = facilities.filter((f) => f.dailyBurnKwh > 0 || f.projected30DaySpend > 0);
  if (active.length === 0) return '';

  const maxSpend = Math.max(...active.map((f) => f.projected30DaySpend || 0), 1);
  const maxBurn = Math.max(...active.map((f) => f.dailyBurnKwh || 0), 1);

  const spendBars = active
    .map((f) => {
      const val = f.projected30DaySpend || 0;
      const pct = Math.max(4, Math.round((val / maxSpend) * 100));
      return `
        <div class="chart-row">
          <div class="chart-row-head">
            <span>${escapeHTML(f.facility)}</span>
            <strong>${money(val)}</strong>
          </div>
          <div class="chart-track">
            <div class="chart-fill blue-fill" style="width: ${pct}%"></div>
          </div>
        </div>`;
    })
    .join('');

  const burnBars = active
    .map((f) => {
      const val = f.dailyBurnKwh || 0;
      const pct = Math.max(4, Math.round((val / maxBurn) * 100));
      return `
        <div class="chart-row">
          <div class="chart-row-head">
            <span>${escapeHTML(f.facility)}</span>
            <strong>${units(val)}/day</strong>
          </div>
          <div class="chart-track">
            <div class="chart-fill green-fill" style="width: ${pct}%"></div>
          </div>
        </div>`;
    })
    .join('');

  return `
    <div class="intel-charts-grid">
      <div class="chart-card">
        <h4>Projected 30-Day Spend by Facility</h4>
        ${spendBars}
      </div>
      <div class="chart-card">
        <h4>Daily Energy Burn Rate (kWh / day)</h4>
        ${burnBars}
      </div>
    </div>`;
}

function renderIntelligence() {
  const container = document.getElementById('intelligencePanel');
  if (!container || typeof UPEISIntelligence === 'undefined') return;

  const report = UPEISIntelligence.analyze(records);

  const insightsHTML = report.insights
    .map(
      (item) => `
      <div class="insight-item insight-${escapeHTML(item.severity)}">
        <div class="insight-header">
          <strong>${escapeHTML(item.title)}</strong>
          <span class="insight-facility-tag">${escapeHTML(item.facility)}</span>
        </div>
        <p>${escapeHTML(item.detail)}</p>
      </div>`
    )
    .join('');

  const facilitiesHTML = report.facilities
    .map((f) => {
      let runwayHTML = '—';
      if (f.estimatedDaysRemaining !== null) {
        const cls =
          f.estimatedDaysRemaining <= 3
            ? 'low'
            : f.estimatedDaysRemaining <= 7
            ? 'warn'
            : '';
        runwayHTML = `<span class="runway-pill ${cls}">~${f.estimatedDaysRemaining} days</span>`;
      }

      return `
        <tr>
          <td>
            <span class="facility-name">${escapeHTML(f.facility)}</span>
            <span class="subtext">${f.recordCount} record(s) · Latest: ${escapeHTML(f.latestType)}</span>
          </td>
          <td>${f.avgRate ? `${money(f.avgRate)} / kWh` : '—'}</td>
          <td>${f.dailyBurnKwh ? `${units(f.dailyBurnKwh)} / day` : '—'}</td>
          <td>${runwayHTML}</td>
          <td>${f.projected30DaySpend ? money(f.projected30DaySpend) : '—'}</td>
        </tr>`;
    })
    .join('');

  container.innerHTML = `
    <div class="intel-summary">
      <div class="intel-metric">
        <small>Effective Portfolio Tariff</small>
        <h3>${report.portfolioRate > 0 ? `${money(report.portfolioRate)} / kWh` : '—'}</h3>
      </div>
      <div class="intel-metric">
        <small>Projected 30-Day Spend</small>
        <h3>${report.projectedMonthlySpend > 0 ? money(report.projectedMonthlySpend) : '—'}</h3>
      </div>
      <div class="intel-metric">
        <small>Projected 30-Day Load</small>
        <h3>${report.projectedMonthlyKwh > 0 ? units(report.projectedMonthlyKwh) : '—'}</h3>
      </div>
    </div>

    <div class="insights-list">${insightsHTML}</div>

    ${renderChartsHTML(report.facilities)}

    ${
      report.facilities.length
        ? `<div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Facility / Meter</th>
                  <th>Avg Tariff</th>
                  <th>Daily Burn</th>
                  <th>Token Runway</th>
                  <th>30-Day Forecast</th>
                </tr>
              </thead>
              <tbody>${facilitiesHTML}</tbody>
            </table>
          </div>`
        : ''
    }
  `;
}

function render() {
  renderOverview();
  renderIntelligence();
  renderRecords();
}

function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  render();
}

form.addEventListener('submit', (e) => {
  e.preventDefault();

  const facility = document.getElementById('facility').value.trim();
  const billingType = document.getElementById('billingType').value;
  const date = document.getElementById('date').value;
  const amount = parseFloat(document.getElementById('amount').value) || 0;
  const consumption = parseFloat(document.getElementById('consumption').value) || 0;
  const rawBalance = document.getElementById('remainingBalance').value.trim();
  const remainingBalance = rawBalance === '' ? null : parseFloat(rawBalance);

  if (!facility || !date || amount <= 0) return;

  records.unshift({
    id: Date.now(),
    facility,
    billingType,
    date,
    amount,
    consumption,
    remainingBalance: Number.isFinite(remainingBalance) ? remainingBalance : null
  });

  form.reset();
  document.getElementById('date').valueAsDate = new Date();
  saveAndRender();
});

window.deleteRecord = (index) => {
  records.splice(index, 1);
  saveAndRender();
};

document.getElementById('clearRecords').addEventListener('click', () => {
  if (records.length && confirm('Clear all saved electricity records?')) {
    records = [];
    saveAndRender();
  }
});

searchInput.addEventListener('input', renderRecords);
filterSelect.addEventListener('change', renderRecords);

// Load Realistic Demo Data
document.getElementById('loadDemoBtn').addEventListener('click', () => {
  if (records.length > 0 && !confirm('Replace current records with demo data?')) {
    return;
  }

  const daysAgo = (n) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  };

  records = [
    {
      id: 101,
      facility: 'Block A Main Meter',
      billingType: 'prepaid',
      date: daysAgo(1),
      amount: 4500,
      consumption: 155,
      remainingBalance: 24.5
    },
    {
