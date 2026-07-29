const pool = require('../config/db');

exports.listar = async (req, res) => {
  try {
    const { search } = req.query;
    let query = 'SELECT id, nombre_completo, telefono, email, ci_ruc, creado_en FROM cliente';
    const params = [];
    if (search) {
      query += ' WHERE nombre_completo LIKE ? OR telefono LIKE ? OR ci_ruc LIKE ?';
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    query += ' ORDER BY nombre_completo ASC';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('Error al listar clientes:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.crear = async (req, res) => {
  try {
    const { nombre_completo, telefono, email, ci_ruc } = req.body;
    if (!nombre_completo || !telefono) {
      return res.status(400).json({ error: 'Nombre y teléfono son obligatorios' });
    }
    const [result] = await pool.query(
      'INSERT INTO cliente (nombre_completo, telefono, email, ci_ruc) VALUES (?, ?, ?, ?)',
      [nombre_completo, telefono, email || null, ci_ruc || null]
    );
    res.status(201).json({ id: result.insertId, nombre_completo, telefono, email, ci_ruc });
  } catch (err) {
    console.error('Error al crear cliente:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};
