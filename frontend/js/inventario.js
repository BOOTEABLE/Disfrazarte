let ingresoModal, nuevoMatModal;
let selectedMaterialId = null;

document.addEventListener('DOMContentLoaded', function () {
  ingresoModal = new bootstrap.Modal(document.getElementById('ingresoMaterialModal'));
  nuevoMatModal = new bootstrap.Modal(document.getElementById('nuevoMaterialModal'));
  const user = getCurrentUser();
  if (user && user.rol === 'GERENTE') {
    document.getElementById('btnNuevoMaterial').classList.remove('d-none');
    document.getElementById('invAccionesHeader').classList.remove('d-none');
  }
  cargarInventario();
  cargarAlertas();
});

async function cargarInventario() {
  try {
    const data = await apiFetch('/inventario/materiales');
    const tbody = document.getElementById('inventarioTableBody');
    const user = getCurrentUser();
    document.getElementById('totalMateriales').textContent = data.length;
    const disponible = data.filter(m => parseFloat(m.cantidad_metros) > parseFloat(m.nivel_minimo)).length;
    document.getElementById('stockDisponible').textContent = disponible;
    if (data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No hay materiales registrados</td></tr>';
      return;
    }
    tbody.innerHTML = data.map(m => {
      const isLow = parseFloat(m.cantidad_metros) <= parseFloat(m.nivel_minimo);
      return `
        <tr class="${isLow ? 'table-warning' : ''}">
          <td><strong>${m.tipo_tela}</strong></td>
          <td>${parseFloat(m.cantidad_metros).toFixed(2)} m</td>
          <td>${parseFloat(m.nivel_minimo).toFixed(2)} m</td>
          <td>${isLow ? '<span class="badge bg-danger">Stock Bajo</span>' : '<span class="badge bg-success">OK</span>'}</td>
          <td>${new Date(m.actualizado_en).toLocaleString()}</td>
          <td class="${user.rol === 'GERENTE' ? '' : 'd-none'}">
            <button class="btn btn-sm btn-success me-1" onclick="abrirIngreso(${m.id}, '${m.tipo_tela}')"><i class="bi bi-plus-circle"></i> Ingresar</button>
            <button class="btn btn-sm btn-danger" onclick="eliminarMaterial(${m.id})"><i class="bi bi-trash"></i></button>
          </td>
        </tr>
      `;
    }).join('');
    const ultima = data.reduce((max, m) => new Date(m.actualizado_en) > new Date(max) ? m.actualizado_en : max, data[0]?.actualizado_en);
    document.getElementById('ultimaActualizacion').textContent = ultima ? 'Última actualización: ' + new Date(ultima).toLocaleString() : '';
  } catch (err) {
    document.getElementById('inventarioTableBody').innerHTML = `<tr><td colspan="6" class="text-center text-danger">${err.message}</td></tr>`;
  }
}

async function cargarAlertas() {
  try {
    const alertas = await apiFetch('/inventario/alertas');
    document.getElementById('alertasCount').textContent = alertas.length;
  } catch (err) {
    console.error(err);
  }
}

function abrirIngreso(id, nombre) {
  selectedMaterialId = id;
  document.getElementById('ingresoMaterialNombre').textContent = nombre;
  document.getElementById('ingresoCantidad').value = '';
  ingresoModal.show();
}

async function confirmarIngreso() {
  const cantidad = parseFloat(document.getElementById('ingresoCantidad').value);
  if (!cantidad || cantidad <= 0) {
    showToast('Ingrese una cantidad válida', 'warning');
    return;
  }
  try {
    await apiFetch(`/inventario/materiales/${selectedMaterialId}/ingreso`, {
      method: 'POST',
      body: JSON.stringify({ cantidad_metros: cantidad }),
    });
    ingresoModal.hide();
    showToast('Material ingresado exitosamente', 'success');
    cargarInventario();
    cargarAlertas();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

function abrirNuevoMaterial() {
  document.getElementById('nuevoMaterialTipo').value = '';
  document.getElementById('nuevoMaterialCantidad').value = '0';
  document.getElementById('nuevoMaterialMinimo').value = '5';
  nuevoMatModal.show();
}

async function guardarNuevoMaterial() {
  try {
    const tipo_tela = document.getElementById('nuevoMaterialTipo').value.trim();
    if (!tipo_tela) throw new Error('El tipo de tela es obligatorio');
    await apiFetch('/inventario/materiales', {
      method: 'POST',
      body: JSON.stringify({
        tipo_tela,
        cantidad_metros: parseFloat(document.getElementById('nuevoMaterialCantidad').value) || 0,
        nivel_minimo: parseFloat(document.getElementById('nuevoMaterialMinimo').value) || 5,
      }),
    });
    nuevoMatModal.hide();
    showToast('Material creado', 'success');
    cargarInventario();
    cargarAlertas();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function eliminarMaterial(id) {
  const confirmacion = await Swal.fire({
    title: '¿Eliminar material?',
    text: 'Esta acción no se puede deshacer. El material se eliminará permanentemente del inventario.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#ef4444',
    cancelButtonColor: '#6b7280',
    confirmButtonText: 'Sí, eliminar',
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
  });
  if (!confirmacion.isConfirmed) return;
  try {
    await apiFetch(`/inventario/materiales/${id}`, { method: 'DELETE' });
    showToast('Material eliminado', 'success');
    cargarInventario();
    cargarAlertas();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}
