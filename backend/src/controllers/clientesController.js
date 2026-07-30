const pool = require('../config/db');

async function listClientes(req, res) {
  try {
    const { search } = req.query;
    let sql = `
      SELECT id, nombre_completo, telefono, email, ci_ruc, activo
      FROM cliente
      WHERE activo = TRUE
    `;
    const params = [];
    if (search) {
      sql += ' AND (nombre_completo LIKE ? OR ci_ruc LIKE ? OR telefono LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    sql += ' ORDER BY nombre_completo';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('Error en listClientes:', err);
    res.status(500).json({ error: 'Error al listar clientes' });
  }
}

async function createCliente(req, res) {
  try {
    const { nombre_completo, telefono, email, ci_ruc } = req.body;
    if (!nombre_completo || !telefono) {
      return res.status(400).json({ error: 'nombre_completo y telefono son obligatorios' });
    }
    const [result] = await pool.query(
      `INSERT INTO cliente (nombre_completo, telefono, email, ci_ruc, activo)
       VALUES (?, ?, ?, ?, TRUE)`,
      [nombre_completo, telefono, email || null, ci_ruc || null]
    );
    res.status(201).json({ id: result.insertId, mensaje: 'Cliente creado correctamente' });
  } catch (err) {
    console.error('Error en createCliente:', err);
    res.status(500).json({ error: 'Error al crear cliente' });
  }
}

async function updateCliente(req, res) {
  try {
    const { id } = req.params;
    const { nombre_completo, telefono, email, ci_ruc, activo } = req.body;
    const [existe] = await pool.query('SELECT id FROM cliente WHERE id = ?', [id]);
    if (existe.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }
    const campos = [];
    const valores = [];
    if (nombre_completo !== undefined) { campos.push('nombre_completo = ?'); valores.push(nombre_completo); }
    if (telefono !== undefined)        { campos.push('telefono = ?');        valores.push(telefono); }
    if (email !== undefined)           { campos.push('email = ?');           valores.push(email); }
    if (ci_ruc !== undefined)          { campos.push('ci_ruc = ?');          valores.push(ci_ruc); }
    if (activo !== undefined)          { campos.push('activo = ?');         valores.push(!!activo); }
    if (campos.length === 0) {
      return res.status(400).json({ error: 'No se enviaron campos para actualizar' });
    }
    valores.push(id);
    await pool.query(`UPDATE cliente SET ${campos.join(', ')} WHERE id = ?`, valores);
    res.json({ mensaje: 'Cliente actualizado correctamente' });
  } catch (err) {
    console.error('Error en updateCliente:', err);
    res.status(500).json({ error: 'Error al actualizar cliente' });
  }
}

module.exports = { listClientes, createCliente, updateCliente };
