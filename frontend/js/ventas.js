let ventaModal, detalleVentaModal;
let selectedVentaId = null;

document.addEventListener('DOMContentLoaded', function () {
  ventaModal = new bootstrap.Modal(document.getElementById('nuevaVentaModal'));
  detalleVentaModal = new bootstrap.Modal(document.getElementById('detalleVentaModal'));
  cargarVentas();
  cargarCotizacionesProduccion();
  document.getElementById('vtaCotizacion').addEventListener('change', calcularResumen);
  document.getElementById('vtaDescuento').addEventListener('input', calcularResumen);

  const params = new URLSearchParams(window.location.search);
  if (params.get('cotizacion')) {
    setTimeout(() => {
      abrirNuevaVenta();
      document.getElementById('vtaCotizacion').value = params.get('cotizacion');
      calcularResumen();
    }, 500);
  }
});

async function cargarVentas() {
  try {
    const user = getCurrentUser();
    let url = '/ventas';
    if (user.rol === 'VENDEDOR') url += `?vendedor_id=${user.id}`;
    const data = await apiFetch(url);
    const tbody = document.getElementById('ventasTableBody');
    if (data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" class="text-center text-muted">No hay ventas registradas</td></tr>';
      return;
    }
    tbody.innerHTML = data.map(v => `
      <tr>
        <td><strong>${v.numero_doc}</strong></td>
        <td>${v.cliente_nombre}</td>
        <td>${v.vendedor_nombre}</td>
        <td>${formatMoney(v.subtotal)}</td>
        <td>${formatMoney(v.impuesto)}</td>
        <td>${formatMoney(v.descuento)}</td>
        <td><strong>${formatMoney(v.total)}</strong></td>
        <td>${v.metodo_pago}</td>
        <td>${new Date(v.creado_en).toLocaleDateString()}</td>
        <td>
          <button class="btn btn-sm btn-outline-primary" onclick="verDetalleVenta(${v.id})"><i class="bi bi-eye"></i></button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    document.getElementById('ventasTableBody').innerHTML = `<tr><td colspan="10" class="text-center text-danger">${err.message}</td></tr>`;
  }
}

async function cargarCotizacionesProduccion() {
  try {
    const data = await apiFetch('/cotizaciones?estado=EN_PRODUCCION');
    const sel = document.getElementById('vtaCotizacion');
    sel.innerHTML = '<option value="">Seleccionar cotización...</option>' +
      data.map(c => `<option value="${c.id}">${c.numero_doc} - ${c.cliente_nombre} (${c.personaje}) - ${formatMoney(c.total_estimado)}</option>`).join('');
  } catch (err) {
    console.error('Error cargando cotizaciones:', err);
  }
}

async function calcularResumen() {
  const cotId = document.getElementById('vtaCotizacion').value;
  const descuento = parseFloat(document.getElementById('vtaDescuento').value) || 0;
  if (!cotId) {
    document.getElementById('vtaSubtotal').textContent = '$0.00';
    document.getElementById('vtaImpuesto').textContent = '$0.00';
    document.getElementById('vtaTotal').textContent = '$0.00';
    return;
  }
  try {
    const c = await apiFetch(`/cotizaciones/${cotId}`);
    const subtotal = parseFloat(c.total_estimado) - descuento;
    const impuesto = subtotal * 0.15;
    const total = subtotal + impuesto;
    document.getElementById('vtaSubtotal').textContent = formatMoney(subtotal);
    document.getElementById('vtaImpuesto').textContent = formatMoney(impuesto);
    document.getElementById('vtaTotal').textContent = formatMoney(total);
  } catch (err) {
    console.error(err);
  }
}

function abrirNuevaVenta() {
  document.getElementById('ventaError').classList.add('d-none');
  document.getElementById('vtaNumeroDoc').value = 'FAC-' + Date.now().toString().slice(-6);
  document.getElementById('vtaMontoPagado').value = '';
  document.getElementById('vtaDescuento').value = '0';
  cargarCotizacionesProduccion();
  calcularResumen();
  ventaModal.show();
}

async function procesarVenta() {
  const btn = event.target;
  btn.disabled = true;
  try {
    const numero_doc = document.getElementById('vtaNumeroDoc').value.trim();
    const cotizacion_id = document.getElementById('vtaCotizacion').value;
    const metodo_pago = document.getElementById('vtaMetodoPago').value;
    const monto_pagado = parseFloat(document.getElementById('vtaMontoPagado').value);
    const descuento = parseFloat(document.getElementById('vtaDescuento').value) || 0;
    if (!numero_doc || !cotizacion_id || !monto_pagado) {
      throw new Error('Complete todos los campos obligatorios');
    }
    const result = await apiFetch('/ventas', {
      method: 'POST',
      body: JSON.stringify({ numero_doc, cotizacion_id, metodo_pago, monto_pagado, descuento }),
    });
    ventaModal.hide();
    showToast(`Venta procesada exitosamente. Total: ${formatMoney(result.total)}`, 'success');
    cargarVentas();
  } catch (err) {
    document.getElementById('ventaError').textContent = err.message;
    document.getElementById('ventaError').classList.remove('d-none');
  } finally {
    btn.disabled = false;
  }
}

async function verDetalleVenta(id) {
  try {
    selectedVentaId = id;
    const v = await apiFetch(`/ventas/${id}`);
    const body = document.getElementById('detalleVentaBody');
    body.innerHTML = `
      <div id="comprobanteContent">
        <div class="text-center mb-4">
          <h3>Disfrazarte</h3>
          <p class="text-muted">Sistema de Gestión de Inventario y Cobranzas</p>
          <h5>COMPROBANTE DE VENTA</h5>
        </div>
        <div class="row g-3 mb-3">
          <div class="col-6">
            <p><strong>Documento:</strong> ${v.numero_doc}</p>
            <p><strong>Fecha:</strong> ${new Date(v.creado_en).toLocaleString()}</p>
            <p><strong>Cliente:</strong> ${v.cliente_nombre}</p>
            <p><strong>CI/RUC:</strong> ${v.cliente_ci_ruc || 'N/A'}</p>
          </div>
          <div class="col-6 text-end">
            <p><strong>Vendedor:</strong> ${v.vendedor_nombre}</p>
            <p><strong>Método Pago:</strong> ${v.metodo_pago}</p>
            <p><strong>Cotización:</strong> #${v.cotizacion_id}</p>
          </div>
        </div>
        <table class="table table-bordered">
          <thead>
            <tr><th>Descripción</th><th>Cant.</th><th>P. Unit.</th><th>Subtotal</th></tr>
          </thead>
          <tbody>
            ${v.detalles && v.detalles.length ? v.detalles.map(d => `
              <tr>
                <td>${d.descripcion}</td>
                <td>${d.cantidad}</td>
                <td>${formatMoney(d.precio_unitario)}</td>
                <td>${formatMoney(d.subtotal_linea)}</td>
              </tr>
            `).join('') : '<tr><td colspan="4">Sin detalle</td></tr>'}
          </tbody>
        </table>
        <div class="row">
          <div class="col-6 offset-6">
            <table class="table table-sm">
              <tr><td>Subtotal:</td><td class="text-end">${formatMoney(v.subtotal)}</td></tr>
              <tr><td>IVA 15%:</td><td class="text-end">${formatMoney(v.impuesto)}</td></tr>
              <tr><td>Descuento:</td><td class="text-end">${formatMoney(v.descuento)}</td></tr>
              <tr><td><strong>TOTAL:</strong></td><td class="text-end"><strong>${formatMoney(v.total)}</strong></td></tr>
            </table>
          </div>
        </div>
      </div>
    `;
    detalleVentaModal.show();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

function imprimirComprobante() {
  const content = document.getElementById('comprobanteContent');
  const opt = {
    margin: [0.5, 0.5, 0.5, 0.5],
    filename: `comprobante_${selectedVentaId}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' },
  };
  html2pdf().set(opt).from(content).save();
}
