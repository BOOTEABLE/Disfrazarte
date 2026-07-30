const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { listClientes, createCliente, updateCliente } = require('../controllers/clientesController');

router.get('/', authenticate, authorize('GERENTE', 'VENDEDOR'), listClientes);
router.post('/', authenticate, authorize('GERENTE', 'VENDEDOR'), createCliente);
router.patch('/:id', authenticate, authorize('GERENTE', 'VENDEDOR'), updateCliente);

module.exports = router;
