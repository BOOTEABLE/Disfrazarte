const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const inventarioController = require('../controllers/inventarioController');

const router = Router();

router.use(authenticate);
router.get('/materiales', inventarioController.listarMateriales);
router.get('/alertas', inventarioController.alertas);
router.post('/materiales', authorize('GERENTE'), inventarioController.crearMaterial);
router.post('/materiales/:id/ingreso', authorize('GERENTE'), inventarioController.ingresarMaterial);
router.delete('/materiales/:id', authorize('GERENTE'), inventarioController.eliminarMaterial);

module.exports = router;
