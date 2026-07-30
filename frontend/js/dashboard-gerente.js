document.addEventListener('DOMContentLoaded', function () {
  cargarMetricasGerente();
  cargarMaterialesRecientes();
  cargarEmpleadosRendimiento();
});

async function cargarMetricasGerente() {
  try {
    const [cotizaciones, inventario] = await Promise.all([
      apiFetch('/cotizaciones').catch(() => []),
      apiFetch('/inventario/materiales').catch(() => [])
    ]);

    // Imprimimos en la consola del navegador para ver qué datos exactos llegan
    console.log("Cotizaciones recibidas:", cotizaciones);

    // Normalizamos el estado a mayúsculas para evitar problemas de formato
    const pendientes = cotizaciones.filter(c => (c.estado || '').toUpperCase() === 'PENDIENTE').length;
    const produccion = cotizaciones.filter(c => {
      const est = (c.estado || '').toUpperCase();
      return est === 'EN_PRODUCCION' || est === 'APROBADA' || est === 'FACTURADA';
    }).length;

    document.getElementById('pendientesCount').textContent = pendientes;
    document.getElementById('produccionCount').textContent = produccion;

    // Ventas (cualquiera que esté facturada, pagada o aprobada)
    const ventas = cotizaciones.filter(c => {
      const est = (c.estado || '').toUpperCase();
      return est === 'FACTURADA' || est === 'PAGADA' || est === 'APROBADA';
    });

    const ahora = new Date();
    const mesActual = ahora.getMonth();
    const anioActual = ahora.getFullYear();

    const ventasDelMes = ventas.filter(v => {
      const fechaCruda = v.fecha || v.created_at || v.createdAt;
      if (!fechaCruda) return true; // Si no tiene fecha, la sumamos para que no quede en 0 y veas el total
      const fechaVenta = new Date(fechaCruda);
      return fechaVenta.getMonth() === mesActual && fechaVenta.getFullYear() === anioActual;
    });

    const totalMes = ventasDelMes.reduce((acc, v) => acc + parseFloat(v.total_estimado || v.total || v.monto || 0), 0);
    document.getElementById('ventasMes').textContent = formatMoney(totalMes);

    // Alertas de Stock Bajo
    const alertas = inventario.filter(i => parseFloat(i.cantidad_metros || i.cantidad || 0) <= parseFloat(i.nivel_minimo));
    document.getElementById('alertasCount').textContent = alertas.length;

    const alertasContainer = document.getElementById('alertasList');
    if (alertas.length === 0) {
      alertasContainer.innerHTML = '<div class="list-group-item text-center text-success"><i class="bi bi-check-circle me-1"></i> Stock normal</div>';
    } else {
      alertasContainer.innerHTML = alertas.map(i => `
        <div class="list-group-item list-group-item-action d-flex justify-content-between align-items-center">
          <div>
            <h6 class="mb-0 text-danger">${i.tipo_tela}</h6>
            <small class="text-muted">Actual: ${i.cantidad_metros || i.cantidad} m (Mín: ${i.nivel_minimo} m)</small>
          </div>
          <span class="badge bg-danger rounded-pill">Crítico</span>
        </div>
      `).join('');
    }

    renderizarGraficoVentas(ventas.length > 0 ? ventas : cotizaciones);

  } catch (error) {
    console.error('Error al cargar métricas del gerente:', error);
  }
}

// Cargar materiales recientemente añadidos
async function cargarMaterialesRecientes() {
  try {
    const inventario = await apiFetch('/inventario/materiales');
    const tbody = document.getElementById('materialesRecientesList');
    
    if (!inventario || inventario.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted">No hay materiales registrados</td></tr>';
      return;
    }

    const recientes = inventario.slice(-5).reverse();

    tbody.innerHTML = recientes.map(m => `
      <tr>
        <td><strong>${m.tipo_tela}</strong></td>
        <td><span class="badge bg-light text-dark">${m.cantidad_metros} metros</span></td>
        <td><span class="text-muted">${m.nivel_minimo} metros</span></td>
      </tr>
    `).join('');

  } catch (err) {
    console.error('Error al cargar materiales recientes:', err);
  }
}

// Cargar listado de empleados para supervisión gerencial
async function cargarEmpleadosRendimiento() {
  try {
    const empleados = await apiFetch('/usuarios');
    const tbody = document.getElementById('empleadosRendimientoList');

    if (!empleados || empleados.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted">No hay empleados registrados</td></tr>';
      return;
    }

    tbody.innerHTML = empleados.map(e => `
      <tr>
        <td>
          <div class="d-flex align-items-center gap-2">
            <div class="rounded-circle bg-primary text-white d-flex justify-content-center align-items-center fw-bold" style="width:30px; height:30px; font-size:12px;">
              ${e.nombre_completo.charAt(0).toUpperCase()}
            </div>
            <span>${e.nombre_completo}</span>
          </div>
        </td>
        <td><span class="badge ${e.rol === 'GERENTE' ? 'bg-warning text-dark' : 'bg-info text-dark'}">${e.rol}</span></td>
        <td><span class="badge ${e.estado === 'ACTIVO' ? 'bg-success' : 'bg-secondary'}">${e.estado || 'ACTIVO'}</span></td>
      </tr>
    `).join('');

  } catch (err) {
    console.error('Error al cargar empleados:', err);
  }
}

function renderizarGraficoVentas(ventas) {
  const ctx = document.getElementById('ventasChart');
  if (!ctx) return;

  const ventasPorFecha = {};
  ventas.forEach(v => {
    const fechaCruda = v.fecha || v.created_at;
    const fecha = fechaCruda ? fechaCruda.split('T')[0] : 'Desconocida';
    ventasPorFecha[fecha] = (ventasPorFecha[fecha] || 0) + parseFloat(v.total_estimado || v.total || 0);
  });

  const fechas = Object.keys(ventasPorFecha).sort().slice(-7);
  const montos = fechas.map(f => ventasPorFecha[f]);

  if (window.miGraficoVentas) {
    window.miGraficoVentas.destroy();
  }

  window.miGraficoVentas = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: fechas.length > 0 ? fechas : ['Sin datos'],
      datasets: [{
        label: 'Ventas ($)',
        data: montos.length > 0 ? montos : [0],
        backgroundColor: '#6f42c1',
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true }
      }
    }
  });
}