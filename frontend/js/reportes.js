document.addEventListener('DOMContentLoaded', function () {
  const hoy = new Date();
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  document.getElementById('repDesde').value = inicioMes.toISOString().split('T')[0];
  document.getElementById('repHasta').value = hoy.toISOString().split('T')[0];
});

async function generarReporte() {
  try {
    const desde = document.getElementById('repDesde').value;
    const hasta = document.getElementById('repHasta').value;
    const formato = document.getElementById('repFormato').value;
    let url = `/reportes/ventas?desde=${desde}&hasta=${hasta}`;
    if (formato === 'csv') {
      url += '&formato=csv';
      const csv = await apiFetch(url);
      const blob = new Blob([csv], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `reporte_ventas_${desde}_${hasta}.csv`;
      a.click();
      showToast('Reporte CSV descargado', 'success');
      return;
    }
    const data = await apiFetch(url);
    const tbody = document.getElementById('reporteTableBody');
    if (data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No hay ventas en el período seleccionado</td></tr>';
      document.getElementById('btnExportPdf').classList.add('d-none');
      return;
    }
    tbody.innerHTML = data.map(v => `
      <tr>
        <td>${v.numero_doc}</td>
        <td>${v.cliente}</td>
        <td>${v.vendedor}</td>
        <td>${formatMoney(v.subtotal)}</td>
        <td>${formatMoney(v.impuesto)}</td>
        <td>${formatMoney(v.descuento)}</td>
        <td><strong>${formatMoney(v.total)}</strong></td>
        <td>${new Date(v.creado_en).toLocaleDateString()}</td>
      </tr>
    `).join('');
    document.getElementById('btnExportPdf').classList.remove('d-none');
    window._reporteData = data;
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

function exportarReportePDF() {
  const table = document.querySelector('#reporteTableBody').closest('.table-responsive');
  const opt = {
    margin: [0.5, 0.5, 0.5, 0.5],
    filename: `reporte_ventas.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'in', format: 'letter', orientation: 'landscape' },
  };
  html2pdf().set(opt).from(table).save();
}
