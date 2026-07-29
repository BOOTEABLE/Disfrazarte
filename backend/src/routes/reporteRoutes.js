const { Router } = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const reporteController = require('../controllers/reporteController');

const router = Router();

router.use(authenticate);
router.use(authorize('GERENTE'));
router.get('/ventas', reporteController.ventas);
router.get('/resumen', reporteController.resumen);
router.get('/ventas-diarias', reporteController.ventasDiarias);

module.exports = router;
