const { obter } = require('../database/connection');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

class UsuarioModel {
  static async criar({ glpiId, nome, email, senha }) {
    const pool = obter();
    const tokenAcesso = uuidv4();
    const senhaHash = senha ? await bcrypt.hash(senha, 10) : null;

    const result = await pool.query(
      `INSERT INTO usuarios (glpi_id, nome, email, senha, token_acesso) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [glpiId, nome, email, senhaHash, tokenAcesso]
    );

    return result.rows[0];
  }

  static async buscarPorToken(token) {
    const pool = obter();
    const result = await pool.query(`SELECT * FROM usuarios WHERE token_acesso = $1 AND ativo = 1`, [token]);
    return result.rows[0] || null;
  }

  static async buscarPorGlpiId(glpiId) {
    const pool = obter();
    const result = await pool.query(`SELECT * FROM usuarios WHERE glpi_id = $1`, [glpiId]);
    return result.rows[0] || null;
  }

  static async buscarPorEmail(email) {
    const pool = obter();
    const result = await pool.query(`SELECT * FROM usuarios WHERE email = $1`, [email]);
    return result.rows[0] || null;
  }

  static async buscarPorId(id) {
    const pool = obter();
    const result = await pool.query(`SELECT * FROM usuarios WHERE id = $1`, [id]);
    return result.rows[0] || null;
  }

  static async atualizarToken(glpiId, novoToken) {
    const pool = obter();
    await pool.query(`UPDATE usuarios SET token_acesso = $1, atualizado_em = CURRENT_TIMESTAMP WHERE glpi_id = $2`, [novoToken, glpiId]);
  }

  static async listarAtivos() {
    const pool = obter();
    const result = await pool.query(`SELECT * FROM usuarios WHERE ativo = 1`);
    return result.rows;
  }

  static async autenticar(email, senha) {
    const usuario = await this.buscarPorEmail(email);
    if (!usuario || !usuario.senha) return null;
    const senhaValida = await bcrypt.compare(senha, usuario.senha);
    return senhaValida ? usuario : null;
  }
}

module.exports = UsuarioModel;
