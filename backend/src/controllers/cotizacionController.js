const pool = require('../config/db');

exports.listar = async (req, res) => {
  try {
    const { estado } = req.query;
    let { vendedor_id } = req.query;

    if (req.user.rol === 'VENDEDOR') {
      vendedor_id = req.user.id;
    }

    let sql = `
      SELECT c.id, c.estado, c.total_estimado, c.monto_anticipo, c.creado_en,
             cli.nombre_completo AS cliente, u.nombre_completo AS vendedor
      FROM cotizacion c
      JOIN cliente cli ON cli.id = c.cliente_id
      JOIN usuario u ON u.id = c.vendedor_id
      WHERE 1 = 1
    `;
    const params = [];
    if (vendedor_id) { sql += ' AND c.vendedor_id = ?'; params.push(vendedor_id); }
    if (estado)      { sql += ' AND c.estado = ?';      params.push(estado); }
    sql += ' ORDER BY c.creado_en DESC';

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('Error en listCotizaciones:', err);
    res.status(500).json({ error: 'Error al listar cotizaciones' });
  }
};

exports.crear = async (req, res) => {
  try {
    const { numero_doc, cliente_id, personaje, tamano, especificaciones, materiales, total_estimado } = req.body;
    const vendedor_id = req.usuario.id;
    
    if (!numero_doc || !cliente_id || !personaje || !tamano) {
      return res.status(400).json({ error: 'Faltan campos obligatorios: numero_doc, cliente_id, personaje, tamano' });
    }
    
    const [docExists] = await pool.query('SELECT id FROM documento WHERE numero_doc = ?', [numero_doc]);
    if (docExists.length > 0) {
      return res.status(409).json({ error: 'El número de documento ya existe' });
    }

    // 1. Llamamos al procedimiento almacenado con sus 6 parámetros originales
    const [result] = await pool.query('CALL sp_crear_cotizacion(?, ?, ?, ?, ?, ?)', [
      numero_doc, cliente_id, vendedor_id, personaje, tamano, especificaciones || null,
    ]);
    
    const cotizacion_id = result[0][0].cotizacion_id;

    // 2. Actualizamos el precio total y calculamos el anticipo del 50% con una consulta segura
    const precioFinal = parseFloat(total_estimado) || 0;
    const anticipoFinal = precioFinal * 0.50;
    
    await pool.query('UPDATE cotizacion SET total_estimado = ?, monto_anticipo = ? WHERE id = ?', [
      precioFinal, anticipoFinal, cotizacion_id
    ]);

    // 3. Insertamos los materiales si existen
    if (materiales && Array.isArray(materiales) && materiales.length > 0) {
      for (const mat of materiales) {
        await pool.query('CALL sp_agregar_material_cotizacion(?, ?, ?)', [
          cotizacion_id, mat.material_textil_id, mat.cantidad_requerida,
        ]);
      }
    }
    
    res.status(201).json({ id: cotizacion_id, estado: 'PENDIENTE' });
  } catch (err) {
    console.error('Error al crear cotización:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.agregarMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    const { material_textil_id, cantidad_requerida } = req.body;
    await pool.query('CALL sp_agregar_material_cotizacion(?, ?, ?)', [
      id, material_textil_id, cantidad_requerida,
    ]);
    res.status(201).json({ mensaje: 'Material agregado correctamente' });
  } catch (err) {
    console.error('Error al agregar material:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.aprobar = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT estado FROM cotizacion WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Cotización no encontrada' });
    }
    if (rows[0].estado !== 'PENDIENTE') {
      return res.status(400).json({ error: `No se puede aprobar una cotización en estado ${rows[0].estado}` });
    }
    await pool.query('CALL sp_aprobar_cotizacion(?)', [id]);
    res.json({ mensaje: 'Cotización aprobada, materiales descontados, estado EN_PRODUCCION' });
  } catch (err) {
    console.error('Error al aprobar cotización:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.obtener = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(`
      SELECT c.id, c.estado, c.total_estimado, c.monto_anticipo, c.creado_en,
             d.numero_doc, d.fecha_emision,
             cl.id AS cliente_id, cl.nombre_completo AS cliente_nombre, cl.telefono AS cliente_telefono,
             cl.email AS cliente_email, cl.ci_ruc AS cliente_ci_ruc,
             u.nombre_completo AS vendedor_nombre, u.email AS vendedor_email,
             b.personaje, b.tamano, b.especificaciones
      FROM cotizacion c
      JOIN documento d ON c.documento_id = d.id
      JOIN cliente cl ON c.cliente_id = cl.id
      JOIN usuario u ON c.vendedor_id = u.id
      JOIN botarga b ON b.cotizacion_id = c.id
      WHERE c.id = ?
    `, [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Cotización no encontrada' });
    }
    const [materiales] = await pool.query(`
      SELECT cm.id, cm.cantidad_requerida, cm.estado_reposicion, cm.cantidad_faltante,
             mt.tipo_tela, mt.cantidad_metros AS stock_actual, mt.nivel_minimo
      FROM cotizacion_material cm
      JOIN material_textil mt ON cm.material_textil_id = mt.id
      WHERE cm.cotizacion_id = ?
    `, [id]);
    res.json({ ...rows[0], materiales });
  } catch (err) {
    console.error('Error al obtener cotización:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};
exports.cancelar = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT estado FROM cotizacion WHERE id = ?', [id]);
    
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Cotización no encontrada' });
    }
    if (rows[0].estado !== 'PENDIENTE') {
      return res.status(400).json({ error: 'Solo se pueden cancelar cotizaciones en estado PENDIENTE' });
    }

    await pool.query('UPDATE cotizacion SET estado = "CANCELADA" WHERE id = ?', [id]);
    res.json({ mensaje: 'Cotización cancelada correctamente' });
  } catch (err) {
    console.error('Error al cancelar cotización:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};