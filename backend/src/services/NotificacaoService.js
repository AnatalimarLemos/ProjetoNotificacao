const { v4: uuidv4 } = require('uuid');
const NotificacaoModel = require('../models/NotificacaoModel');
const ChamadoModel = require('../models/ChamadoModel');
const UsuarioModel = require('../models/UsuarioModel');

class NotificacaoService {
  constructor() {
    this.gruposAgrupamento = new Map();
    this.timerAgrupamento = null;
    this.intervaloAgrupamento = 5000;
  }

  iniciarAgrupamento(io) {
    this.io = io;
    this.timerAgrupamento = setInterval(() => this.processarGrupos(), this.intervaloAgrupamento);
    console.log('[Notificacao] Agrupamento ativado (5s).');
  }

  pararAgrupamento() {
    if (this.timerAgrupamento) {
      clearInterval(this.timerAgrupamento);
      this.timerAgrupamento = null;
    }
  }

  async processarAtualizacoesChamados(chamados, io) {
    this.io = io;
    const notificacoesPendentes = [];

    console.log(`[Notificacao] Processando ${chamados.length} chamados`);

    for (const chamadoData of chamados) {
      try {
        console.log(`[Notificacao] Chamado: ${chamadoData.titulo}, glpiId=${chamadoData.glpiId}, atualizado=${chamadoData.atualizadoEmGlpi}`);

        const chamadoExistente = await ChamadoModel.buscarPorGlpiId(chamadoData.glpiId);
        const dataAnterior = chamadoExistente ? chamadoExistente.atualizado_em_glpi : null;

        console.log(`[Notificacao] Data anterior no banco: ${dataAnterior}`);

        const mudou = !dataAnterior || chamadoData.atualizadoEmGlpi > dataAnterior;

        await this.sincronizarChamado(chamadoData);

        const usuariosNotificar = await this.identificarUsuarios(chamadoData);
        console.log(`[Notificacao] Usuários encontrados: ${usuariosNotificar.length}, mudou=${mudou}`);

        for (const usuario of usuariosNotificar) {
          if (mudou) {
            const tipo = this.determinarTipoNotificacao(chamadoData, usuario);
            const chamadoLocal = await ChamadoModel.buscarPorGlpiId(chamadoData.glpiId);
            const chamadoId = chamadoLocal ? chamadoLocal.id : 0;

            console.log(`[Notificacao] NOVA! tipo=${tipo}, chamadoId=${chamadoId}`);

            notificacoesPendentes.push({ usuario, chamadoData, chamadoId, tipo });
          }
        }
      } catch (erro) {
        console.error(`[Notificacao] Erro no chamado:`, erro.message);
        console.error(`[Notificacao] Stack:`, erro.stack);
      }
    }

    console.log(`[Notificacao] Pendentes: ${notificacoesPendentes.length}`);

    if (notificacoesPendentes.length > 0) {
      this.agruparENotificar(notificacoesPendentes);
    }

    return notificacoesPendentes.length;
  }

  converterParaManaus(dataUtc) {
    if (!dataUtc) return null;
    try {
      const dt = new Date(dataUtc.replace(' ', 'T') + '-04:00');
      const offset = 4 * 60;
      const utc = dt.getTime() - dt.getTimezoneOffset() * 60000;
      const manaus = new Date(utc + offset * 60000);
      return manaus.getFullYear() + '-' +
        String(manaus.getMonth() + 1).padStart(2, '0') + '-' +
        String(manaus.getDate()).padStart(2, '0') + ' ' +
        String(manaus.getHours()).padStart(2, '0') + ':' +
        String(manaus.getMinutes()).padStart(2, '0') + ':' +
        String(manaus.getSeconds()).padStart(2, '0');
    } catch {
      return dataUtc;
    }
  }

  async identificarUsuarios(chamadoData) {
    const usuarios = [];

    const solicitante = await UsuarioModel.buscarPorGlpiId(chamadoData.solicitanteId);
    if (solicitante) {
      usuarios.push(solicitante);
    }

    if (chamadoData.tecnicoId && chamadoData.tecnicoId !== chamadoData.solicitanteId) {
      const tecnico = await UsuarioModel.buscarPorGlpiId(chamadoData.tecnicoId);
      if (tecnico) {
        usuarios.push(tecnico);
      }
    }

    if (!chamadoData.solicitanteId && chamadoData.tecnicoId) {
      const tecnico = await UsuarioModel.buscarPorGlpiId(chamadoData.tecnicoId);
      if (tecnico && !usuarios.find(u => u.glpi_id === tecnico.glpi_id)) {
        usuarios.push(tecnico);
      }
    }

    return usuarios;
  }

  async sincronizarChamado(dados) {
    const chamadoExistente = await ChamadoModel.buscarPorGlpiId(dados.glpiId);
    if (chamadoExistente) {
      return ChamadoModel.criarOuAtualizar({
        ...dados,
        atualizadoEmGlpi: dados.atualizadoEmGlpi || new Date().toISOString()
      });
    }
    return ChamadoModel.criarOuAtualizar({
      ...dados,
      criadoEmGlpi: dados.criadoEmGlpi || new Date().toISOString(),
      atualizadoEmGlpi: dados.atualizadoEmGlpi || new Date().toISOString()
    });
  }

  determinarTipoNotificacao(chamadoData, usuario) {
    if (usuario.glpi_id === chamadoData.solicitanteId) {
      if (!chamadoData.statusAnterior) return 'novo_chamado';
      if (chamadoData.status === 'Solucionado') return 'chamado_solucionado';
      if (chamadoData.status === 'Fechado') return 'chamado_fechado';
      return 'chamado_atualizado';
    }
    return 'chamado_atribuido';
  }

  agruparENotificar(notificacoesPendentes) {
    const agora = Date.now();

    for (const notificacao of notificacoesPendentes) {
      const chave = `${notificacao.usuario.id}`;

      if (!this.gruposAgrupamento.has(chave)) {
        this.gruposAgrupamento.set(chave, {
          grupoId: uuidv4(),
          usuario: notificacao.usuario,
          itens: [],
          criadoEm: agora
        });
      }

      this.gruposAgrupamento.get(chave).itens.push(notificacao);
    }
  }

  async processarGrupos() {
    const agora = Date.now();

    for (const [chave, grupo] of this.gruposAgrupamento.entries()) {
      if (agora - grupo.criadoEm >= this.intervaloAgrupamento) {
        if (grupo.itens.length > 1) {
          await this.enviarNotificacaoAgrupada(grupo);
        } else if (grupo.itens.length === 1) {
          await this.enviarNotificacaoIndividual(grupo.itens[0]);
        }

        this.gruposAgrupamento.delete(chave);
      }
    }
  }

  async enviarNotificacaoIndividual({ usuario, chamadoData, chamadoId, tipo }) {
    const titulo = this.gerarTitulo(tipo, chamadoData);
    const mensagem = this.gerarMensagem(tipo, chamadoData, usuario);

    const notificacaoId = await NotificacaoModel.criar({
      usuarioId: usuario.id,
      chamadoId,
      tipo,
      titulo,
      mensagem
    });

    this.enviarSocket(usuario.id, {
      id: notificacaoId,
      chamadoId,
      chamadoGlpiId: chamadoData.glpiId,
      tipo,
      titulo,
      mensagem,
      timestamp: new Date().toISOString()
    });
  }

  async enviarNotificacaoAgrupada(grupo) {
    const { grupoId, usuario, itens } = grupo;

    const primeiro = itens[0];
    const titulo = `${itens.length} notificações de chamados`;
    const mensagem = itens.map(i => `- ${i.chamadoData.titulo}`).join('\n');

    for (const item of itens) {
      await NotificacaoModel.criarAgrupada({
        usuarioId: usuario.id,
        chamadoId: item.chamadoId,
        tipo: item.tipo,
        titulo: this.gerarTitulo(item.tipo, item.chamadoData),
        mensagem: this.gerarMensagem(item.tipo, item.chamadoData, usuario),
        grupoId
      });
    }

    this.enviarSocket(usuario.id, {
      agrupada: true,
      grupoId,
      quantidade: itens.length,
      titulo,
      mensagem,
      chamados: itens.map(i => ({
        id: i.chamadoId,
        glpiId: i.chamadoData.glpiId,
        titulo: i.chamadoData.titulo,
        tipo: i.tipo
      })),
      timestamp: new Date().toISOString()
    });
  }

  enviarSocket(usuarioId, dados) {
    if (!this.io) return;

    console.log(`[Notificacao] Enviando via socket - chamadoGlpiId: ${dados.chamadoGlpiId}, dados:`, JSON.stringify(dados).substring(0, 300));

    this.io.to(`usuario_${usuarioId}`).emit('nova_notificacao', dados);
    console.log(`[Notificacao] Enviada para usuário ${usuarioId}: ${dados.titulo}`);
  }

  gerarTitulo(tipo, chamadoData) {
    const num = chamadoData.glpiId || '?';
    const titulos = {
      novo_chamado: `Novo chamado nº ${num} criado`,
      chamado_atualizado: `Chamado nº ${num} foi atualizado`,
      chamado_solucionado: `Chamado nº ${num} foi solucionado`,
      chamado_fechado: `Chamado nº ${num} foi fechado`,
      chamado_atribuido: `Chamado nº ${num} foi atualizado`
    };
    return titulos[tipo] || `Atualização de chamado nº ${num}`;
  }

  gerarMensagem(tipo, chamadoData, usuario) {
    const status = chamadoData.status || 'Atualizado';
    const prioridade = chamadoData.prioridade || '';
    return `"${chamadoData.titulo}" - Status: ${status}${prioridade ? ` | Prioridade: ${prioridade}` : ''}`;
  }
}

module.exports = new NotificacaoService();
