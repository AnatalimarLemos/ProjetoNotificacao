const { obter } = require('../database/connection');

class ChamadoModel {
  static async criarOuAtualizar(dados) {
    const pool = obter();

    const result = await pool.query(
      `INSERT INTO chamados (glpi_id, titulo, descricao, status, prioridade, categoria, solicitante_id, tecnico_id, criado_em_glpi, atualizado_em_glpi)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (glpi_id) DO UPDATE SET
         titulo = EXCLUDED.titulo,
         descricao = EXCLUDED.descricao,
         status = EXCLUDED.status,
         prioridade = EXCLUDED.prioridade,
         categoria = EXCLUDED.categoria,
         solicitante_id = EXCLUDED.solicitante_id,
         tecnico_id = EXCLUDED.tecnico_id,
         atualizado_em_glpi = EXCLUDED.atualizado_em_glpi,
         sincronizado_em = CURRENT_TIMESTAMP
       RETURNING id`,
      [
        dados.glpiId,
        dados.titulo,
        dados.descricao || '',
        dados.status || '',
        dados.prioridade || '',
        dados.categoria || '',
        dados.solicitanteId || null,
        dados.tecnicoId || null,
        dados.criadoEmGlpi,
        dados.atualizadoEmGlpi
      ]
    );

    return result.rows[0].id;
  }

  static async buscarPorId(id) {
    const pool = obter();
    const result = await pool.query(`SELECT * FROM chamados WHERE id = $1`, [id]);
    return result.rows[0] || null;
  }

  static async buscarPorGlpiId(glpiId) {
    const pool = obter();
    const result = await pool.query(`SELECT * FROM chamados WHERE glpi_id = $1`, [glpiId]);
    return result.rows[0] || null;
  }
}

module.exports = ChamadoModel;
