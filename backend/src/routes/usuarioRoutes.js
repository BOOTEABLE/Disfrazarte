const { Router } = require('express');
const multer = require('multer');
const path = require('path');
const { authenticate, authorize } = require('../middleware/auth');
const usuarioController = require('../controllers/usuarioController');

const router = Router();

// Configuración de multer para guardar la imagen en la carpeta uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', '..', 'uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

router.use(authenticate);
router.use(authorize('GERENTE'));

router.get('/', usuarioController.listar);
router.post('/', upload.single('foto'), usuarioController.crear);
router.patch('/:id/estado', usuarioController.cambiarEstado);

module.exports = router;