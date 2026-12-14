
const STORAGE_KEY = 'upeis_electricity_records_v1';
const form = document.getElementById('electricityForm');
const billingTypeInput = document.getElementById('billingType');
const prepaidFields = document.getElementById('prepaidFields');
const postpaidFields = document.getElementById('postpaidFields');
const dateLabel = document.getElementById('dateLabel');
const formMessage = document.getElementById('formMessage');
const recordsBody = document.getElementById('recordsBody');
const recordFilter = document.getElementById('recordFilter');

let records = loadRecords();

function loadRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.error('Could not read saved UPEIS records:', error);
    return [];
  }
}

function saveRecords() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    return true;
  } catch (error) {
    console.error('Could not save UPEIS records:', error);
    showMessage('Could not save. Check your browser storage settings.', true);
    return false;
  }
}

function showMessage(message, isError = false) {
  formMessage.textContent = message;
  formMessage.classList.toggle('error', isError);
}

function setBillingType(type) {
  billingTypeInput.value = type;
  const isPrepaid = type === 'prepaid';

  prepaidFields.classList.toggle('hidden', !isPrepaid);
  postpaidFields.classList.toggle('hidden', isPrepaid);

  prepaidFields.setAttribute('aria-hidden', String(!isPrepaid));
  postpaidFields.setAttribute('aria-hidden', String(isPrepaid));

  dateLabel.innerHTML = isPrepaid
    ? 'Token purchase date <span class="required">*</span>'
    : 'Record date <span class="required">*</span>';

  document.querySelectorAll('.type-button').forEach((button) => {
    const selected = button.dataset.type === type;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });

  showMessage('');
}

document.querySelectorAll('.type-button').forEach((button) => {
  button.addEventListener('click', () => setBillingType(button.dataset.type));
});

function valueOf(id) {
  return document.getElementById(id).value.trim();
}

function numberOf(id) {
  const raw = valueOf(id);
  return raw === '' ? null : Number(raw);
}

function validPositive(value) {
  return Number.isFinite(value) && value > 0;
}

function validNonNegative(value) {
  return Number.isFinite(value) && value >= 0;
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  showMessage('');

  const type = billingTypeInput.value;
  const facilityName = valueOf('facilityName');
  const facilityType = valueOf('facilityType');
  const recordDate = valueOf('recordDate');
  const meterReference = valueOf('meterReference');

  if (!facilityName || !recordDate) {
    showMessage('Please enter the facility name and date.', true);
    return;
  }

  let record;

  if (type === 'prepaid') {
    const amount = numberOf('prepaidAmount');
    const unitsPurchased = numberOf('unitsPurchased');
    const previousBalance = numberOf('previousBalance');
    const currentBalance = numberOf('currentBalance');

    if (!validPositive(amount) || !validPositive(unitsPurchased)) {
      showMessage(
        'Enter a valid amount paid and units purchased. Both must be greater than zero.',
        true
      );
      return;
    }

    if (
      (previousBalance !== null && !validNonNegative(previousBalance)) ||
      (currentBalance !== null && !validNonNegative(currentBalance))
    ) {
      showMessage('Meter balances cannot be negative.', true);
      return;
    }

    if ((previousBalance === null) !== (currentBalance === null)) {
      showMessage(
        'Enter both previous and current balances to calculate consumption, or leave both blank.',
        true
      );
      return;
    }

    let unitsConsumed = null;

    if (previousBalance !== null && currentBalance !== null) {
      unitsConsumed = previousBalance + unitsPurchased - currentBalance;

      if (unitsConsumed < -0.001) {
        showMessage(
          'These balances imply negative consumption. Check the readings and token units.',
          true
        );
        return;
      }

      unitsConsumed = Math.max(0, unitsConsumed);
    }

    record = {
      id: makeId(),
      type,
      facilityName,
      facilityType,
      date: recordDate,
      meterReference,
      amount,
      unitsPurchased,
      previousBalance,
      currentBalance,
      unitsConsumed,
      periodStart: null,
      periodEnd: null,
      billReference: ''
    };

  } else {
    const periodStart = valueOf('periodStart');
    const periodEnd = valueOf('periodEnd');
    const unitsConsumed = numberOf('postpaidUnits');
    const amount = numberOf('postpaidAmount');
    const billReference = valueOf('billReference');

    if (
      !periodStart ||
      !periodEnd ||
      !validPositive(unitsConsumed) ||
      !validPositive(amount)
    ) {
      showMessage(
        'Enter the billing period, units consumed and bill amount. Values must be greater than zero.',
        true
      );
      return;
    }

    if (periodEnd < periodStart) {
      showMessage(
        'Billing period end must be on or after the start date.',
        true
      );
      return;
    }

    record = {
      id: makeId(),
      type,
      facilityName,
      facilityType,
      date: recordDate,
      meterReference,
      amount,
      unitsPurchased: null,
      previousBalance: null,
      currentBalance: null,
      unitsConsumed,
      periodStart,
      periodEnd,
      billReference
    };
  }

  records.unshift(record);

  if (!saveRecords()) {
    records.shift();
    return;
  }

  render();
  form.reset();

  document.getElementById('recordDate').value =
    new Date().toISOString().slice(0, 10);

  setBillingType('prepaid');
  showMessage('Electricity record saved successfully.');
});

function money(value) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 2
  }).format(value || 0);
}

function units(value) {
  return `${new Intl.NumberFormat('en-KE', {
    maximumFractionDigits: 3
  }).format(value || 0)} kWh`;
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[character]));
}

function formatDate(date) {
  if (!date) return '—';

  const parsed = new Date(`${date}T00:00:00`);

  return Number.isNaN(parsed.getTime())
    ? escapeHTML(date)
    : parsed.toLocaleDateString('en-KE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
}

function renderStats() {
  const totalSpend = records.reduce(
    (sum, record) => sum + (Number(record.amount) || 0), 0
  );

  const totalConsumption = records.reduce(
    (sum, record) => sum + (Number(record.unitsConsumed) || 0), 0
  );

  const totalPurchased = records.reduce(
    (sum, record) => sum + (Number(record.unitsPurchased) || 0), 0
  );

  document.getElementById('totalSpend').textContent = money(totalSpend);
  document.getElementById('totalConsumption').textContent = units(totalConsumption);
  document.getElementById('totalPurchased').textContent = units(totalPurchased);
  document.getElementById('entryCount').textContent =
    records.length.toLocaleString('en-KE');
}

function renderRecords() {
  const filter = recordFilter.value;

  const visibleRecords = records.filter(
    (record) => filter === 'all' || record.type === filter
  );

  if (!visibleRecords.length) {
    recordsBody.innerHTML = `
      <tr class="empty-row">
        <td colspan="6">
          <div class="empty-state">
            <span>▤</span>
            <strong>No electricity records yet</strong>
            <small>Saved entries matching this filter will appear here.</small>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  recordsBody.innerHTML = visibleRecords.map((record) => {
    const period = record.type === 'postpaid'
      ? `${formatDate(record.periodStart)} – ${formatDate(record.periodEnd)}`
      : formatDate(record.date);

    const unitText = record.type === 'postpaid'
      ? units(record.unitsConsumed)
      : `${units(record.unitsPurchased)} purchased
        ${record.unitsConsumed !== null
          ? `<span class="subtext">${units(record.unitsConsumed)} estimated consumed</span>`
          : '<span class="subtext">Consumption not measured</span>'}`;

    const reference = record.meterReference
      ? `<span class="subtext">${escapeHTML(record.meterReference)}</span>`
      : '';

    const facility = `
      <span class="facility-name">${escapeHTML(record.facilityName)}</span>
      <span class="subtext">${escapeHTML(record.facilityType)}</span>
      ${reference}
    `;

    const typePill = `
      <span class="type-pill ${record.type}">
        ${record.type === 'prepaid' ? 'Prepaid / CIU' : 'Postpaid / Bill'}
      </span>
    `;

    return `
      <tr>
        <td>${period}</td>
        <td>${facility}</td>
        <td>${typePill}</td>
        <td>${unitText}</td>
        <td><strong>${money(record.amount)}</strong></td>
        <td>
          <button
            type="button"
            class="delete-button"
            data-delete="${escapeHTML(record.id)}"
            aria-label="Delete record for ${escapeHTML(record.facilityName)}"
          >
            Delete
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function render() {
  renderStats();
  renderRecords();
}

recordsBody.addEventListener('click', (event) => {
  const button = event.target.closest('[data-delete]');
  if (!button) return;

  const id = button.dataset.delete;
  const record = records.find((item) => item.id === id);

  if (
    !record ||
    !window.confirm(`Delete the electricity record for ${record.facilityName}?`)
  ) {
    return;
  }

  const previousRecords = records;
  records = records.filter((item) => item.id !== id);

  if (!saveRecords()) {
    records = previousRecords;
  }

  render();
});

recordFilter.addEventListener('change', renderRecords);

document.getElementById('recordDate').value =
  new Date().toISOString().slice(0, 10);

setBillingType('prepaid');
render();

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
      </div>
    `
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
            <span class="facility-name">${escapeHTML(f.facilityName)}</span>
            <span class="subtext">${escapeHTML(f.facilityType)} · Meter: ${escapeHTML(f.meterReference)}</span>
          </td>
          <td>${f.avgRate ? `${money(f.avgRate)} / kWh` : '—'}</td>
          <td>${f.dailyBurnKwh ? `${units(f.dailyBurnKwh)} / day` : '—'}</td>
          <td>${runwayHTML}</td>
          <td>${f.projected30DaySpend ? money(f.projected30DaySpend) : '—'}</td>
        </tr>
      `;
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


