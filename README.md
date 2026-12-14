# UPEIS-Monitor-v.1

# UPEIS Monitor — Electricity Records MVP

A lightweight, browser-based energy management prototype for tracking **prepaid electricity tokens** and **postpaid electricity bills** across facilities in Kenyan Shillings (KSh) and kilowatt-hours (kWh).

## Features

- **Summary Dashboard**: Automatically calculates total recorded spending (KSh), total measured consumption (kWh), and average cost per kWh.
- **Prepaid & Postpaid Support**: Log both prepaid token purchases (with optional kWh units) and postpaid monthly bills.
- **Local Persistence**: Saves all records directly in the browser using `localStorage`—no backend server or database setup required.
- **Record Management**: View entries in a clean table, delete individual records, or clear all stored data.
- **Responsive Design**: Adapts cleanly to desktop and mobile screens.

## Project Structure

### Single-File Prototype
```text
upeis-monitor/
├── index.html      # Complete app (HTML, CSS, and JavaScript in one file)
└── README.md       # Project documentation
```

*(If separated into modular files)*
```text
upeis-monitor/
├── index.html      # Page structure and layout
├── style.css       # Styling and responsive grid rules
├── app.js          # Form handling, calculations, and localStorage logic
└── README.md       # Project documentation
```

## Getting Started

1. Clone or download this folder to your computer.
2. Double-click **`index.html`** to open it in any modern web browser (Chrome, Edge, Firefox, or Safari).
3. Start adding prepaid or postpaid electricity entries under **Data entry**.

## Usage Notes

- **Average Cost per kWh**: Only entries where consumption (`kWh > 0`) is entered are included in the average cost calculation so token purchases without unit readings do not skew the rate.
- **Browser Storage**: Data is stored locally in the browser you use. Clearing browser site data or clicking **Clear all** will permanently remove saved records.

## Roadmap (Planned Enhancements)

- [ ] Export records to CSV / Excel
- [ ] Filter records by facility, date range, or billing type
- [ ] KPLC token number and meter number fields
- [ ] Monthly spending and consumption charts
