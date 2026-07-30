// Detección automática del entorno (Local vs Railway)
const API_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? 'http://localhost:3000/api'
  : 'https://disfrazarte-production.up.railway.app/api';

// Base URL para las imágenes (quita el '/api' del final de la API_URL)
const BASE_URL = API_URL.replace('/api', '');

function getToken() {
  return localStorage.getItem('disfrazarte_token');
}

function getCurrentUser() {
  const data = localStorage.getItem('disfrazarte_user');
  return data ? JSON.parse(data) : null;
}

function login(email, password) {
  return fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }).then(res => {
    if (!res.ok) return res.json().then(e => { throw new Error(e.error); });
    return res.json();
  }).then(data => {
    localStorage.setItem('disfrazarte_token', data.token);
    localStorage.setItem('disfrazarte_user', JSON.stringify(data.usuario));
    return data;
  });
}

function logout() {
  localStorage.removeItem('disfrazarte_token');
  localStorage.removeItem('disfrazarte_user');
  window.location.href = 'login.html';
}

function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = { ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  return fetch(`${API_URL}${path}`, { ...options, headers }).then(res => {
    if (res.status === 401) {
      logout();
      throw new Error('Sesión expirada');
    }
    if (!res.ok) return res.json().then(e => { throw new Error(e.error || 'Error del servidor'); });
    const ct = res.headers.get('content-type');
    if (ct && ct.includes('text/csv')) return res.text();
    return res.json();
  });
}

document.addEventListener('DOMContentLoaded', function () {
  const user = getCurrentUser();
  if (!user && !window.location.pathname.includes('login.html')) {
    window.location.href = 'login.html';
    return;
  }
  if (user && window.location.pathname.includes('login.html')) {
    if (user.rol === 'GERENTE') window.location.href = 'dashboard-gerente.html';
    else window.location.href = 'dashboard-vendedor.html';
    return;
  }
  if (user) {
    const avatar = document.getElementById('userAvatar');
    const nameEl = document.getElementById('userName');
    const roleEl = document.getElementById('userRole');
    const sidebarRoleLabel = document.getElementById('sidebarRoleLabel');
    
    // MOSTRAR LA FOTO DE PERFIL REAL O LA INICIAL DE FORMA DINÁMICA
    if (avatar) {
      if (user.foto_perfil) {
        avatar.innerHTML = `<img src="${BASE_URL}${user.foto_perfil}" alt="Perfil" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">`;
      } else {
        avatar.textContent = user.nombre_completo.charAt(0).toUpperCase();
      }
    }

    if (nameEl) nameEl.textContent = user.nombre_completo;
    if (roleEl) roleEl.textContent = user.rol;
    if (sidebarRoleLabel) sidebarRoleLabel.textContent = user.rol === 'GERENTE' ? 'Panel Gerente' : 'Panel Vendedor';
    const sidebarNav = document.getElementById('sidebarNav');
    if (sidebarNav) {
      const links = [
        { href: user.rol === 'GERENTE' ? 'dashboard-gerente.html' : 'dashboard-vendedor.html', icon: 'house-door', text: 'Dashboard' },
        { href: 'clientes.html', icon: 'person-lines-fill', text: 'Clientes' },
        { href: 'cotizaciones.html', icon: 'file-text', text: 'Cotizaciones' },
        { href: 'ventas.html', icon: 'cart', text: 'Ventas / POS' },
        { href: 'inventario.html', icon: 'box-seam', text: 'Inventario' },
      ];
      if (user.rol === 'GERENTE') {
        links.push({ href: 'reportes.html', icon: 'bar-chart', text: 'Reportes' });
        links.push({ href: 'empleados.html', icon: 'people', text: 'Empleados' });
      }
      sidebarNav.innerHTML = links.map(l =>
        `<a href="${l.href}" class="nav-link ${window.location.pathname.includes(l.href.split('.')[0]) ? 'active' : ''}">
          <i class="bi bi-${l.icon}"></i> ${l.text}
        </a>`
      ).join('');
    }
    const fechaEl = document.getElementById('fechaActual');
    if (fechaEl) {
      const now = new Date();
      fechaEl.textContent = now.toLocaleDateString('es-EC', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    }
  }
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', logout);
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      const btn = document.getElementById('loginBtn');
      const btnText = document.getElementById('loginBtnText');
      const spinner = document.getElementById('loginBtnSpinner');
      const errorEl = document.getElementById('loginError');
      btn.disabled = true;
      btnText.textContent = 'Ingresando...';
      spinner.classList.remove('d-none');
      errorEl.classList.add('d-none');
      login(email, password).then(data => {
        if (data.usuario.rol === 'GERENTE') window.location.href = 'dashboard-gerente.html';
        else window.location.href = 'dashboard-vendedor.html';
      }).catch(err => {
        errorEl.textContent = err.message;
        errorEl.classList.remove('d-none');
        btn.disabled = false;
        btnText.textContent = 'Ingresar';
        spinner.classList.add('d-none');
      });
    });
  }
});

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('show');
}

function formatMoney(n) {
  return '$' + parseFloat(n || 0).toFixed(2);
}

function showToast(msg, type) {
  const container = document.getElementById('toastContainer');
  if (!container) {
    const c = document.createElement('div');
    c.id = 'toastContainer';
    c.style.cssText = 'position:fixed;top:1rem;right:1rem;z-index:9999';
    document.body.appendChild(c);
  }
  const el = document.createElement('div');
  el.className = `toast align-items-center text-bg-${type || 'success'} border-0 show`;
  el.role = 'alert';
  el.innerHTML = `<div class="d-flex"><div class="toast-body">${msg}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => { el.remove(); }, 4000);
}

// Función para cambiar la contraseña
async function guardarPassword() {
  const passActual = document.getElementById('passActual').value;
  const passNueva = document.getElementById('passNueva').value;
  const passConfirma = document.getElementById('passConfirma').value;

  if (!passActual || !passNueva || !passConfirma) {
    return Swal.fire('Atención', 'Todos los campos son obligatorios', 'warning');
  }

  if (passNueva !== passConfirma) {
    return Swal.fire('Error', 'Las contraseñas nuevas no coinciden', 'error');
  }

  try {
    await apiFetch('/usuarios/cambiar-password', {
      method: 'POST',
      body: JSON.stringify({ passActual, passNueva }) 
    });

    const modalElement = document.getElementById('modalCambiarPassword');
    const modal = bootstrap.Modal.getInstance(modalElement) || new bootstrap.Modal(modalElement);
    modal.hide();
    document.getElementById('formCambiarPassword').reset();

    Swal.fire('¡Listo!', 'Tu contraseña ha sido actualizada', 'success');
  } catch (error) {
    Swal.fire('Error', error.message || 'No se pudo cambiar la contraseña', 'error');
  }
}

// Función para guardar la foto de perfil
async function guardarFoto() {
  const fileInput = document.getElementById('inputFotoPerfil');
  
  if (!fileInput.files || fileInput.files.length === 0) {
    return Swal.fire('Atención', 'Por favor selecciona una imagen', 'warning');
  }

  const formData = new FormData();
  formData.append('fotoPerfil', fileInput.files[0]);

  try {
    const token = getToken(); 
    const res = await fetch(`${API_URL}/usuarios/cambiar-foto`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    const data = await res.json();
    
    if (!res.ok) throw new Error(data.error || 'Error al subir la imagen');

    const user = getCurrentUser();
    if (user && data.foto_perfil) {
      user.foto_perfil = data.foto_perfil;
      localStorage.setItem('disfrazarte_user', JSON.stringify(user));
    }

    const modalElement = document.getElementById('modalCambiarFoto');
    const modal = bootstrap.Modal.getInstance(modalElement) || new bootstrap.Modal(modalElement);
    modal.hide();
    document.getElementById('formCambiarFoto').reset();

    Swal.fire('¡Genial!', 'Tu foto de perfil se actualizó', 'success');
    
    setTimeout(() => location.reload(), 1500);

  } catch (error) {
    Swal.fire('Error', error.message || 'No se pudo actualizar la foto', 'error');
  }
} 