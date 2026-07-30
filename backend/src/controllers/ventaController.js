const pool = require('../config/db');

exports.listar = async (req, res) => {
  try {
    const { fecha_desde, fecha_hasta } = req.query;
    let { vendedor_id } = req.query;

    if (req.user.rol === 'VENDEDOR') {
      vendedor_id = req.user.id;
    }

    let sql = `
      SELECT v.id, v.metodo_pago, v.subtotal, v.impuesto, v.descuento, v.total, v.creado_en,
             cli.nombre_completo AS cliente, u.nombre_completo AS vendedor
      FROM comprobante_venta v
      JOIN cliente cli ON cli.id = v.cliente_id
      JOIN usuario u ON u.id = v.vendedor_id
      WHERE 1 = 1
    `;
    const params = [];
    
    if (vendedor_id)  { sql += ' AND v.vendedor_id = ?';  params.push(vendedor_id); }
    
    // AQUÍ ESTÁ LA CORRECCIÓN: Agregamos DATE() para ignorar las horas
    if (fecha_desde)  { sql += ' AND DATE(v.creado_en) >= ?';   params.push(fecha_desde); }
    if (fecha_hasta)  { sql += ' AND DATE(v.creado_en) <= ?';   params.push(fecha_hasta); }
    
    sql += ' ORDER BY v.creado_en DESC';

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('Error en listVentas:', err);
    res.status(500).json({ error: 'Error al listar ventas' });
  }
};

exports.generar = async (req, res) => {
  try {
    const { cotizacion_id, metodo_pago, monto_pagado, descuento, numero_doc } = req.body;
    const vendedor_id = req.usuario.id;
    if (!cotizacion_id || !metodo_pago || monto_pagado === undefined || !numero_doc) {
      return res.status(400).json({
        error: 'Faltan campos obligatorios: cotizacion_id, metodo_pago, monto_pagado, numero_doc',
      });
    }
    const [docExists] = await pool.query('SELECT id FROM documento WHERE numero_doc = ?', [numero_doc]);
    if (docExists.length > 0) {
      return res.status(409).json({ error: 'El número de documento ya existe' });
    }
    const [rows] = await pool.query(
      'SELECT estado, total_estimado, monto_anticipo FROM cotizacion WHERE id = ?',
      [cotizacion_id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Cotización no encontrada' });
    }
    if (rows[0].estado !== 'EN_PRODUCCION') {
      return res.status(400).json({
        error: `La cotización debe estar EN_PRODUCCION para generar venta. Estado actual: ${rows[0].estado}`,
      });
    }
    const [result] = await pool.query('CALL sp_generar_venta(?, ?, ?, ?, ?, ?)', [
      numero_doc, cotizacion_id, vendedor_id, metodo_pago, monto_pagado, descuento || 0,
    ]);
    const respuesta = result[0][0];
    if (respuesta.resultado === 'ORDEN_PAUSADA_MONTO_INSUFICIENTE') {
      return res.status(409).json({
        error: 'Monto pagado menor al anticipo. La orden fue pausada.',
        resultado: 'ORDEN_PAUSADA_MONTO_INSUFICIENTE',
        anticipo_requerido: rows[0].monto_anticipo,
      });
    }
    res.status(201).json({
      comprobante_venta_id: respuesta.comprobante_venta_id,
      total: respuesta.total,
    });
  } catch (err) {
    console.error('Error al generar venta:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.obtener = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(`
      SELECT cv.id, cv.metodo_pago, cv.subtotal, cv.impuesto, cv.descuento, cv.total, cv.creado_en,
             d.numero_doc, d.fecha_emision,
             cl.id AS cliente_id, cl.nombre_completo AS cliente_nombre, cl.telefono AS cliente_telefono,
             cl.email AS cliente_email, cl.ci_ruc AS cliente_ci_ruc,
             u.nombre_completo AS vendedor_nombre, u.email AS vendedor_email,
             c.id AS cotizacion_id, c.total_estimado AS cotizacion_total
      FROM comprobante_venta cv
      JOIN documento d ON cv.documento_id = d.id
      JOIN cliente cl ON cv.cliente_id = cl.id
      JOIN usuario u ON cv.vendedor_id = u.id
      JOIN cotizacion c ON cv.cotizacion_id = c.id
      WHERE cv.id = ?
    `, [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Comprobante no encontrado' });
    }
    const [detalles] = await pool.query(`
      SELECT dv.descripcion, dv.cantidad, dv.precio_unitario, dv.subtotal_linea
      FROM detalle_venta dv
      WHERE dv.comprobante_venta_id = ?
    `, [id]);
    res.json({ ...rows[0], detalles });
  } catch (err) {
    console.error('Error al obtener venta:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};
