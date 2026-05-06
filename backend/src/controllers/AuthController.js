const UsuarioModel = require('../models/UsuarioModel');
const { gerarJWT } = require('../middleware/auth');
const glpiService = require('../services/GlpiService');

class AuthController {
  async login(req, res) {
    try {
      const { login, senha } = req.body;

      console.log(`[AuthController] Tentativa de login GLPI: ${login}`);

      if (!login || !senha) {
        return res.status(400).json({ erro: 'Login e senha são obrigatórios' });
      }

      const validacao = await glpiService.validarCredenciais(login, senha);

      if (!validacao.valido) {
        console.log(`[AuthController] Credenciais GLPI inválidas para: ${login}`);
        return res.status(401).json({ erro: 'Credenciais GLPI inválidas. Verifique seu login e senha.' });
      }

      let usuario = await UsuarioModel.buscarPorGlpiId(validacao.glpiId);

      if (!usuario) {
        console.log(`[AuthController] Criando conta local para usuário GLPI: ${validacao.nome}`);
        usuario = await UsuarioModel.criar({
          glpiId: validacao.glpiId,
          nome: validacao.nome,
          email: validacao.email,
          senha: null
        });
      }

      const tokenJwt = gerarJWT(usuario);

      console.log(`[AuthController] Login GLPI bem-sucedido: ${usuario.nome} (GLPI id=${validacao.glpiId})`);

      res.json({
        usuario: {
          id: usuario.id,
          nome: usuario.nome,
          email: usuario.email,
          glpiId: usuario.glpi_id
        },
        token: usuario.token_acesso,
        jwt: tokenJwt
      });
    } catch (erro) {
      console.error('[AuthController] Erro no login:', erro.message);
      res.status(500).json({ erro: 'Erro interno do servidor' });
    }
  }

  async me(req, res) {
    const usuario = req.usuario;

    res.json({
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      glpiId: usuario.glpi_id,
      ativo: usuario.ativo
    });
  }
}

module.exports = new AuthController();
