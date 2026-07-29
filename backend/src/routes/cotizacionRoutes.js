const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const cotizacionController = require('../controllers/cotizacionController');

const router = Router();

router.use(authenticate);
router.get('/', cotizacionController.listar);
router.post('/', cotizacionController.crear);
router.get('/:id', cotizacionController.obtener);
router.post('/:id/materiales', cotizacionController.agregarMaterial);
router.post('/:id/aprobar', cotizacionController.aprobar);

module.exports = router;
