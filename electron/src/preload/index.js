const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  obterConfig: () => ipcRenderer.invoke('obter-config'),
  salvarConfig: (config) => ipcRenderer.invoke('salvar-config', config),
  login: (dados) => ipcRenderer.invoke('login', dados),
  abrirChamado: (chamadoGlpiId) => ipcRenderer.invoke('abrir-chamado', chamadoGlpiId),
  minimizarJanela: () => ipcRenderer.invoke('minimizar-janela'),
  fecharJanela: () => ipcRenderer.invoke('fechar-janela'),

  on: (canal, retorno) => {
    const canaisValidos = [
      'nova_notificacao',
      'autenticacao_sucesso',
      'erro_autenticacao',
      'historico',
      'nao_lidas',
      'notificacao_marcada',
      'navegar'
    ];

    if (canaisValidos.includes(canal)) {
      ipcRenderer.on(canal, (evento, ...args) => retorno(...args));
    }
  },

  off: (canal) => {
    const canaisValidos = [
      'nova_notificacao',
      'autenticacao_sucesso',
      'erro_autenticacao',
      'historico',
      'nao_lidas',
      'notificacao_marcada',
      'navegar'
    ];

    if (canaisValidos.includes(canal)) {
      ipcRenderer.removeAllListeners(canal);
    }
  }
});
