const bcrypt = require('bcrypt');
const pool = require('../config/db');

exports.listar = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nombre_completo, email, rol, foto_perfil, activo, creado_en FROM usuario ORDER BY nombre_completo ASC'
    );
    res.json(rows);
  } catch (err) {
    console.error('Error al listar usuarios:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.crear = async (req, res) => {
  try {
    const { nombre_completo, email, password, rol } = req.body;
    if (!nombre_completo || !email || !password || !rol) {
      return res.status(400).json({ error: 'Todos los campos son obligatorios' });
    }
    if (!['GERENTE', 'VENDEDOR'].includes(rol)) {
      return res.status(400).json({ error: 'Rol inválido. Debe ser GERENTE o VENDEDOR' });
    }
    const [existing] = await pool.query('SELECT id FROM usuario WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'El email ya está registrado' });
    }
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);
    let foto_perfil = null;
    if (req.file) {
      foto_perfil = '/uploads/' + req.file.filename;
    }
    const [result] = await pool.query(
      'INSERT INTO usuario (nombre_completo, email, password_hash, rol, foto_perfil) VALUES (?, ?, ?, ?, ?)',
      [nombre_completo, email, password_hash, rol, foto_perfil]
    );
    res.status(201).json({
      id: result.insertId,
      nombre_completo,
      email,
      rol,
      foto_perfil,
      activo: true,
    });
  } catch (err) {
    console.error('Error al crear usuario:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.cambiarEstado = async (req, res) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;
    if (activo === undefined || activo === null) {
      return res.status(400).json({ error: 'El campo activo es obligatorio' });
    }
    await pool.query('UPDATE usuario SET activo = ? WHERE id = ?', [activo, id]);
    res.json({ mensaje: `Usuario ${activo ? 'activado' : 'desactivado'} correctamente` });
  } catch (err) {
    console.error('Error al cambiar estado:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};
exports.cambiarPassword = async (req, res) => {
  try {
    const { passActual, passNueva } = req.body;
    // req.usuario viene del token configurado en auth.js
    const usuarioId = req.usuario.id; 

    // 1. Buscar la contraseña actual encriptada en la BD
    const [rows] = await pool.query('SELECT password_hash FROM usuario WHERE id = ?', [usuarioId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    // 2. Comparar si la contraseña que ingresó coincide con la actual
    const match = await bcrypt.compare(passActual, rows[0].password_hash);
    if (!match) {
      return res.status(400).json({ error: 'La contraseña actual es incorrecta' });
    }

    // 3. Encriptar la nueva contraseña
    const salt = await bcrypt.genSalt(10);
    const nuevoHash = await bcrypt.hash(passNueva, salt);

    // 4. Guardar la nueva contraseña en la BD
    await pool.query('UPDATE usuario SET password_hash = ? WHERE id = ?', [nuevoHash, usuarioId]);
    res.json({ mensaje: 'Contraseña actualizada correctamente' });

  } catch (err) {
    console.error('Error al cambiar contraseña:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

exports.cambiarFoto = async (req, res) => {
  try {
    const usuarioId = req.usuario.id;

    if (!req.file) {
      return res.status(400).json({ error: 'No se seleccionó ninguna imagen' });
    }

    // Armar la ruta donde se guardó y actualizar la BD
    const foto_perfil = '/uploads/' + req.file.filename;
    await pool.query('UPDATE usuario SET foto_perfil = ? WHERE id = ?', [foto_perfil, usuarioId]);
    
    res.json({ mensaje: 'Foto de perfil actualizada exitosamente', foto_perfil });
  } catch (err) {
    console.error('Error al cambiar foto:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};