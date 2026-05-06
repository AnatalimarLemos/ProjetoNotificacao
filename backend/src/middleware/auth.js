const jwt = require('jsonwebtoken');
const UsuarioModel = require('../models/UsuarioModel');

function autenticarToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const queryToken = req.query.token;
  const token = (authHeader && authHeader.split(' ')[1]) || queryToken;

  if (!token) {
    return res.status(401).json({ erro: 'Token de acesso não fornecido' });
  }

  try {
    const usuario = UsuarioModel.buscarPorToken(token);

    if (!usuario) {
      return res.status(403).json({ erro: 'Token inválido ou expirado' });
    }

    req.usuario = usuario;
    next();
  } catch (erro) {
    return res.status(403).json({ erro: 'Token inválido' });
  }
}

function gerarJWT(usuario) {
  return jwt.sign(
    { id: usuario.id, glpiId: usuario.glpi_id, nome: usuario.nome },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
}

module.exports = { autenticarToken, gerarJWT };
