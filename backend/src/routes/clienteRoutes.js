const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const clienteController = require('../controllers/clienteController');

const router = Router();

router.use(authenticate);
router.get('/', clienteController.listar);
router.post('/', clienteController.crear);

module.exports = router;
