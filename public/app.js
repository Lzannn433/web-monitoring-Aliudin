const params = new URLSearchParams(window.location.search);
const isDashboard = params.get('dashboard') === 'true';

const socket = io({
  query: { dashboard: isDashboard },
  transports: ['polling']
});

const dashboardUI = document.getElementById('dashboardUI');
const deviceUI = document.getElementById('deviceUI');
const table = document.getElementById('deviceTable');
const logs = document.getElementById('logs');
const resetBtn = document.getElementById('resetBtn');
const noData = document.getElementById('noData');

if (isDashboard) {
  dashboardUI.classList.remove('hidden');
  deviceUI.classList.add('hidden');
} else {
  deviceUI.classList.remove('hidden');
}

let chart;
if (isDashboard) {
  chart = new Chart(document.getElementById('chart'), {
    type: 'line',
    data: { labels: [], datasets: [{ label: 'Bandwidth', data: [], borderColor: '#c084fc' }] },
    options: { animation: false }
  });
}

socket.on('update', devices => {
  if (!isDashboard) return;

  table.innerHTML = '';
  const online = Object.values(devices).filter(d => d.status === 'ONLINE').length;

  Object.keys(devices).forEach(ip => {
    const s = devices[ip].status;
    const c = s === 'ONLINE' ? 'text-green-400' : 'text-red-400';
    table.innerHTML += `<tr><td class="border p-2">${ip}</td><td class="border p-2 ${c} font-bold">${s}</td></tr>`;
  });

  noData.classList.toggle('hidden', online > 0);
});

socket.on('log', msg => {
  if (isDashboard) logs.innerHTML += `<li>${msg}</li>`;
});

socket.on('bandwidth', val => {
  if (!isDashboard) return;

  chart.data.labels.push('');
  chart.data.datasets[0].data.push(val);

  if (chart.data.labels.length > 20) {
    chart.data.labels.shift();
    chart.data.datasets[0].data.shift();
  }
  chart.update();
});

socket.on('resetUI', () => {
  if (!isDashboard) return;
  table.innerHTML = '';
  logs.innerHTML = '';
  chart.data.labels = [];
  chart.data.datasets[0].data = [];
  chart.update();
  noData.classList.remove('hidden');
});

if (resetBtn) resetBtn.onclick = () => socket.emit('resetDevices');
