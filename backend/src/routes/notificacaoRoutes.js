const express = require('express');
const router = express.Router();
const NotificacaoController = require('../controllers/NotificacaoController');
const { autenticarToken } = require('../middleware/auth');

router.use(autenticarToken);

router.get('/nao-lidas', NotificacaoController.buscarNaoLidas);
router.get('/historico', NotificacaoController.buscarHistorico);
router.put('/:id/lida', NotificacaoController.marcarComoLida);
router.put('/todas-lidas', NotificacaoController.marcarTodasComoLidas);

module.exports = router;
