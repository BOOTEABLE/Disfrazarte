document.addEventListener('DOMContentLoaded', function () {
  const user = getCurrentUser();
  if (!user) return;
  cargarResumen();
  cargarCotizacionesRecientes();
});

async function cargarResumen() {
  try {
    const user = getCurrentUser();
    
    // Volvemos a UTC para que coincida exactamente con la fecha que MySQL guardó
    const hoy = new Date().toISOString().split('T')[0];

    const [cotizaciones, ventas] = await Promise.all([
      apiFetch(`/cotizaciones?estado=PENDIENTE&vendedor_id=${user.id}`),
      apiFetch(`/ventas?vendedor_id=${user.id}&fecha_desde=${hoy}&fecha_hasta=${hoy}`),
    ]);
    
    document.getElementById('pendientesCount').textContent = cotizaciones.length;
    document.getElementById('ventasHoyCount').textContent = ventas.length;
    const totalHoy = ventas.reduce((s, v) => s + parseFloat(v.total || 0), 0);
    document.getElementById('totalHoy').textContent = formatMoney(totalHoy);
  } catch (err) {
    console.error('Error cargando resumen:', err);
  }
}

async function cargarCotizacionesRecientes() {
  try {
    const user = getCurrentUser();
    const cotizaciones = await apiFetch(`/cotizaciones?vendedor_id=${user.id}`);
    const tbody = document.getElementById('recentCotizaciones');
    const recientes = cotizaciones.slice(0, 5);
    if (recientes.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No hay cotizaciones aún</td></tr>';
      return;
    }
    tbody.innerHTML = recientes.map(c => `
      <tr>
        <td>#${c.id}</td>
        <td>${c.cliente}</td>
        <td><span class="badge-estado ${c.estado}">${c.estado}</span></td>
        <td>${formatMoney(c.total_estimado)}</td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Error cargando cotizaciones:', err);
  }
}
