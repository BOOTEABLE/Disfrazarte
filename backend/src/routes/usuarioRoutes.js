const { Router } = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs'); // <--- 1. Importar el módulo de sistema de archivos
const { authenticate, authorize } = require('../middleware/auth');
const usuarioController = require('../controllers/usuarioController');

const router = Router();

// Definir la ruta de la carpeta uploads (afuera de src, dentro de backend)
const uploadDir = path.join(__dirname, '..', '..', 'uploads');

// 2. Crear la carpeta automáticamente si no existe
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configuración de multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// 1. Autenticación (Requerida para TODO)
router.use(authenticate);

// 2. Rutas de Perfil (Disponibles para Vendedor y Gerente)
router.post('/cambiar-password', usuarioController.cambiarPassword);
router.post('/cambiar-foto', upload.single('fotoPerfil'), usuarioController.cambiarFoto);

// 3. Autorización estricta (De aquí para abajo, SOLO GERENTE)
router.use(authorize('GERENTE'));

// 4. Rutas Administrativas
router.get('/', usuarioController.listar);
router.post('/', upload.single('foto'), usuarioController.crear);
router.patch('/:id/estado', usuarioController.cambiarEstado);

module.exports = router;
// actualizar ruta