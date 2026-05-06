const NotificacaoModel = require('../models/NotificacaoModel');

class NotificacaoController {
  async buscarNaoLidas(req, res) {
    try {
      const naoLidas = await NotificacaoModel.buscarNaoLidas(req.usuario.id);
      res.json({ itens: naoLidas, total: naoLidas.length });
    } catch (erro) {
      console.error('[NotificacaoController] Erro:', erro.message);
      res.status(500).json({ erro: 'Erro ao buscar notificações' });
    }
  }

  async marcarComoLida(req, res) {
    try {
      const { id } = req.params;
      await NotificacaoModel.marcarComoLida(id);
      res.json({ sucesso: true });
    } catch (erro) {
      console.error('[NotificacaoController] Erro:', erro.message);
      res.status(500).json({ erro: 'Erro ao marcar notificação' });
    }
  }

  async marcarTodasComoLidas(req, res) {
    try {
      const naoLidas = await NotificacaoModel.buscarNaoLidas(req.usuario.id);
      for (const notificacao of naoLidas) {
        await NotificacaoModel.marcarComoLida(notificacao.id);
      }
      res.json({ sucesso: true, total: naoLidas.length });
    } catch (erro) {
      console.error('[NotificacaoController] Erro:', erro.message);
      res.status(500).json({ erro: 'Erro ao marcar notificações' });
    }
  }

  async buscarHistorico(req, res) {
    try {
      const { limite = 50, offset = 0 } = req.query;
      const historico = await NotificacaoModel.buscarHistorico(
        req.usuario.id,
        parseInt(limite),
        parseInt(offset)
      );
      console.log('[NotificacaoController] Histórico para usuário', req.usuario.id, ':', JSON.stringify(historico.slice(0, 3)));
      res.json({ itens: historico });
    } catch (erro) {
      console.error('[NotificacaoController] Erro:', erro.message);
      res.status(500).json({ erro: 'Erro ao buscar histórico' });
    }
  }
}

module.exports = new NotificacaoController();
