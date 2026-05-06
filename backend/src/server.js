require('dotenv').config();
process.env.TZ = 'America/Manaus';

const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { executarMigrations } = require('./database/migrations');
const { conectar, fechar } = require('./database/connection');
const webSocketService = require('./services/WebSocketService');
const notificacaoService = require('./services/NotificacaoService');
const glpiService = require('./services/GlpiService');
const authRoutes = require('./routes/authRoutes');
const notificacaoRoutes = require('./routes/notificacaoRoutes');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { erro: 'Muitas requisições, tente novamente mais tarde.' }
});
app.use('/api/', limiter);

app.use('/api/auth', authRoutes);
app.use('/api/notificacoes', notificacaoRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

async function inicializar() {
  try {
    await conectar();
    await executarMigrations();

    const io = webSocketService.inicializar(server);
    notificacaoService.iniciarAgrupamento(io);

    server.listen(PORT, () => {
      console.log(`[Server] GLPI Notify Desk rodando na porta ${PORT}`);
      console.log(`[Server] API: http://localhost:${PORT}/api`);
    });

    await iniciarPollingGlpi(io);
  } catch (erro) {
    console.error('[Server] Erro na inicialização:', erro.message);
    process.exit(1);
  }
}

let intervaloPolling = null;
let glpiConectado = false;

async function iniciarPollingGlpi(io) {
  const intervalo = (parseInt(process.env.GLPI_POLL_INTERVAL) || 30) * 1000;

  console.log(`[Polling] Consulta ao GLPI a cada ${intervalo / 1000}s`);

  async function consultar() {
    try {
      if (!glpiConectado) {
        try {
          await glpiService.initSession();
          glpiConectado = true;
          console.log('[Polling] GLPI conectado. Iniciando consultas.');
        } catch (erro) {
          console.warn(`[Polling] GLPI indisponível. Tentando novamente em ${intervalo / 1000}s...`);
          return;
        }
      }

      const chamados = await glpiService.buscarChamadosAtualizados();
      if (chamados.length > 0) {
        console.log(`[Polling] ${chamados.length} chamados atualizados encontrados.`);
        try {
          const count = await notificacaoService.processarAtualizacoesChamados(chamados, io);
          console.log(`[Polling] Notificações geradas: ${count}`);
        } catch (erroNotif) {
          console.error('[Polling] Erro no serviço de notificação:', erroNotif.message);
          console.error('[Polling] Stack:', erroNotif.stack);
        }
      }
    } catch (erro) {
      console.error('[Polling] Erro na consulta:', erro.message);
    }
  }

  consultar();
  intervaloPolling = setInterval(consultar, intervalo);
}

process.on('SIGTERM', async () => {
  console.log('[Server] Encerrando...');
  notificacaoService.pararAgrupamento();
  if (intervaloPolling) clearInterval(intervaloPolling);
  await glpiService.encerrarSessao();
  fechar();
  server.close(() => process.exit(0));
});

process.on('SIGINT', async () => {
  console.log('[Server] Encerrando...');
  notificacaoService.pararAgrupamento();
  if (intervaloPolling) clearInterval(intervaloPolling);
  await glpiService.encerrarSessao();
  fechar();
  server.close(() => process.exit(0));
});

process.on('unhandledRejection', (razao, promise) => {
  console.error('[Server] Unhandled Rejection:', razao);
});

process.on('uncaughtException', (erro) => {
  console.error('[Server] Uncaught Exception:', erro.message);
});

inicializar();
