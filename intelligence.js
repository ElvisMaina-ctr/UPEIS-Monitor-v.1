// intelligence.js — UPEIS Energy Intelligence Engine

const UPEISIntelligence = (() => {
  const MS_PER_DAY = 1000 * 60 * 60 * 24;

  function daysBetween(startStr, endStr) {
    if (!startStr || !endStr) return null;
    const start = new Date(`${startStr}T00:00:00`);
    const end = new Date(`${endStr}T00:00:00`);
    const diff = Math.round((end - start) / MS_PER_DAY);
    return diff >= 0 ? Math.max(1, diff) : null;
  }

  function unitRate(record) {
    return record.consumption > 0 ? record.amount / record.consumption : null;
  }

  function groupByFacility(records) {
    const map = new Map();
    const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));

    for (const r of sorted) {
      const name = (r.facility || 'Unnamed Facility').trim();
      const key = name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          key,
          facility: name,
          records: []
        });
      }
      map.get(key).records.push(r);
    }
    return Array.from(map.values());
  }

  function analyzeFacility(group) {
    const list = group.records;
    const latest = list[list.length - 1];

    let totalSpend = 0;
    let totalKwh = 0;
    let ratedSpend = 0;
    let activeDays = 0;

    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      totalSpend += r.amount;

      if (r.consumption > 0) {
        totalKwh += r.consumption;
        ratedSpend += r.amount;

        if (i > 0) {
          activeDays += daysBetween(list[i - 1].date, r.date) || 1;
        } else if (r.billingType === 'postpaid') {
          activeDays += 30;
        }
      }
    }

    const avgRate = totalKwh > 0 ? ratedSpend / totalKwh : null;
    const dailyBurnKwh = activeDays > 0 ? totalKwh / activeDays : null;
    const dailyBurnKsh = dailyBurnKwh && avgRate ? dailyBurnKwh * avgRate : null;

    // Prepaid Token Runway Calculation
    const hasBalance = Number.isFinite(latest.remainingBalance) && latest.remainingBalance >= 0;
    const latestBalance = latest.billingType === 'prepaid' && hasBalance ? latest.remainingBalance : null;
    const estimatedDaysRemaining =
      latestBalance !== null && dailyBurnKwh && dailyBurnKwh > 0
        ? Math.floor(latestBalance / dailyBurnKwh)
        : null;

    return {
      facility: group.facility,
      recordCount: list.length,
      latestType: latest.billingType,
      latestDate: latest.date,
      latestBalance,
      estimatedDaysRemaining,
      totalSpend,
      totalKwh,
      avgRate,
      dailyBurnKwh,
      dailyBurnKsh,
      projected30DayKwh: dailyBurnKwh ? dailyBurnKwh * 30 : null,
      projected30DaySpend: dailyBurnKsh ? dailyBurnKsh * 30 : null,
      records: list
    };
  }

  function detectAnomalies(facilities) {
    const alerts = [];

    for (const f of facilities) {
      const list = f.records;
      if (list.length < 2) continue;

      const latest = list[list.length - 1];
      const prior = list.slice(0, -1);

      // 1. Tariff Spike Check (>= 15% above baseline KSh/kWh)
      const priorRates = prior.map(unitRate).filter((v) => v !== null);
      const latestRate = unitRate(latest);
      if (priorRates.length > 0 && latestRate !== null) {
        const baselineRate = priorRates.reduce((a, b) => a + b, 0) / priorRates.length;
        const pctChange = ((latestRate - baselineRate) / baselineRate) * 100;

        if (pctChange >= 15) {
          alerts.push({
            severity: pctChange >= 30 ? 'critical' : 'warning',
            facility: f.facility,
            title: `Tariff jump (+${pctChange.toFixed(1)}%)`,
            detail: `Rate rose to KSh ${latestRate.toFixed(2)}/kWh vs baseline KSh ${baselineRate.toFixed(2)}/kWh.`
          });
        }
      }

      // 2. Consumption Spike Check (>= 30% above baseline kWh)
      const priorKwh = prior.map((r) => r.consumption).filter((v) => v > 0);
      if (priorKwh.length > 0 && latest.consumption > 0) {
        const baselineKwh = priorKwh.reduce((a, b) => a + b, 0) / priorKwh.length;
        const pctSpike = ((latest.consumption - baselineKwh) / baselineKwh) * 100;

        if (pctSpike >= 30) {
          alerts.push({
            severity: 'warning',
            facility: f.facility,
            title: `Consumption spike (+${pctSpike.toFixed(0)}%)`,
            detail: `Recorded ${latest.consumption.toFixed(1)} kWh vs normal ${baselineKwh.toFixed(1)} kWh average.`
          });
        }
      }
    }

    return alerts;
  }

  function analyze(records) {
    if (!Array.isArray(records) || records.length === 0) {
      return {
        hasData: false,
        portfolioRate: 0,
        projectedMonthlySpend: 0,
        projectedMonthlyKwh: 0,
        facilities: [],
        insights: [
          {
            severity: 'info',
            facility: 'System',
            title: 'Awaiting baseline data',
            detail: 'Add records with kWh consumption—or click "Load demo data" in the top bar—to see burn-rate forecasts and runway predictions.'
          }
        ]
      };
    }

    const facilities = groupByFacility(records).map(analyzeFacility);
    const insights = detectAnomalies(facilities);

    for (const f of facilities) {
      if (f.estimatedDaysRemaining !== null) {
        if (f.estimatedDaysRemaining <= 3) {
          insights.unshift({
            severity: 'critical',
            facility: f.facility,
            title: `Critical token balance (~${f.estimatedDaysRemaining} day${f.estimatedDaysRemaining === 1 ? '' : 's'} left)`,
            detail: `Remaining ${f.latestBalance.toFixed(1)} kWh is burning at ${f.dailyBurnKwh.toFixed(1)} kWh/day. Top up immediately.`
          });
        } else if (f.estimatedDaysRemaining <= 7) {
          insights.push({
            severity: 'warning',
            facility: f.facility,
            title: `Low token runway (~${f.estimatedDaysRemaining} days left)`,
            detail: `Remaining ${f.latestBalance.toFixed(1)} kWh at ${f.dailyBurnKwh.toFixed(1)} kWh/day burn rate.`
          });
        }
      } else if (f.dailyBurnKwh === null) {
        insights.push({
          severity: 'info',
          facility: f.facility,
          title: 'More data needed for burn forecast',
          detail: 'Log at least 2 entries with kWh values on different dates (or 1 postpaid bill) to project 30-day load.'
        });
      }
    }

    const ratedRecords = records.filter((r) => r.consumption > 0);
    const totalRatedSpend = ratedRecords.reduce((s, r) => s + r.amount, 0);
    const totalRatedKwh = ratedRecords.reduce((s, r) => s + r.consumption, 0);

    if (insights.length === 0) {
      insights.push({
        severity: 'good',
        facility: 'Portfolio',
        title: 'Tariffs, token balances, and load are healthy',
        detail: `No abnormal cost spikes or low-token alerts across ${facilities.length} facility meter(s).`
      });
    }

    return {
      hasData: true,
      portfolioRate: totalRatedKwh > 0 ? totalRatedSpend / totalRatedKwh : 0,
      projectedMonthlySpend: facilities.reduce((s, f) => s + (f.projected30DaySpend || 0), 0),
      projectedMonthlyKwh: facilities.reduce((s, f) => s + (f.projected30DayKwh || 0), 0),
      facilities,
      insights
    };
  }

  return { analyze };
})();


