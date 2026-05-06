let config = {};
let usuarioAtual = null;
let notificacoes = [];

document.addEventListener('DOMContentLoaded', async () => {
  config = await window.api.obterConfig();
  carregarConfiguracoes();
  configurarEventos();

  if (config.token) {
    mostrarTela('tela-principal');
  } else {
    mostrarTela('tela-login');
  }

  window.api.on('nova_notificacao', (dados) => {
    console.log('[Renderer] Nova notificação recebida:', JSON.stringify(dados).substring(0, 500));
    adicionarNotificacao(dados);
  });

  window.api.on('autenticacao_sucesso', (dados) => {
    usuarioAtual = dados.usuario;
    atualizarInterfaceUsuario();
    salvarNomeUsuario(dados.usuario.nome);
  });

  if (config.usuarioNome) {
    usuarioAtual = { nome: config.usuarioNome };
    atualizarInterfaceUsuario();
  }

  window.api.on('navegar', (tela) => {
    if (tela === 'configuracoes') mostrarTela('tela-configuracoes');
    if (tela === 'historico') {
      mostrarTela('tela-historico');
      carregarHistorico();
    }
    if (tela === 'tela-principal') {
      mostrarTela('tela-principal');
      renderizarNotificacoes();
    }
  });

  window.api.on('nao_lidas', (dados) => {
    notificacoes = dados.itens;
    renderizarNotificacoes();
  });
});

function configurarEventos() {
  const formLogin = document.getElementById('form-login');
  if (formLogin) {
    formLogin.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btnEntrar = document.getElementById('btn-entrar');
      if (btnEntrar) {
        btnEntrar.querySelector('.btn-texto').style.display = 'none';
        btnEntrar.querySelector('.btn-carregando').style.display = 'inline';
      }
      await fazerLogin();
      if (btnEntrar) {
        btnEntrar.querySelector('.btn-texto').style.display = 'inline';
        btnEntrar.querySelector('.btn-carregando').style.display = 'none';
      }
    });
  }

  const btnIrConfig = document.getElementById('btn-ir-config');
  if (btnIrConfig) {
    btnIrConfig.addEventListener('click', () => {
      mostrarTela('tela-configuracoes');
    });
  }

  const btnSalvarConfig = document.getElementById('btn-salvar-config');
  if (btnSalvarConfig) {
    btnSalvarConfig.addEventListener('click', salvarConfiguracoes);
  }

  const btnVoltarConfig = document.getElementById('btn-voltar-config');
  if (btnVoltarConfig) {
    btnVoltarConfig.addEventListener('click', () => {
      mostrarTela(config.token ? 'tela-principal' : 'tela-login');
    });
  }

  const btnVoltarHistorico = document.getElementById('btn-voltar-historico');
  if (btnVoltarHistorico) {
    btnVoltarHistorico.addEventListener('click', () => {
      mostrarTela('tela-principal');
    });
  }

  const btnConfig = document.getElementById('btn-config');
  if (btnConfig) {
    btnConfig.addEventListener('click', () => {
      carregarConfiguracoes();
      mostrarTela('tela-configuracoes');
    });
  }

  const btnHistorico = document.getElementById('btn-historico');
  if (btnHistorico) {
    btnHistorico.addEventListener('click', () => {
      mostrarTela('tela-historico');
      carregarHistorico();
    });
  }

  const btnSair = document.getElementById('btn-sair');
  if (btnSair) {
    btnSair.addEventListener('click', fazerLogout);
  }

  const btnMinimize = document.getElementById('btn-minimize');
  if (btnMinimize) {
    btnMinimize.addEventListener('click', () => window.api.minimizarJanela());
  }

  const btnClose = document.getElementById('btn-close');
  if (btnClose) {
    btnClose.addEventListener('click', () => window.api.fecharJanela());
  }

  const cfgSom = document.getElementById('cfg-som');
  if (cfgSom) {
    cfgSom.addEventListener('change', salvarToggle);
  }

  const cfgNotificacoes = document.getElementById('cfg-notificacoes');
  if (cfgNotificacoes) {
    cfgNotificacoes.addEventListener('change', salvarToggle);
  }

  const cfgAutoIniciar = document.getElementById('cfg-auto-iniciar');
  if (cfgAutoIniciar) {
    cfgAutoIniciar.addEventListener('change', salvarToggle);
  }
}

async function salvarToggle() {
  const cfgSom = document.getElementById('cfg-som');
  const cfgNotificacoes = document.getElementById('cfg-notificacoes');
  const cfgAutoIniciar = document.getElementById('cfg-auto-iniciar');

  if (!cfgSom || !cfgNotificacoes || !cfgAutoIniciar) return;

  const novaConfig = {
    somAtivado: cfgSom.checked,
    notificacoesAtivadas: !cfgNotificacoes.checked,
    autoIniciar: cfgAutoIniciar.checked
  };

  config = { ...config, ...novaConfig };

  await window.api.salvarConfig(novaConfig);
}

function salvarNomeUsuario(nome) {
  window.api.salvarConfig({ usuarioNome: nome });
}

async function fazerLogin() {
  const loginEl = document.getElementById('login');
  const senhaEl = document.getElementById('senha');
  const servidorEl = document.getElementById('servidor');
  const erroMsg = document.getElementById('erro-login');

  const login = loginEl.value;
  const senha = senhaEl.value;
  const servidor = servidorEl.value;

  try {
    const resultado = await Promise.race([
      window.api.login({ login, senha, servidor }),
      new Promise((resolve) => setTimeout(() => resolve({ sucesso: false, erro: 'Tempo esgotado. Verifique se o backend está rodando.' }), 15000))
    ]);

    if (resultado.sucesso) {
      usuarioAtual = resultado.usuario;
      config.token = resultado.token;
      config.servidorUrl = servidor;
      await window.api.salvarConfig({ servidorUrl: servidor, token: resultado.token });
      erroMsg.style.display = 'none';
      atualizarInterfaceUsuario();
      salvarNomeUsuario(resultado.usuario.nome);
      mostrarTela('tela-principal');
    } else {
      erroMsg.textContent = resultado.erro;
      erroMsg.style.display = 'block';
    }
  } catch (erro) {
    erroMsg.textContent = 'Erro: ' + erro.message;
    erroMsg.style.display = 'block';
  }
}

function fazerLogout() {
  config.token = '';
  usuarioAtual = null;
  window.api.salvarConfig({ token: '' });
  notificacoes = [];
  mostrarTela('tela-login');
}

function atualizarInterfaceUsuario() {
  const nomeEl = document.getElementById('usuario-nome');
  if (nomeEl && usuarioAtual) {
    nomeEl.textContent = `Usuário: ${usuarioAtual.nome}`;
  }
}

function adicionarNotificacao(dados) {
  notificacoes.unshift({
    id: dados.id || Date.now(),
    titulo: dados.titulo,
    mensagem: dados.mensagem,
    tipo: dados.tipo || 'chamado_atualizado',
    timestamp: dados.timestamp || new Date().toISOString(),
    chamadoGlpiId: dados.chamadoGlpiId,
    agrupada: dados.agrupada || false,
    chamados: dados.chamados || [],
    lida: false
  });

  renderizarNotificacoes();
  atualizarBadge();
}

function renderizarNotificacoes() {
  const container = document.getElementById('lista-notificacoes');
  if (!container) return;

  if (notificacoes.length === 0) {
    container.innerHTML = `
      <div class="vazio">
        <p>Nenhuma notificação ainda</p>
        <p class="vazio-sub">Suas notificações aparecerão aqui</p>
      </div>
    `;
    return;
  }

  container.innerHTML = notificacoes.map((n, index) => `
    <div class="notificacao-item ${n.lida ? 'lida' : ''} ${n.agrupada ? 'agrupada' : ''}" 
         data-index="${index}">
      <div class="notificacao-header">
        <span class="notificacao-tipo tipo-${n.tipo}">${formatarTipo(n.tipo)}</span>
        <span class="notificacao-tempo">${formatarTempo(n.timestamp)}</span>
      </div>
      <div class="notificacao-titulo">${n.titulo}</div>
      <div class="notificacao-mensagem">${n.mensagem}</div>
      ${n.agrupada && n.chamados ? `
        <div class="notificacao-agrupada-info">
          ${n.chamados.length} chamados atualizados
        </div>
      ` : ''}
    </div>
  `).join('');

  container.querySelectorAll('.notificacao-item').forEach((el) => {
    el.addEventListener('click', () => {
      const idx = parseInt(el.dataset.index);
      clicarNotificacao(idx);
    });
  });

  atualizarBadge();
}

async function clicarNotificacao(index) {
  const notificacao = notificacoes[index];
  notificacao.lida = true;

  if (notificacao.id && !isNaN(notificacao.id)) {
    try {
      const cfg = await window.api.obterConfig();
      await fetch(`${cfg.servidorUrl}/api/notificacoes/${notificacao.id}/lida?token=${cfg.token}`, {
        method: 'PUT'
      });
    } catch (erro) {
      console.error('[Renderer] Erro ao marcar como lida:', erro.message);
    }
  }

  let glpiId = notificacao.chamadoGlpiId;
  if (!glpiId && notificacao.agrupada && notificacao.chamados?.length > 0) {
    glpiId = notificacao.chamados[0].glpiId;
  }

  console.log('[Renderer] Clicou notificacao. chamadoGlpiId:', notificacao.chamadoGlpiId, 'glpiId final:', glpiId);

  if (glpiId) {
    window.api.abrirChamado(glpiId);
  }

  notificacoes.splice(index, 1);
  renderizarNotificacoes();
  atualizarBadge();
}

function atualizarBadge() {
  const badge = document.getElementById('badge-nao-lidas');
  if (!badge) return;

  const naoLidas = notificacoes.filter(n => !n.lida).length;
  if (naoLidas > 0) {
    badge.textContent = naoLidas > 99 ? '99+' : naoLidas;
    badge.style.display = 'inline-block';
  } else {
    badge.style.display = 'none';
  }
}

async function carregarHistorico() {
  const container = document.getElementById('lista-historico');
  if (!container) return;

  container.innerHTML = '<p style="text-align: center; padding: 40px; color: var(--cor-texto-secundario);">Carregando...</p>';

  try {
    const cfg = await window.api.obterConfig();

    if (!cfg.token) {
      container.innerHTML = '<div class="vazio"><p>Não autenticado</p></div>';
      return;
    }

    const url = `${cfg.servidorUrl}/api/notificacoes/historico?limite=50&token=${cfg.token}`;
    const res = await fetch(url);

    if (!res.ok) {
      container.innerHTML = '<div class="vazio"><p>Erro ao carregar histórico</p></div>';
      return;
    }

    const data = await res.json();
    console.log('[Historico] Dados recebidos:', JSON.stringify(data.itens.slice(0, 5)));

    if (!data.itens || data.itens.length === 0) {
      container.innerHTML = '<div class="vazio"><p>Nenhuma notificação no histórico</p></div>';
      return;
    }

    container.innerHTML = data.itens.map(item => {
      const lida = !!item.notificacao_lida;
      console.log('[Historico] Item:', item.titulo, '| notificacao_lida:', item.notificacao_lida, '| tipo:', typeof item.notificacao_lida);
      return `
      <div class="historico-item ${lida ? 'lida' : ''}" data-glpi-id="${item.chamado_glpi_id}">
        <div class="notificacao-header">
          <span class="notificacao-tipo tipo-${item.tipo}">${formatarTipo(item.tipo)}</span>
          <span class="notificacao-tempo">${formatarTempo(item.enviada_em)}</span>
          ${lida ? '<span class="icone-verificado" title="Notificação vista">✓</span>' : ''}
        </div>
        <div class="notificacao-titulo">${item.titulo}</div>
        <div class="notificacao-mensagem">${item.mensagem}</div>
      </div>
    `;}).join('');

    container.querySelectorAll('.historico-item').forEach((el) => {
      el.addEventListener('click', () => {
        const glpiId = parseInt(el.dataset.glpiId);
        console.log('[Historico] Clicou chamado:', glpiId);
        window.api.abrirChamado(glpiId);
      });
    });
  } catch (erro) {
    container.innerHTML = '<div class="vazio"><p>Erro ao carregar histórico</p></div>';
  }
}

function carregarConfiguracoes() {
  const cfgServidor = document.getElementById('cfg-servidor');
  const cfgGlpiUrl = document.getElementById('cfg-glpi-url');
  const cfgSom = document.getElementById('cfg-som');
  const cfgNotificacoes = document.getElementById('cfg-notificacoes');
  const cfgAutoIniciar = document.getElementById('cfg-auto-iniciar');

  if (cfgServidor) cfgServidor.value = config.servidorUrl || '';
  if (cfgGlpiUrl) cfgGlpiUrl.value = config.urlGlpi || '';
  if (cfgSom) cfgSom.checked = config.somAtivado !== false;
  if (cfgNotificacoes) cfgNotificacoes.checked = config.notificacoesAtivadas === false;
  if (cfgAutoIniciar) cfgAutoIniciar.checked = config.autoIniciar !== false;
}

async function salvarConfiguracoes() {
  const cfgServidor = document.getElementById('cfg-servidor').value;
  const cfgGlpiUrl = document.getElementById('cfg-glpi-url').value;
  const cfgSom = document.getElementById('cfg-som').checked;
  const cfgNotificacoes = document.getElementById('cfg-notificacoes').checked;
  const cfgAutoIniciar = document.getElementById('cfg-auto-iniciar').checked;
  const msgSucesso = document.getElementById('msg-sucesso-config');

  const novaConfig = {
    servidorUrl: cfgServidor,
    urlGlpi: cfgGlpiUrl,
    somAtivado: cfgSom,
    notificacoesAtivadas: !cfgNotificacoes,
    autoIniciar: cfgAutoIniciar
  };

  const resultado = await window.api.salvarConfig(novaConfig);

  if (resultado.sucesso) {
    config = { ...config, ...novaConfig };
    carregarConfiguracoes();
  }

  msgSucesso.style.display = 'block';
  setTimeout(() => {
    msgSucesso.style.display = 'none';
  }, 3000);
}

function mostrarTela(idTela) {
  document.querySelectorAll('.tela').forEach(t => t.classList.remove('ativa'));
  const tela = document.getElementById(idTela);
  if (tela) tela.classList.add('ativa');
}

function formatarTipo(tipo) {
  const tipos = {
    novo_chamado: 'Novo',
    chamado_atualizado: 'Atualizado',
    chamado_solucionado: 'Solucionado',
    chamado_fechado: 'Fechado',
    chamado_atribuido: 'Atribuído'
  };
  return tipos[tipo] || tipo;
}

function formatarTempo(timestamp) {
  const data = new Date(timestamp);
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const ano = data.getFullYear();
  const hora = String(data.getHours()).padStart(2, '0');
  const min = String(data.getMinutes()).padStart(2, '0');
  const seg = String(data.getSeconds()).padStart(2, '0');
  return `${dia}/${mes}/${ano} - ${hora}:${min}:${seg}`;
}
