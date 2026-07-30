# 🎃 Disfrazarte - Sistema Web de Gestión y Ventas

Sistema web completo desarrollado para la gestión de inventario textil, control de cotizaciones, punto de venta (POS), gestión de empleados y generación de reportes gerenciales.

🌐 **Enlace en Producción (Frontend):** [https://disfrazarte-ten.vercel.app/](https://disfrazarte-ten.vercel.app/)

---

## 🚀 Tecnologías Utilizadas

Este proyecto utiliza una arquitectura separada entre Frontend y Backend:

* **Frontend:** HTML5, CSS3, JavaScript (Vanilla), Bootstrap 5.
* **Backend:** Node.js, Express.js.
* **Base de Datos:** MySQL.
* **Seguridad y Autenticación:** JWT (JSON Web Tokens), Bcryptjs para el cifrado de contraseñas.
* **Despliegue (Cloud):** 
  * **Frontend:** Vercel ([https://disfrazarte-ten.vercel.app/](https://disfrazarte-ten.vercel.app/))
  * **Backend & Base de Datos:** Railway (`https://disfrazarte-production.up.railway.app`)

---

## 📋 Módulos del Sistema

1. **Autenticación y Roles:**
   * Control de acceso basado en roles (**Gerente** y **Vendedor**).
   * Cifrado seguro de credenciales.
2. **Dashboard Gerencial:**
   * Indicadores clave (KPIs), métricas de ventas y gráficos en tiempo real.
   * Alertas automáticas de stock bajo en materiales textiles.
3. **Gestión de Clientes:**
   * Registro, edición y control de estado de clientes.
4. **Cotizaciones y Ventas / POS:**
   * Creación de cotizaciones y facturación con cálculo automático de totales, subtotal e IVA.
5. **Inventario Textil:**
   * Control de metros disponibles, niveles mínimos y registro de entradas de materiales.
6. **Reportes:**
   * Filtrado de ventas por rangos de fecha y exportación de informes.
7. **Gestión de Empleados (Solo Gerente):**
   * Control de personal, altas y desactivación de usuarios.

---

## ⚙️ Instalación y Ejecución Local

Si deseas clonar y ejecutar este proyecto en tu propia computadora, sigue estos pasos:

### 1. Clonar el repositorio
```bash
git clone [https://github.com/BOOTEABLE/Disfrazarte.git](https://github.com/BOOTEABLE/Disfrazarte.git)
cd Disfrazarte
