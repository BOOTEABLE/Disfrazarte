const pool = require('../config/db');

exports.ventas = async (req, res) => {
  try {
    const { desde, hasta, formato } = req.query;
    let query = `
      SELECT cv.id, d.numero_doc, cv.creado_en, cv.metodo_pago,
             cv.subtotal, cv.impuesto, cv.descuento, cv.total,
             cl.nombre_completo AS cliente, cl.ci_ruc,
             u.nombre_completo AS vendedor
      FROM comprobante_venta cv
      JOIN documento d ON cv.documento_id = d.id
      JOIN cliente cl ON cv.cliente_id = cl.id
      JOIN usuario u ON cv.vendedor_id = u.id
      WHERE 1=1
    `;
    const params = [];
    if (desde) {
      query += ' AND cv.creado_en >= ?';
      params.push(desde);
    }
    if (hasta) {
      query += ' AND cv.creado_en <= ?';
      params.push(hasta + ' 23:59:59');
    }
    query += ' ORDER BY cv.creado_en DESC';
    const [rows] = await pool.query(query, params);

    if (formato === 'csv') {
      const headers = ['ID', 'Documento', 'Fecha', 'MetodoPago', 'Subtotal', 'Impuesto', 'Descuento', 'Total', 'Cliente', 'CI/RUC', 'Vendedor'];
      const csvLines = [headers.join(',')];
      for (const r of rows) {
        csvLines.push([
          r.id, r.numero_doc, r.creado_en, r.metodo_pago,
          r.subtotal, r.impuesto, r.descuento, r.total,
          `"${r.cliente}"`, r.ci_ruc, `"${r.vendedor}"`,
        ].join(','));
      }
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=reporte_ventas.csv');
      return res.send(csvLines.join('\n'));
    }

    res.json(rows);
  } catch (err) {
    console.error('Error al generar reporte de ventas:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.resumen = async (req, res) => {
  try {
    const [ventasMes] = await pool.query(`
      SELECT COALESCE(SUM(total), 0) AS total_ventas, COUNT(*) AS cantidad_ventas
      FROM comprobante_venta
      WHERE MONTH(creado_en) = MONTH(CURDATE()) AND YEAR(creado_en) = YEAR(CURDATE())
    `);
    const [pendientes] = await pool.query(`
      SELECT COUNT(*) AS cantidad FROM cotizacion WHERE estado = 'PENDIENTE'
    `);
    const [alertas] = await pool.query(`SELECT COUNT(*) AS cantidad FROM vw_alertas_stock_bajo`);
    const [enProduccion] = await pool.query(`
      SELECT COUNT(*) AS cantidad FROM cotizacion WHERE estado = 'EN_PRODUCCION'
    `);
    res.json({
      ventas_mes: ventasMes[0].total_ventas,
      cantidad_ventas_mes: ventasMes[0].cantidad_ventas,
      cotizaciones_pendientes: pendientes[0].cantidad,
      alertas_stock_bajo: alertas[0].cantidad,
      cotizaciones_en_produccion: enProduccion[0].cantidad,
    });
  } catch (err) {
    console.error('Error al obtener resumen:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.ventasDiarias = async (req, res) => {
  try {
    const { desde, hasta } = req.query;
    let query = `
      SELECT DATE(creado_en) AS fecha, COUNT(*) AS cantidad, SUM(total) AS total
      FROM comprobante_venta
      WHERE 1=1
    `;
    const params = [];
    if (desde) {
      query += ' AND creado_en >= ?';
      params.push(desde);
    }
    if (hasta) {
      query += ' AND creado_en <= ?';
      params.push(hasta + ' 23:59:59');
    }
    query += ' GROUP BY DATE(creado_en) ORDER BY fecha ASC';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('Error al obtener ventas diarias:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};
