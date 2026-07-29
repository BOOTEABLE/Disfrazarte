let ventasChartInstance = null;

document.addEventListener('DOMContentLoaded', function () {
  cargarResumen();
  cargarAlertas();
  cargarVentasChart();
});

async function cargarResumen() {
  try {
    const res = await apiFetch('/reportes/resumen');
    document.getElementById('pendientesCount').textContent = res.cotizaciones_pendientes;
    document.getElementById('produccionCount').textContent = res.cotizaciones_en_produccion;
    document.getElementById('ventasMes').textContent = formatMoney(res.ventas_mes);
    document.getElementById('alertasCount').textContent = res.alertas_stock_bajo;
  } catch (err) {
    console.error('Error cargando resumen:', err);
  }
}

async function cargarAlertas() {
  try {
    const alertas = await apiFetch('/inventario/alertas');
    const list = document.getElementById('alertasList');
    if (alertas.length === 0) {
      list.innerHTML = '<div class="list-group-item text-center text-success"><i class="bi bi-check-circle"></i> Stock normal</div>';
      return;
    }
    list.innerHTML = alertas.map(a => `
      <div class="list-group-item alert-stock-bajo">
        <div class="d-flex justify-content-between align-items-center">
          <span><strong>${a.tipo_tela}</strong></span>
          <span class="badge bg-danger">${parseFloat(a.cantidad_metros).toFixed(2)}m / ${parseFloat(a.nivel_minimo).toFixed(2)}m min</span>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Error cargando alertas:', err);
  }
}

async function cargarVentasChart() {
  try {
    const desde = new Date();
    desde.setDate(desde.getDate() - 14);
    const hasta = new Date();
    const data = await apiFetch(`/reportes/ventas-diarias?desde=${desde.toISOString().split('T')[0]}&hasta=${hasta.toISOString().split('T')[0]}`);
    const ctx = document.getElementById('ventasChart').getContext('2d');
    if (ventasChartInstance) ventasChartInstance.destroy();
    ventasChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: data.map(d => {
          const parts = d.fecha.split('T')[0].split('-');
          return parts[2] + '/' + parts[1];
        }),
        datasets: [{
          label: 'Ventas ($)',
          data: data.map(d => parseFloat(d.total)),
          backgroundColor: 'rgba(108, 58, 158, 0.6)',
          borderColor: 'rgba(108, 58, 158, 1)',
          borderWidth: 1,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { callback: v => '$' + v } } },
      },
    });
  } catch (err) {
    console.error('Error cargando chart:', err);
  }
}
