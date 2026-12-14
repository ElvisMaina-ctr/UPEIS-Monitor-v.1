# UPEIS-Monitor-v.1

# UPEIS Monitor — Energy Records & Intelligence Engine

A local-first web application for tracking facility electricity expenditure (KSh), consumption (kWh), and prepaid meter balances—paired with a built-in **Energy Intelligence Engine** for forecasting, runway estimation, and anomaly detection.

## Core Capabilities

- **Portfolio Overview**: Live totals for recorded spending (KSh), measured consumption (kWh), and effective cost per kWh.
- **Energy Intelligence Engine (`intelligence.js`)**:
  - **Daily Burn Rate**: Calculates `kWh/day` and `KSh/day` velocity per meter.
  - **Prepaid Token Runway**: Estimates remaining days before meter depletion (`Remaining Balance ÷ Daily Burn`) with critical (`≤ 3 days`) and warning (`≤ 7 days`) alerts.
  - **30-Day Load & Spend Forecasts**: Projects upcoming monthly expenditure and kWh demand per facility and across the portfolio.
  - **Anomaly & Tariff Drift Detection**: Flags entries with `≥ 15%` tariff jumps (`KSh/kWh`) or `≥ 30%` consumption spikes above baseline.
  - **Visual Facility Charts**: Comparative horizontal bar charts for projected 30-day spend and daily kWh burn.
- **Records Management**: Search by facility name or date, filter by prepaid/postpaid billing type, and inspect remaining meter balances.
- **Data Portability & Reporting**:
  - **Export CSV**: Download spreadsheet-ready records including calculated `KSh/kWh` rates.
  - **Backup & Restore JSON**: Export or import full browser datasets across devices.
  - **Print / Save PDF**: Clean management report layout via browser print (`Ctrl + P` / `Cmd + P`).
  - **One-Click Demo Data**: Populate sample facility meters to test forecasts and alerts immediately.

## File Structure

```text
UPEIS-Monitor-v.1/
├── index.html         # Dashboard layout, summary cards, intelligence panel, and entry form
├── style.css          # Theme tokens, responsive grid, chart bars, and @media print rules
├── intelligence.js    # Time-series analytics, runway math, and anomaly detection engine
├── app.js             # UI rendering, search/filter, CSV/JSON handlers, and localStorage
├── README.md          # Project documentation
└── LICENSE            # MIT License
```

## Quick Start

1. Clone or download this repository.
2. Open **`index.html`** directly in any modern browser (Chrome, Edge, Firefox, or Safari).
3. Click **Load demo data** in the top bar to preview analytics right away, or log your own prepaid/postpaid entries under **Data entry**.

## Privacy & Storage

All records are stored locally in your browser via `localStorage` (`upeis_records_v1`). No external server or internet connection is required after loading the files. Use **Backup JSON** regularly to keep an offline copy of your records.
