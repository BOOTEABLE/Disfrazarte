let clienteModal;

document.addEventListener('DOMContentLoaded', function () {
  clienteModal = new bootstrap.Modal(document.getElementById('clienteModal'));
  cargarClientes();
  document.getElementById('searchCliente').addEventListener('keypress', function (e) {
    if (e.key === 'Enter') cargarClientes();
  });
});

async function cargarClientes() {
  try {
    const search = document.getElementById('searchCliente').value.trim();
    let url = '/clientes';
    if (search) url += `?search=${encodeURIComponent(search)}`;
    const data = await apiFetch(url);
    const tbody = document.getElementById('clientesTableBody');
    if (data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No se encontraron clientes</td></tr>';
      return;
    }
    tbody.innerHTML = data.map(c => `
      <tr>
        <td><strong>${c.nombre_completo}</strong></td>
        <td>${c.telefono}</td>
        <td>${c.email || '-'}</td>
        <td>${c.ci_ruc || '-'}</td>
        <td><span class="badge ${c.activo ? 'bg-success' : 'bg-danger'}">${c.activo ? 'Activo' : 'Inactivo'}</span></td>
        <td>
          <button class="btn btn-sm btn-outline-primary" onclick="editarCliente(${c.id})"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm ${c.activo ? 'btn-outline-warning' : 'btn-outline-success'}" onclick="toggleCliente(${c.id}, ${!c.activo})">
            <i class="bi ${c.activo ? 'bi-pause-circle' : 'bi-play-circle'}"></i>
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    document.getElementById('clientesTableBody').innerHTML = `<tr><td colspan="6" class="text-center text-danger">${err.message}</td></tr>`;
  }
}

function abrirNuevoCliente() {
  document.getElementById('clienteError').classList.add('d-none');
  document.getElementById('editClienteId').value = '';
  document.getElementById('cliNombre').value = '';
  document.getElementById('cliTelefono').value = '';
  document.getElementById('cliEmail').value = '';
  document.getElementById('cliCiRuc').value = '';
  document.getElementById('clienteModalTitle').textContent = 'Nuevo Cliente';
  clienteModal.show();
}

async function editarCliente(id) {
  try {
    document.getElementById('clienteError').classList.add('d-none');
    const data = await apiFetch('/clientes');
    const c = data.find(x => x.id === id);
    if (!c) throw new Error('Cliente no encontrado');
    document.getElementById('editClienteId').value = c.id;
    document.getElementById('cliNombre').value = c.nombre_completo;
    document.getElementById('cliTelefono').value = c.telefono;
    document.getElementById('cliEmail').value = c.email || '';
    document.getElementById('cliCiRuc').value = c.ci_ruc || '';
    document.getElementById('clienteModalTitle').textContent = 'Editar Cliente';
    clienteModal.show();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function guardarCliente() {
  const btn = event.target;
  btn.disabled = true;
  try {
    const id = document.getElementById('editClienteId').value;
    const nombre_completo = document.getElementById('cliNombre').value.trim();
    const telefono = document.getElementById('cliTelefono').value.trim();
    if (!nombre_completo || !telefono) throw new Error('Nombre y teléfono son obligatorios');
    const body = {
      nombre_completo,
      telefono,
      email: document.getElementById('cliEmail').value.trim() || null,
      ci_ruc: document.getElementById('cliCiRuc').value.trim() || null,
    };
    if (id) {
      await apiFetch(`/clientes/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      showToast('Cliente actualizado', 'success');
    } else {
      await apiFetch('/clientes', { method: 'POST', body: JSON.stringify(body) });
      showToast('Cliente creado', 'success');
    }
    clienteModal.hide();
    cargarClientes();
  } catch (err) {
    document.getElementById('clienteError').textContent = err.message;
    document.getElementById('clienteError').classList.remove('d-none');
  } finally {
    btn.disabled = false;
  }
}

async function toggleCliente(id, activo) {
  try {
    await apiFetch(`/clientes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ activo }),
    });
    showToast(`Cliente ${activo ? 'activado' : 'desactivado'}`, 'success');
    cargarClientes();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}
