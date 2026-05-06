const { obter } = require('../database/connection');

class NotificacaoModel {
  static async criar({ usuarioId, chamadoId, tipo, titulo, mensagem }) {
    const pool = obter();

    const result = await pool.query(
      `INSERT INTO notificacoes (usuario_id, chamado_id, tipo, titulo, mensagem)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [usuarioId, chamadoId, tipo, titulo, mensagem || '']
    );

    await this.registrarHistorico({ usuarioId, chamadoId, tipo, titulo, mensagem });

    return result.rows[0].id;
  }

  static async criarAgrupada({ usuarioId, chamadoId, tipo, titulo, mensagem, grupoId }) {
    const pool = obter();

    await pool.query(
      `INSERT INTO notificacoes (usuario_id, chamado_id, tipo, titulo, mensagem, agrupado, grupo_id)
       VALUES ($1, $2, $3, $4, $5, 1, $6)`,
      [usuarioId, chamadoId, tipo, titulo, mensagem || '', grupoId]
    );

    await this.registrarHistorico({ usuarioId, chamadoId, tipo, titulo, mensagem });
  }

  static async registrarHistorico({ usuarioId, chamadoId, tipo, titulo, mensagem }) {
    const pool = obter();
    await pool.query(
      `INSERT INTO historico_notificacoes (usuario_id, chamado_id, tipo, titulo, mensagem)
       VALUES ($1, $2, $3, $4, $5)`,
      [usuarioId, chamadoId, tipo, titulo, mensagem || '']
    );
  }

  static async jaEnviada(usuarioGlpiId, chamadoGlpiId, tipo) {
    const pool = obter();
    const result = await pool.query(
      `SELECT id FROM controle_notificacoes WHERE usuario_glpi_id = $1 AND chamado_glpi_id = $2 AND tipo = $3`,
      [usuarioGlpiId, chamadoGlpiId, tipo]
    );
    return result.rows.length > 0;
  }

  static async registrarControleComData(usuarioGlpiId, chamadoGlpiId, tipo, atualizadoEm) {
    const pool = obter();
    try {
      await pool.query(
        `INSERT INTO controle_notificacoes (usuario_glpi_id, chamado_glpi_id, tipo)
         VALUES ($1, $2, $3)`,
        [usuarioGlpiId, chamadoGlpiId, tipo]
      );
    } catch (erro) {
      if (!erro.message.includes('duplicate')) throw erro;
    }
  }

  static async buscarUltimaAtualizacao(usuarioGlpiId, chamadoGlpiId) {
    const pool = obter();
    const result = await pool.query(
      `SELECT c.atualizado_em_glpi FROM chamados c
       JOIN controle_notificacoes cn ON cn.chamado_glpi_id = c.glpi_id
       WHERE cn.usuario_glpi_id = $1 AND cn.chamado_glpi_id = $2
       ORDER BY cn.enviado_em DESC LIMIT 1`,
      [usuarioGlpiId, chamadoGlpiId]
    );
    return result.rows[0]?.atualizado_em_glpi || null;
  }

  static async buscarUltimaDataGlpiNotificada(usuarioGlpiId, chamadoGlpiId) {
    const pool = obter();
    const result = await pool.query(
      `SELECT c.atualizado_em_glpi FROM chamados c WHERE c.glpi_id = $1 LIMIT 1`,
      [chamadoGlpiId]
    );
    return result.rows[0]?.atualizado_em_glpi || null;
  }

  static async registrarControleAtualizacao(usuarioGlpiId, chamadoGlpiId) {
    const pool = obter();
    await pool.query(
      `DELETE FROM controle_notificacoes WHERE usuario_glpi_id = $1 AND chamado_glpi_id = $2`,
      [usuarioGlpiId, chamadoGlpiId]
    );
    try {
      await pool.query(
        `INSERT INTO controle_notificacoes (usuario_glpi_id, chamado_glpi_id, tipo)
         VALUES ($1, $2, 'atualizacao')`,
        [usuarioGlpiId, chamadoGlpiId]
      );
    } catch (erro) {
      if (!erro.message.includes('duplicate')) throw erro;
    }
  }

  static async registrarControle(usuarioGlpiId, chamadoGlpiId, tipo) {
    const pool = obter();
    try {
      await pool.query(
        `INSERT INTO controle_notificacoes (usuario_glpi_id, chamado_glpi_id, tipo)
         VALUES ($1, $2, $3)`,
        [usuarioGlpiId, chamadoGlpiId, tipo]
      );
    } catch (erro) {
      if (!erro.message.includes('duplicate')) throw erro;
    }
  }

  static async limparControleUsuarioChamado(usuarioGlpiId, chamadoGlpiId) {
    const pool = obter();
    await pool.query(
      `DELETE FROM controle_notificacoes WHERE usuario_glpi_id = $1 AND chamado_glpi_id = $2`,
      [usuarioGlpiId, chamadoGlpiId]
    );
  }

  static async buscarNaoLidas(usuarioId) {
    const pool = obter();
    const result = await pool.query(
      `SELECT n.*, c.titulo as chamado_titulo, c.glpi_id as chamado_glpi_id
       FROM notificacoes n
       JOIN chamados c ON n.chamado_id = c.id
       WHERE n.usuario_id = $1 AND n.lida = 0
       ORDER BY n.enviada_em DESC`,
      [usuarioId]
    );
    return result.rows;
  }

  static async marcarComoLida(id) {
    const pool = obter();
    await pool.query(
      `UPDATE notificacoes SET lida = 1, lida_em = CURRENT_TIMESTAMP WHERE id = $1`,
      [id]
    );
  }

  static async buscarHistorico(usuarioId, limite = 50, offset = 0) {
    const pool = obter();
    const result = await pool.query(
      `SELECT h.*, c.titulo as chamado_titulo, c.glpi_id as chamado_glpi_id,
              COALESCE(MAX(CASE WHEN n.lida = 1 THEN 1 ELSE 0 END), 0) as notificacao_lida
       FROM historico_notificacoes h
       JOIN chamados c ON h.chamado_id = c.id
       LEFT JOIN notificacoes n ON n.chamado_id = c.id AND n.usuario_id = h.usuario_id
       WHERE h.usuario_id = $1
       GROUP BY h.id
       ORDER BY h.enviada_em DESC
       LIMIT $2 OFFSET $3`,
      [usuarioId, limite, offset]
    );
    return result.rows;
  }

  static async buscarPorGrupo(grupoId) {
    const pool = obter();
    const result = await pool.query(
      `SELECT * FROM notificacoes WHERE grupo_id = $1 ORDER BY enviada_em ASC`,
      [grupoId]
    );
    return result.rows;
  }

  static async limparAntigas(dias) {
    const pool = obter();
    await pool.query(
      `DELETE FROM historico_notificacoes WHERE enviada_em < NOW() - INTERVAL '${dias} days'`
    );
    await pool.query(
      `DELETE FROM controle_notificacoes WHERE enviado_em < NOW() - INTERVAL '${dias} days'`
    );
  }
}

module.exports = NotificacaoModel;
