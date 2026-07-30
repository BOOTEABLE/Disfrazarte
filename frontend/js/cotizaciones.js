let cotizacionModal, detalleModal, clienteModal;
let selectedCotizacionId = null;

document.addEventListener('DOMContentLoaded', function () {
  cotizacionModal = new bootstrap.Modal(document.getElementById('nuevaCotizacionModal'));
  detalleModal = new bootstrap.Modal(document.getElementById('detalleCotizacionModal'));
  clienteModal = new bootstrap.Modal(document.getElementById('altaClienteModal'));
  cargarCotizaciones();
  cargarSelectClientes();
  cargarSelectMateriales();
  document.getElementById('filtroEstado').addEventListener('change', cargarCotizaciones);

  const params = new URLSearchParams(window.location.search);
  if (params.get('action') === 'nueva') {
    setTimeout(() => abrirNuevaCotizacion(), 500);
  }
});

async function cargarCotizaciones() {
  try {
    const estado = document.getElementById('filtroEstado').value;
    const user = getCurrentUser();
    let url = '/cotizaciones';
    const params = [];
    if (estado) params.push(`estado=${estado}`);
    if (user.rol === 'VENDEDOR') params.push(`vendedor_id=${user.id}`);
    if (params.length) url += '?' + params.join('&');
    const data = await apiFetch(url);
    const tbody = document.getElementById('cotizacionesTableBody');
    if (data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No se encontraron cotizaciones</td></tr>';
      return;
    }
    
    // AQUÍ SE INTEGRARON LOS BOTONES NUEVOS
    tbody.innerHTML = data.map(c => `
      <tr>
        <td><strong>#${c.id}</strong></td>
        <td>${c.cliente}</td>
        <td>${c.vendedor}</td>
        <td>${formatMoney(c.total_estimado)}</td>
        <td><span class="badge-estado ${c.estado}">${c.estado}</span></td>
        <td>${new Date(c.creado_en).toLocaleDateString()}</td>
        <td>
          <button class="btn btn-sm btn-outline-primary" onclick="verDetalle(${c.id})"><i class="bi bi-eye"></i></button>
          ${c.estado === 'PENDIENTE' ? `<button class="btn btn-sm btn-outline-success" onclick="aprobarCotizacion(${c.id})"><i class="bi bi-check-lg"></i></button>` : ''}
          ${c.estado === 'PENDIENTE' ? `<button class="btn btn-sm btn-outline-danger ms-1" onclick="cancelarCotizacion(${c.id})" title="Cancelar"><i class="bi bi-x-circle"></i></button>` : ''}
          ${c.estado === 'EN_PRODUCCION' ? `<a href="ventas.html?cotizacion=${c.id}" class="btn btn-sm btn-outline-info"><i class="bi bi-cart"></i></a>` : ''}
        </td>
      </tr>
    `).join('');
  } catch (err) {
    document.getElementById('cotizacionesTableBody').innerHTML = `<tr><td colspan="7" class="text-center text-danger">${err.message}</td></tr>`;
  }
}

async function cargarSelectClientes() {
  try {
    const clientes = await apiFetch('/clientes');
    const sel = document.getElementById('selCliente');
    sel.innerHTML = '<option value="">Seleccionar...</option>' +
      clientes.map(c => `<option value="${c.id}">${c.nombre_completo} - ${c.telefono}</option>`).join('');
  } catch (err) {
    console.error('Error cargando clientes:', err);
  }
}

async function cargarSelectMateriales() {
  try {
    const mat = await apiFetch('/inventario/materiales');
    document.querySelectorAll('.material-select').forEach(sel => {
      const val = sel.value;
      sel.innerHTML = '<option value="">Seleccionar material...</option>' +
        mat.map(m => `<option value="${m.id}">${m.tipo_tela} (${parseFloat(m.cantidad_metros).toFixed(2)}m disp.)</option>`).join('');
      if (val) sel.value = val;
    });
  } catch (err) {
    console.error('Error cargando materiales:', err);
  }
}

function agregarMaterialRow() {
  const container = document.getElementById('materialesContainer');
  const row = document.createElement('div');
  row.className = 'row g-2 mb-2 material-row';
  row.innerHTML = `
    <div class="col-md-6">
      <select class="form-select material-select" style="width:100%"><option value="">Seleccionar material...</option></select>
    </div>
    <div class="col-md-4">
      <input type="number" class="form-control material-cantidad" placeholder="Metros" step="0.01" min="0">
    </div>
    <div class="col-md-2">
      <button class="btn btn-danger btn-sm w-100" onclick="eliminarMaterialRow(this)"><i class="bi bi-trash"></i></button>
    </div>
  `;
  container.appendChild(row);
  cargarSelectMateriales();
}

function eliminarMaterialRow(btn) {
  btn.closest('.material-row').remove();
}

function limpiarFiltros() {
  document.getElementById('filtroEstado').value = '';
  document.getElementById('searchCliente').value = '';
  cargarCotizaciones();
}

function abrirNuevaCotizacion() {
  document.getElementById('cotizacionError').classList.add('d-none');
  document.getElementById('txtNumeroDoc').value = 'COT-' + Date.now().toString().slice(-6);
  document.getElementById('txtPersonaje').value = '';
  document.getElementById('txtEspecificaciones').value = '';
  document.getElementById('txtTotalEstimado').value = '0';
  document.getElementById('materialesContainer').innerHTML = `
    <div class="row g-2 mb-2 material-row">
      <div class="col-md-6">
        <select class="form-select material-select" style="width:100%"><option value="">Seleccionar material...</option></select>
      </div>
      <div class="col-md-4">
        <input type="number" class="form-control material-cantidad" placeholder="Metros" step="0.01" min="0">
      </div>
      <div class="col-md-2">
        <button class="btn btn-danger btn-sm w-100" onclick="eliminarMaterialRow(this)"><i class="bi bi-trash"></i></button>
      </div>
    </div>
  `;
  cargarSelectClientes();
  cargarSelectMateriales();
  cotizacionModal.show();
}

async function guardarCotizacion() {
  const btn = event.target;
  btn.disabled = true;
  try {
    const numero_doc = document.getElementById('txtNumeroDoc').value.trim();
    const cliente_id = document.getElementById('selCliente').value;
    const personaje = document.getElementById('txtPersonaje').value.trim();
    const tamano = document.getElementById('selTamano').value;
    const especificaciones = document.getElementById('txtEspecificaciones').value.trim();
    
    const total_estimado = parseFloat(document.getElementById('txtTotalEstimado').value) || 0;

    if (!numero_doc || !cliente_id || !personaje) {
      throw new Error('Complete los campos obligatorios: Documento, Cliente y Personaje');
    }

    const materiales = [];
    document.querySelectorAll('.material-row').forEach(row => {
      const sel = row.querySelector('.material-select');
      const cant = row.querySelector('.material-cantidad');
      if (sel.value && parseFloat(cant.value) > 0) {
        materiales.push({ material_textil_id: parseInt(sel.value), cantidad_requerida: parseFloat(cant.value) });
      }
    });

    const result = await apiFetch('/cotizaciones', {
      method: 'POST',
      body: JSON.stringify({ numero_doc, cliente_id, personaje, tamano, especificaciones, total_estimado, materiales }),
    });

    cotizacionModal.hide();
    showToast('Cotización creada exitosamente', 'success');
    cargarCotizaciones();
  } catch (err) {
    document.getElementById('cotizacionError').textContent = err.message;
    document.getElementById('cotizacionError').classList.remove('d-none');
  } finally {
    btn.disabled = false;
  }
}

async function verDetalle(id) {
  try {
    const c = await apiFetch(`/cotizaciones/${id}`);
    selectedCotizacionId = id;
    const body = document.getElementById('detalleCotizacionBody');
    body.innerHTML = `
      <div class="row g-3">
        <div class="col-md-6">
          <p><strong>Documento:</strong> ${c.numero_doc}</p>
          <p><strong>Estado:</strong> <span class="badge-estado ${c.estado}">${c.estado}</span></p>
          <p><strong>Cliente:</strong> ${c.cliente_nombre}</p>
          <p><strong>Teléfono:</strong> ${c.cliente_telefono}</p>
          <p><strong>Vendedor:</strong> ${c.vendedor_nombre}</p>
        </div>
        <div class="col-md-6">
          <p><strong>Personaje:</strong> ${c.personaje}</p>
          <p><strong>Tamaño:</strong> ${c.tamano}</p>
          <p><strong>Total Estimado:</strong> ${formatMoney(c.total_estimado)}</p>
          <p><strong>Anticipo:</strong> ${formatMoney(c.monto_anticipo)}</p>
          <p><strong>Fecha:</strong> ${new Date(c.creado_en).toLocaleString()}</p>
        </div>
        ${c.especificaciones ? `<div class="col-12"><p><strong>Especificaciones:</strong> ${c.especificaciones}</p></div>` : ''}
      </div>
      <hr>
      <h6>Materiales Requeridos</h6>
      <div class="table-responsive">
        <table class="table table-sm">
          <thead>
            <tr><th>Material</th><th>Cant.</th><th>Estado</th><th>Faltante</th></tr>
          </thead>
          <tbody>
            ${c.materiales && c.materiales.length ? c.materiales.map(m => `
              <tr>
                <td>${m.tipo_tela}</td>
                <td>${parseFloat(m.cantidad_requerida).toFixed(2)}m</td>
                <td><span class="badge-estado ${m.estado_reposicion}">${m.estado_reposicion}</span></td>
                <td>${parseFloat(m.cantidad_faltante).toFixed(2)}m</td>
              </tr>
            `).join('') : '<tr><td colspan="4" class="text-muted">Sin materiales registrados</td></tr>'}
          </tbody>
        </table>
      </div>
    `;
    const footer = document.getElementById('detalleCotizacionFooter');
    footer.innerHTML = `
      <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button>
      <button type="button" class="btn btn-primary" onclick="generarPDFCotizacion()"><i class="bi bi-file-pdf"></i> Generar PDF</button>
      ${c.estado === 'PENDIENTE' ? `<button type="button" class="btn btn-success" onclick="aprobarCotizacion(${c.id})"><i class="bi bi-check-lg"></i> Aprobar</button>` : ''}
    `;
    detalleModal.show();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function aprobarCotizacion(id) {
  const confirmacion = await Swal.fire({
    title: '¿Aprobar cotización?',
    text: 'Se descontará el material del inventario y la cotización pasará a estado EN_PRODUCCION.',
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#10b981',
    cancelButtonColor: '#6b7280',
    confirmButtonText: 'Sí, aprobar',
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
  });
  if (!confirmacion.isConfirmed) return;
  try {
    await apiFetch(`/cotizaciones/${id}/aprobar`, { method: 'POST' });
    showToast('Cotización aprobada. Estado: EN_PRODUCCION', 'success');
    detalleModal.hide();
    cargarCotizaciones();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

// AQUÍ SE INTEGRÓ LA FUNCIÓN DE CANCELAR
async function cancelarCotizacion(id) {
  const confirmacion = await Swal.fire({
    title: '¿Cancelar cotización?',
    text: 'Esta acción no se puede deshacer. La cotización y sus materiales asociados quedarán anulados.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#ef4444',
    cancelButtonColor: '#6b7280',
    confirmButtonText: 'Sí, cancelar',
    cancelButtonText: 'Volver',
    reverseButtons: true,
  });
  if (!confirmacion.isConfirmed) return;
  try {
    await apiFetch(`/cotizaciones/${id}/cancelar`, { method: 'PUT' });
    showToast('Cotización cancelada exitosamente', 'success');
    cargarCotizaciones(); // Recarga la tabla para actualizar el estado
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

function generarPDFCotizacion() {
  const body = document.getElementById('detalleCotizacionBody');
  const opt = {
    margin: [0.5, 0.5, 0.5, 0.5],
    filename: `cotizacion_${selectedCotizacionId}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' },
  };
  html2pdf().set(opt).from(body).save();
}

function abrirAltaCliente() {
  document.getElementById('clienteError').classList.add('d-none');
  document.getElementById('cliNombre').value = '';
  document.getElementById('cliTelefono').value = '';
  document.getElementById('cliEmail').value = '';
  document.getElementById('cliCiRuc').value = '';
  clienteModal.show();
}

async function guardarCliente() {
  try {
    const nombre_completo = document.getElementById('cliNombre').value.trim();
    const telefono = document.getElementById('cliTelefono').value.trim();
    if (!nombre_completo || !telefono) throw new Error('Nombre y teléfono son obligatorios');
    await apiFetch('/clientes', {
      method: 'POST',
      body: JSON.stringify({
        nombre_completo,
        telefono,
        email: document.getElementById('cliEmail').value.trim() || null,
        ci_ruc: document.getElementById('cliCiRuc').value.trim() || null,
      }),
    });
    clienteModal.hide();
    cargarSelectClientes();
    showToast('Cliente registrado', 'success');
  } catch (err) {
    document.getElementById('clienteError').textContent = err.message;
    document.getElementById('clienteError').classList.remove('d-none');
  }
}