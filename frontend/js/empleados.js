let empleadoModal;

document.addEventListener('DOMContentLoaded', function () {
  empleadoModal = new bootstrap.Modal(document.getElementById('nuevoEmpleadoModal'));
  cargarEmpleados();
});

async function cargarEmpleados() {
  try {
    const data = await apiFetch('/usuarios');
    const tbody = document.getElementById('empleadosTableBody');
    if (data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No hay empleados registrados</td></tr>';
      return;
    }
    tbody.innerHTML = data.map(u => `
      <tr>
        <td>
          ${u.foto_perfil
            ? `<img src="http://localhost:3000${u.foto_perfil}" class="rounded-circle" width="36" height="36" style="object-fit:cover">`
            : `<div class="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center" style="width:36px;height:36px;font-size:0.9rem;font-weight:700">${u.nombre_completo.charAt(0)}</div>`
          }
        </td>
        <td><strong>${u.nombre_completo}</strong></td>
        <td>${u.email}</td>
        <td><span class="badge ${u.rol === 'GERENTE' ? 'bg-warning text-dark' : 'bg-primary'}">${u.rol}</span></td>
        <td>
          <span class="badge ${u.activo ? 'bg-success' : 'bg-danger'}">${u.activo ? 'Activo' : 'Inactivo'}</span>
        </td>
        <td>${new Date(u.creado_en).toLocaleDateString()}</td>
        <td>
          <button class="btn btn-sm ${u.activo ? 'btn-warning' : 'btn-success'}" onclick="toggleEstado(${u.id}, ${!u.activo})">
            <i class="bi ${u.activo ? 'bi-pause-circle' : 'bi-play-circle'}"></i>
            ${u.activo ? 'Desactivar' : 'Activar'}
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    document.getElementById('empleadosTableBody').innerHTML = `<tr><td colspan="7" class="text-center text-danger">${err.message}</td></tr>`;
  }
}

function abrirNuevoEmpleado() {
  document.getElementById('empError').classList.add('d-none');
  document.getElementById('empNombre').value = '';
  document.getElementById('empEmail').value = '';
  document.getElementById('empPassword').value = '';
  document.getElementById('empRol').value = 'VENDEDOR';
  document.getElementById('empFoto').value = '';
  empleadoModal.show();
}

async function guardarEmpleado() {
  const btn = event.target;
  btn.disabled = true;
  try {
    const nombre_completo = document.getElementById('empNombre').value.trim();
    const email = document.getElementById('empEmail').value.trim();
    const password = document.getElementById('empPassword').value;
    const rol = document.getElementById('empRol').value;
    if (!nombre_completo || !email || !password) {
      throw new Error('Complete todos los campos obligatorios');
    }
    const formData = new FormData();
    formData.append('nombre_completo', nombre_completo);
    formData.append('email', email);
    formData.append('password', password);
    formData.append('rol', rol);
    const foto = document.getElementById('empFoto').files[0];
    if (foto) formData.append('foto', foto);
    await apiFetch('/usuarios', {
      method: 'POST',
      body: formData,
    });
    empleadoModal.hide();
    showToast('Empleado registrado exitosamente', 'success');
    cargarEmpleados();
  } catch (err) {
    document.getElementById('empError').textContent = err.message;
    document.getElementById('empError').classList.remove('d-none');
  } finally {
    btn.disabled = false;
  }
}

async function toggleEstado(id, activo) {
  try {
    await apiFetch(`/usuarios/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ activo }),
    });
    showToast(`Usuario ${activo ? 'activado' : 'desactivado'}`, 'success');
    cargarEmpleados();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}
