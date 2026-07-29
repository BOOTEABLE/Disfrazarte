const pool = require('../config/db');

exports.listarMateriales = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, tipo_tela, cantidad_metros, nivel_minimo, actualizado_en FROM material_textil ORDER BY tipo_tela ASC'
    );
    res.json(rows);
  } catch (err) {
    console.error('Error al listar materiales:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.ingresarMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    const { cantidad_metros } = req.body;
    if (!cantidad_metros || cantidad_metros <= 0) {
      return res.status(400).json({ error: 'La cantidad debe ser un número positivo' });
    }
    await pool.query('CALL sp_ingresar_material(?, ?)', [id, cantidad_metros]);
    const [rows] = await pool.query('SELECT id, tipo_tela, cantidad_metros, nivel_minimo FROM material_textil WHERE id = ?', [id]);
    res.json(rows[0]);
  } catch (err) {
    console.error('Error al ingresar material:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.alertas = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, tipo_tela, cantidad_metros, nivel_minimo FROM vw_alertas_stock_bajo');
    res.json(rows);
  } catch (err) {
    console.error('Error al consultar alertas:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.crearMaterial = async (req, res) => {
  try {
    const { tipo_tela, cantidad_metros, nivel_minimo } = req.body;
    if (!tipo_tela) {
      return res.status(400).json({ error: 'El tipo de tela es obligatorio' });
    }
    const [result] = await pool.query(
      'INSERT INTO material_textil (tipo_tela, cantidad_metros, nivel_minimo) VALUES (?, ?, ?)',
      [tipo_tela, cantidad_metros || 0, nivel_minimo || 5]
    );
    res.status(201).json({ id: result.insertId, tipo_tela, cantidad_metros: cantidad_metros || 0, nivel_minimo: nivel_minimo || 5 });
  } catch (err) {
    console.error('Error al crear material:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.eliminarMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM material_textil WHERE id = ?', [id]);
    res.json({ mensaje: 'Material eliminado' });
  } catch (err) {
    console.error('Error al eliminar material:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};
