// Standalone demo figures created for this site.
export const scenario = Object.freeze({
  monthlyIncome: 18400,
  equity: 536000,
  bonds: 328000,
  cash: 174000,
  debt: 112000,
  startingAge: 39,
  horizon: 90,
  realReturn: 0.032,
});

export const netWorth = scenario.equity + scenario.bonds + scenario.cash - scenario.debt;

export const netWorthHistory = [
  ['2025-07', 825000], ['2025-08', 843000], ['2025-09', 831000],
  ['2025-10', 852000], ['2025-11', 871000], ['2025-12', 866000],
  ['2026-01', 881000], ['2026-02', 893000], ['2026-03', 884000],
  ['2026-04', 904000], ['2026-05', 916000], ['2026-06', netWorth],
];

export function projectRetirement(monthlyExpenses, retirementAge) {
  const points = [{ age: scenario.startingAge, balance: netWorth }];
  let balance = netWorth;
  let firstShortfall = null;
  for (let age = scenario.startingAge + 1; age <= scenario.horizon; age += 1) {
    const monthlyIncome = age - 1 < retirementAge ? scenario.monthlyIncome : 0;
    const closingBalance = balance * (1 + scenario.realReturn) + 12 * (monthlyIncome - monthlyExpenses);
    if (closingBalance < 0 && firstShortfall === null) firstShortfall = age;
    balance = Math.max(0, closingBalance);
    points.push({ age, balance });
  }
  return { points, firstShortfall, finalBalance: balance };
}

const marketScenarios = {
  market: { equityLoss: 0.24, bondLoss: 0.04, detail: '模拟股票下跌 24%、债券下跌 4%，现金余额固定。' },
  rates: { equityLoss: 0.05, bondLoss: 0.09, detail: '模拟利率快速上行时股票下跌 5%、债券下跌 9%，现金余额固定。' },
};

export function evaluateStress(key, monthlyExpenses) {
  if (key === 'income') {
    const loss = 6 * monthlyExpenses;
    return { loss, balance: netWorth - loss, detail: '假设连续 6 个月没有收入，期间开支由储备支付。' };
  }
  const { equityLoss, bondLoss, detail } = marketScenarios[key];
  const loss = Math.round(scenario.equity * equityLoss + scenario.bonds * bondLoss);
  return { loss, balance: netWorth - loss, detail };
}
