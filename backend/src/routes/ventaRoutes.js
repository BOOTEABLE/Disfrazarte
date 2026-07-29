const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const ventaController = require('../controllers/ventaController');

const router = Router();

router.use(authenticate);
router.get('/', ventaController.listar);
router.post('/', ventaController.generar);
router.get('/:id', ventaController.obtener);

module.exports = router;
