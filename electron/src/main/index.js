const { app, BrowserWindow, Tray, Menu, Notification, shell, ipcMain, nativeImage } = require('electron');
const path = require('path');
const { io } = require('socket.io-client');
const axios = require('axios');
const AutoLaunch = require('auto-launch');

let mainWindow = null;
let tray = null;
let socket = null;
let config = {
  servidorUrl: 'http://localhost:3000',
  token: '',
  somAtivado: true,
  autoIniciar: true,
  notificacoesAtivadas: true,
  urlGlpi: 'https://servicosti.seduc.am.gov.br'
};

const configPath = path.join(app.getPath('userData'), 'config.json');

function carregarConfig() {
  try {
    const fs = require('fs');
    if (fs.existsSync(configPath)) {
      const dados = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      config = { ...config, ...dados };
      console.log('[Config] Carregada:', JSON.stringify(config));
    } else {
      console.log('[Config] Nenhum arquivo salvo, usando padrão:', JSON.stringify(config));
    }
  } catch (erro) {
    console.error('[Config] Erro ao carregar:', erro.message);
  }
}

function salvarConfig() {
  try {
    const fs = require('fs');
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  } catch (erro) {
    console.error('[Config] Erro ao salvar:', erro.message);
  }
}

function conectarWebSocket() {
  if (socket?.connected) return;
  if (!config.token || !config.servidorUrl) return;

  socket = io(config.servidorUrl, {
    transports: ['websocket'],
    reconnection: true,
    reconnectionDelay: 3000,
    reconnectionAttempts: 10
  });

  socket.on('connect', () => {
    console.log('[WebSocket] Conectado ao servidor.');
    socket.emit('autenticar', { token: config.token });
  });

  socket.on('autenticacao_sucesso', (dados) => {
    console.log('[WebSocket] Autenticado como:', dados.usuario.nome);
    if (mainWindow) {
      mainWindow.webContents.send('autenticacao_sucesso', dados);
    }
  });

  socket.on('nova_notificacao', (dados) => {
    exibirNotificacaoWindows(dados);
    if (mainWindow) {
      mainWindow.webContents.send('nova_notificacao', dados);
    }
  });

  socket.on('erro_autenticacao', (erro) => {
    console.error('[WebSocket] Erro:', erro.mensagem);
    if (mainWindow) {
      mainWindow.webContents.send('erro_autenticacao', erro);
    }
  });

  socket.on('disconnect', () => {
    console.log('[WebSocket] Desconectado.');
  });
}

function exibirNotificacaoWindows(dados) {
  if (!config.notificacoesAtivadas) {
    console.log('[Notificacao] Notificações desativadas pelo usuário.');
    return;
  }

  if (config.somAtivado) {
    tocarSom();
  }

  let momentoClick = 0;

  const notificacao = new Notification({
    title: dados.agrupada ? dados.titulo : dados.titulo,
    body: dados.agrupada ? dados.mensagem : dados.mensagem,
    icon: path.join(__dirname, '../../assets/icon.png'),
    silent: !config.somAtivado
  });

  notificacao.on('click', () => {
    momentoClick = Date.now();
    if (dados.agrupada && dados.chamados) {
      abrirPrimeiroChamado(dados.chamados);
    } else if (dados.chamadoGlpiId) {
      abrirChamado(dados.chamadoGlpiId);
    }
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  notificacao.on('close', () => {
    const decorrido = Date.now() - momentoClick;
    if (momentoClick === 0 || decorrido > 500) {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.send('navegar', 'tela-principal');
      }
    }
  });

  notificacao.show();
}

function abrirChamado(chamadoGlpiId) {
  console.log(`[Chamado] Tentando abrir chamado GLPI id=${chamadoGlpiId}`);
  console.log(`[Chamado] URL do GLPI configurada: ${config.urlGlpi}`);

  if (config.urlGlpi && chamadoGlpiId) {
    const url = `${config.urlGlpi}/front/ticket.form.php?id=${chamadoGlpiId}`;
    console.log(`[Chamado] Abrindo URL: ${url}`);
    shell.openExternal(url);
  } else {
    console.warn('[Chamado] URL do GLPI ou ID ausente.');
  }
}

function abrirPrimeiroChamado(chamados) {
  if (chamados?.length > 0) {
    abrirChamado(chamados[0].glpiId);
  }
}

function tocarSom() {
  try {
    const somPath = path.join(__dirname, '../../assets/notification.mp3');
    const fs = require('fs');
    if (fs.existsSync(somPath)) {
      const { exec } = require('child_process');
      exec(`powershell -c "(New-Object Media.SoundPlayer '${somPath.replace(/'/g, "''")}').PlaySync()"`);
    }
  } catch (erro) {
    console.error('[Som] Erro ao tocar:', erro.message);
  }
}

function criarTray() {
  const iconPath = path.join(__dirname, '../../assets/tray-icon.png');
  const fs = require('fs');

  if (!fs.existsSync(iconPath)) {
    console.warn('[Tray] Ícone não encontrado em:', iconPath);
    tray = new Tray(nativeImage.createEmpty());
  } else {
    tray = new Tray(nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 }));
  }

  const menuContexto = Menu.buildFromTemplate([
    {
      label: 'Abrir GLPI Notify Desk',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      }
    },
    {
      label: 'Verificar notificações',
      click: () => {
        if (socket?.connected) {
          socket.emit('buscar_nao_lidas');
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Configurações',
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('navegar', 'configuracoes');
          mainWindow.show();
          mainWindow.focus();
        }
      }
    },
    {
      label: 'Histórico',
      click: () => {
        if (mainWindow) {
          mainWindow.webContents.send('navegar', 'historico');
          mainWindow.show();
          mainWindow.focus();
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Sair',
      click: () => {
        app.quit();
      }
    }
  ]);

  tray.setToolTip('GLPI Notify Desk');
  tray.setContextMenu(menuContexto);

  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });
}

function criarJanela() {
  const iconPath = path.join(__dirname, '../../assets/icon.png');
  const fs = require('fs');
  const appIcon = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : undefined;

  mainWindow = new BrowserWindow({
    width: 450,
    height: 650,
    minWidth: 400,
    minHeight: 500,
    show: false,
    frame: false,
    transparent: false,
    icon: appIcon,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, '../preload/index.js')
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }

  mainWindow.on('close', (evento) => {
    if (!app.isQuiting) {
      evento.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  return mainWindow;
}

async function configurarAutoIniciar() {
  try {
    const AutoLaunch = require('auto-launch');
    const autoLauncher = new AutoLaunch({
      name: 'GLPI Notify Desk',
      path: app.getPath('exe')
    });

    if (config.autoIniciar) {
      await autoLauncher.enable();
    } else {
      await autoLauncher.disable();
    }
  } catch (erro) {
    console.error('[AutoLaunch] Erro:', erro.message);
  }
}

app.whenReady().then(async () => {
  carregarConfig();

  criarTray();
  criarJanela();
  await configurarAutoIniciar();

  if (config.token) {
    conectarWebSocket();
  }
});

ipcMain.handle('obter-config', () => {
  return config;
});

ipcMain.handle('salvar-config', (evento, novaConfig) => {
  config = { ...config, ...novaConfig };
  salvarConfig();

  if (novaConfig.autoIniciar !== undefined) {
    configurarAutoIniciar();
  }

  if (novaConfig.token || novaConfig.servidorUrl) {
    if (socket) socket.disconnect();
    conectarWebSocket();
  }

  return { sucesso: true };
});

ipcMain.handle('login', async (evento, dados) => {
  try {
    const servidor = dados.servidor || config.servidorUrl;
    console.log('[Login] Tentando conectar em:', `${servidor}/api/auth/login`);

    const response = await axios.post(`${servidor}/api/auth/login`, {
      login: dados.login,
      senha: dados.senha
    });

    console.log('[Login] Resposta:', JSON.stringify(response.data));

    config.token = response.data.token;
    config.servidorUrl = servidor;
    salvarConfig();
    conectarWebSocket();

    return { sucesso: true, usuario: response.data.usuario, token: response.data.token };
  } catch (erro) {
    console.error('[Login] Erro completo:', erro.message);
    console.error('[Login] Response:', JSON.stringify(erro.response?.data));
    const msg = erro.response?.data?.erro || 'Não foi possível conectar ao servidor';
    return { sucesso: false, erro: msg };
  }
});

ipcMain.handle('abrir-chamado', (evento, chamadoGlpiId) => {
  console.log(`[IPC] abrir-chamado chamado com: ${chamadoGlpiId}, tipo: ${typeof chamadoGlpiId}`);
  abrirChamado(chamadoGlpiId);
  return { sucesso: true };
});

ipcMain.handle('minimizar-janela', () => {
  if (mainWindow) mainWindow.minimize();
  return true;
});

ipcMain.handle('fechar-janela', () => {
  if (mainWindow) mainWindow.hide();
  return true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    criarJanela();
  }
});

app.on('before-quit', () => {
  app.isQuitting = true;
  if (socket) socket.disconnect();
});
