const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const UsuarioModel = require('../models/UsuarioModel');

class WebSocketService {
  constructor() {
    this.io = null;
  }

  inicializar(server) {
    this.io = new Server(server, {
      cors: {
        origin: process.env.CORS_ORIGIN || '*',
        methods: ['GET', 'POST']
      },
      pingTimeout: 60000,
      pingInterval: 25000
    });

    this.io.on('connection', (socket) => {
      console.log('[WebSocket] Cliente conectado:', socket.id);

      this.configurarAutenticacao(socket);
      this.configurarEventos(socket);

      socket.on('disconnect', () => {
        console.log('[WebSocket] Cliente desconectado:', socket.id);
      });
    });

    console.log('[WebSocket] Servidor inicializado.');
    return this.io;
  }

  configurarAutenticacao(socket) {
    socket.use(async (packet, next) => {
      if (packet[0] === 'autenticar') {
        const dados = packet[1];

        try {
          console.log(`[WebSocket] Tentativa de autenticação socket:`, dados ? 'dados recebidos' : 'sem dados');

          let usuario = null;

          if (dados?.token) {
            usuario = UsuarioModel.buscarPorToken(dados.token);
          } else if (dados?.jwt) {
            const decodificado = jwt.verify(dados.jwt, process.env.JWT_SECRET);
            usuario = UsuarioModel.buscarPorId(decodificado.id);
          }

          if (!usuario) {
            console.log('[WebSocket] Token inválido na autenticação socket');
            socket.emit('erro_autenticacao', { mensagem: 'Token inválido' });
            socket.disconnect(true);
            return;
          }

          socket.usuario = usuario;
          socket.join(`usuario_${usuario.id}`);
          socket.emit('autenticacao_sucesso', {
            usuario: {
              id: usuario.id,
              nome: usuario.nome,
              email: usuario.email
            }
          });

          console.log(`[WebSocket] Usuário autenticado: ${usuario.nome} (${usuario.id})`);
        } catch (erro) {
          console.error('[WebSocket] Erro na autenticação:', erro.message);
          socket.emit('erro_autenticacao', { mensagem: 'Falha na autenticação' });
          socket.disconnect(true);
        }
      }
      next();
    });
  }

  configurarEventos(socket) {
    socket.on('marcar_lida', async (dados) => {
      try {
        const NotificacaoModel = require('../models/NotificacaoModel');
        NotificacaoModel.marcarComoLida(dados.notificacaoId);
        socket.emit('notificacao_marcada', { id: dados.notificacaoId });
      } catch (erro) {
        socket.emit('erro', { mensagem: 'Erro ao marcar notificação' });
      }
    });

    socket.on('buscar_historico', async (dados) => {
      try {
        const NotificacaoModel = require('../models/NotificacaoModel');
        const historico = NotificacaoModel.buscarHistorico(
          socket.usuario.id,
          dados.limite || 50,
          dados.offset || 0
        );
        socket.emit('historico', { itens: historico });
      } catch (erro) {
        socket.emit('erro', { mensagem: 'Erro ao buscar histórico' });
      }
    });

    socket.on('buscar_nao_lidas', async () => {
      try {
        const NotificacaoModel = require('../models/NotificacaoModel');
        const naoLidas = NotificacaoModel.buscarNaoLidas(socket.usuario.id);
        socket.emit('nao_lidas', { itens: naoLidas });
      } catch (erro) {
        socket.emit('erro', { mensagem: 'Erro ao buscar notificações não lidas' });
      }
    });
  }

  getIo() {
    return this.io;
  }
}

module.exports = new WebSocketService();
