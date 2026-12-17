import { evaluateStress, netWorth, netWorthHistory, projectRetirement, scenario } from './model.js';

const yuanFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
const percentage = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 });
const yuan = (amount) => `${yuanFormat.format(amount)} 元`;
const units = (amount) => `${(amount / 10000).toFixed(2)} 万元`;
const byId = (id) => document.getElementById(id);
const write = (id, value) => { byId(id).textContent = value; };

const canvas = byId('outlook-chart');
const chartContext = canvas.getContext('2d');
const views = Array.from(document.querySelectorAll('[data-view]'));
const historyRange = byId('history-range');
const expenses = byId('expenses');
const retirementAge = byId('retirement-age');
const stressScenario = byId('stress-scenario');
let currentView = 'history';
let chartPoints = [];

function drawChart() {
  if (!chartContext || chartPoints.length === 0) return;
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const pixelRatio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  const context = chartContext;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  const values = chartPoints.map((point) => point.amount);
  const step = currentView === 'history' ? 50000 : 500000;
  const minimum = Math.floor(Math.min(...values) / step) * step;
  const maximum = Math.max(minimum + step, Math.ceil(Math.max(...values) / step) * step);
  const grid = { startX: 52, endX: width - 16, top: 17, bottom: height - 34 };
  const x = (index) => grid.startX + (grid.endX - grid.startX) * index / (values.length - 1);
  const y = (value) => grid.bottom - (grid.bottom - grid.top) * (value - minimum) / (maximum - minimum);

  context.font = '12px system-ui';
  context.textBaseline = 'middle';
  context.textAlign = 'right';
  context.fillStyle = '#53655e';
  context.strokeStyle = '#dce7e2';
  for (let row = 0; row <= 4; row += 1) {
    const value = minimum + (maximum - minimum) * row / 4;
    const lineY = y(value);
    context.beginPath();
    context.moveTo(grid.startX, lineY);
    context.lineTo(grid.endX, lineY);
    context.stroke();
    context.fillText(`${(value / 10000).toLocaleString('zh-CN', { maximumFractionDigits: 1 })}万`, grid.startX - 8, lineY);
  }

  const fill = context.createLinearGradient(0, grid.top, 0, grid.bottom);
  fill.addColorStop(0, 'rgba(73, 155, 124, 0.35)');
  fill.addColorStop(1, 'rgba(73, 155, 124, 0.03)');
  context.beginPath();
  context.moveTo(grid.startX, grid.bottom);
  values.forEach((value, index) => context.lineTo(x(index), y(value)));
  context.lineTo(grid.endX, grid.bottom);
  context.closePath();
  context.fillStyle = fill;
  context.fill();

  context.beginPath();
  context.moveTo(x(0), y(values[0]));
  values.slice(1).forEach((value, index) => context.lineTo(x(index + 1), y(value)));
  context.strokeStyle = '#167050';
  context.lineWidth = 3;
  context.lineJoin = 'round';
  context.stroke();

  const last = values.length - 1;
  context.fillStyle = '#167050';
  context.beginPath();
  context.arc(x(last), y(values[last]), 4, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#53655e';
  for (const index of [0, Math.round(last / 2), last]) {
    context.textAlign = index === 0 ? 'left' : index === last ? 'right' : 'center';
    context.fillText(chartPoints[index].label, x(index), grid.bottom + 19);
  }
}

function fillChartTable() {
  const fragment = document.createDocumentFragment();
  for (const point of chartPoints) {
    const row = document.createElement('tr');
    const period = document.createElement('th');
    const balance = document.createElement('td');
    period.scope = 'row';
    period.textContent = point.label;
    balance.textContent = yuan(point.amount);
    row.append(period, balance);
    fragment.append(row);
  }
  byId('chart-rows').replaceChildren(fragment);
}

function render() {
  const monthlyExpenses = Number(expenses.value);
  const selectedRetirementAge = Number(retirementAge.value);
  const projection = projectRetirement(monthlyExpenses, selectedRetirementAge);
  const historyMode = currentView === 'history';

  write('net-worth', units(netWorth));
  const previousNetWorth = netWorthHistory.at(-2)[1];
  write('net-worth-change', `较上月 +${percentage.format(netWorth / previousNetWorth - 1)}`);
  write('cash-reserve', units(scenario.cash));
  write('monthly-income', yuan(scenario.monthlyIncome));
  write('monthly-surplus', yuan(scenario.monthlyIncome - monthlyExpenses));

  byId('history-settings').hidden = !historyMode;
  byId('projection-settings').hidden = historyMode;
  views.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === currentView)));

  if (historyMode) {
    chartPoints = netWorthHistory.slice(-Number(historyRange.value)).map(([label, amount]) => ({ label, amount }));
    const first = chartPoints[0].amount;
    write('period-heading', '月份');
    write('chart-description', '虚构账本的月末净资产快照。');
    write('chart-summary', `区间从 ${units(first)} 增长至 ${units(netWorth)}，变动 +${units(netWorth - first)}。`);
  } else {
    chartPoints = projection.points.map(({ age, balance }) => ({ label: `${age} 岁`, amount: balance }));
    write('period-heading', '年龄');
    write('chart-description', `按年实际收益 ${percentage.format(scenario.realReturn)} 推演，退休后收入设为 0。`);
    write('chart-summary', projection.firstShortfall === null
      ? `按 ${selectedRetirementAge} 岁退休，资金可覆盖至 ${scenario.horizon} 岁，预计期末剩余 ${units(projection.finalBalance)}。`
      : `按 ${selectedRetirementAge} 岁退休，预计在 ${projection.firstShortfall} 岁首次出现资金缺口。`);
  }
  canvas.setAttribute('aria-label', byId('chart-summary').textContent);
  fillChartTable();
  drawChart();

  const stress = evaluateStress(stressScenario.value, monthlyExpenses);
  write('stress-loss', `−${units(stress.loss)}`);
  write('stress-balance', `冲击后净资产 ${units(stress.balance)}`);
  write('stress-detail', stress.detail);
  write('reserve-months', `${(scenario.cash / monthlyExpenses).toFixed(1)} 个月`);
  write('debt-ratio', percentage.format(scenario.debt / (netWorth + scenario.debt)));
  write('coverage-age', `${projection.firstShortfall === null ? scenario.horizon : projection.firstShortfall - 1} 岁`);
}

for (const control of [historyRange, expenses, retirementAge, stressScenario]) {
  control.addEventListener('change', render);
}
for (const button of views) {
  button.addEventListener('click', () => {
    currentView = button.dataset.view;
    render();
  });
}
const chartObserver = new ResizeObserver(drawChart);
chartObserver.observe(canvas);
render();
