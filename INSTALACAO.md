# Guia de Instalação — GLPI Notify Desk

> Sistema de notificações em tempo real integrado ao GLPI, com aplicativo Desktop para Windows.

---

## Índice

1. [Pré-requisitos](#1-pré-requisitos)
2. [Estrutura do Projeto](#2-estrutura-do-projeto)
3. [Instalação do Backend](#3-instalação-do-backend)
4. [Instalação do App Desktop (Electron)](#4-instalação-do-app-desktop-electron)
5. [Configuração do GLPI](#5-configuração-do-glpi)
6. [Executando o Sistema](#6-executando-o-sistema)
7. [Primeiro Acesso](#7-primeiro-acesso)
8. [Build para Windows (Instalador)](#8-build-para-windows-instalador)
9. [Executando como Serviço](#9-executando-como-serviço)
10. [Solução de Problemas](#10-solução-de-problemas)

---

## 1. Pré-requisitos

| Requisito | Versão Mínima | Observação |
|-----------|---------------|------------|
| **Node.js** | 18.x ou superior | [Download](https://nodejs.org/) |
| **npm** | 9.x ou superior | Instalado com o Node.js |
| **Windows** | 10 ou 11 | Para o app Electron |
| **Acesso ao GLPI** | GLPI com API REST habilitada | Necessário App Token |

### Verificar instalação

```powershell
node --version    # Deve retornar v18.x ou superior
npm --version     # Deve retornar v9.x ou superior
```

---

## 2. Estrutura do Projeto

```
GLPI-Notify-Desk/
├── backend/                    # Servidor Node.js (API + WebSocket)
│   ├── src/
│   │   ├── controllers/        # Controladores REST
│   │   ├── models/             # Modelos de dados (SQLite)
│   │   ├── routes/             # Rotas da API
│   │   ├── services/           # Serviços (GLPI, Notificação, WebSocket)
│   │   ├── middleware/         # Autenticação JWT
│   │   ├── database/           # Conexão e migrações SQLite
│   │   └── server.js           # Ponto de entrada
│   ├── data/                   # Banco SQLite (gerado automaticamente)
│   ├── .env                    # Variáveis de ambiente
│   ├── .env.example            # Modelo de configuração
│   └── package.json
│
├── electron/                   # App Desktop Windows
│   ├── assets/                 # Ícones, sons
│   ├── src/
│   │   ├── main/               # Processo principal
│   │   ├── preload/            # Bridge segura
│   │   └── renderer/           # Interface do usuário
│   └── package.json
│
└── docker/                     # Docker Compose (PostgreSQL futuro)
    └── docker-compose.yml
```

---

## 3. Instalação do Backend

### 3.1. Instalar dependências

```powershell
cd F:\ProjetoNotificacao\backend
npm install
```

### 3.2. Configurar variáveis de ambiente

Copie o arquivo de exemplo e edite com suas configurações:

```powershell
copy .env.example .env
notepad .env
```

### 3.3. Configuração do `.env`

```env
# Porta do servidor
PORT=3000

# Fuso horário do servidor
TZ=America/Manaus

# URL base do GLPI (sem /apirest.php)
GLPI_URL=https://seu-glpi.com/

# Token da aplicação GLPI (obtido em Setup > API)
GLPI_APP_TOKEN=seu_app_token_aqui

# Credenciais de acesso ao GLPI (usuário com permissão de API)
GLPI_LOGIN=seu_login_glpi
GLPI_PASSWORD=sua_senha_glpi

# Chave secreta para JWT (altere para produção)
JWT_SECRET=sua_chave_secreta_ultra_segura_aqui

# Intervalo de consulta ao GLPI (em segundos)
GLPI_POLL_INTERVAL=30

# Tempo de retenção de histórico (em dias)
HISTORY_RETENTION_DAYS=90
```

### 3.4. Executar migrações do banco

```powershell
npm run migrate
```

Isso cria as tabelas no banco SQLite (`backend/data/glpi_notify.db`):

| Tabela | Descrição |
|--------|-----------|
| `usuarios` | Usuários do sistema |
| `chamados` | Espelha os chamados do GLPI |
| `notificacoes` | Notificações pendentes |
| `historico_notificacoes` | Histórico permanente |
| `sessoes_glpi` | Controle de sessão GLPI |
| `controle_notificacoes` | Evita duplicação |

### 3.5. Iniciar o backend

```powershell
npm run dev
```

O servidor iniciará em `http://localhost:3000`.

---

## 4. Instalação do App Desktop (Electron)

### 4.1. Instalar dependências

```powershell
cd F:\ProjetoNotificacao\electron
npm install
```

### 4.2. Executar o app

```powershell
npm start
```

Para abrir com DevTools (modo desenvolvimento):

```powershell
npm run dev
```

---

## 5. Configuração do GLPI

### 5.1. Habilitar API REST

1. Acesse o GLPI como administrador
2. Vá em **Setup > API**
3. Ative **API padrão (rest)**
4. Em **App Token**, adicione um novo token e anote

### 5.2. Obter App Token

- Caminho: **Setup > API > App Tokens**
- Clique em **Add a new App Token**
- Copie o token gerado
- Cole no `.env` como `GLPI_APP_TOKEN`

### 5.3. Usuário com acesso à API

O usuário configurado em `GLPI_LOGIN` deve ter:
- Permissão de leitura em chamados
- Acesso à API REST habilitado
- Perfil com acesso aos tickets

---

## 6. Executando o Sistema

### 6.1. Iniciar Backend

Abra um terminal:

```powershell
cd F:\ProjetoNotificacao\backend
npm run dev
```

Aguardar a mensagem:
```
[Server] GLPI Notify Desk rodando na porta 3000
[GLPI] Sessão inicializada com sucesso.
[Polling] GLPI conectado. Iniciando consultas.
```

### 6.2. Iniciar App Desktop

Abra outro terminal:

```powershell
cd F:\ProjetoNotificacao\electron
npm start
```

A janela do GLPI Notify Desk será aberta.

---

## 7. Primeiro Acesso

### 7.1. Tela de Login

1. **Login GLPI**: Insira seu login do GLPI
2. **Senha GLPI**: Insira sua senha do GLPI
3. **URL do Servidor**: `http://localhost:3000` (já preenchido)
4. Clique em **Entrar**

O sistema valida suas credenciais diretamente na API do GLPI e cria uma conta local automaticamente.

### 7.2. Configurações Pós-Login

Após logar, acesse as **Configurações** (ícone ⚙️) e configure:

| Configuração | Descrição |
|-------------|-----------|
| **URL do GLPI** | URL para abrir chamados ao clicar na notificação |
| **Som de notificação** | Ativar/desativar som ao receber notificação |
| **Desativar notificações** | Silenciar notificações do Windows |
| **Iniciar com o Windows** | Iniciar automaticamente ao ligar o PC |

---

## 8. Build para Windows (Instalador)

### 8.1. Gerar instalador

```powershell
cd F:\ProjetoNotificacao\electron
npm run build:win
```

O instalador será gerado em `electron/dist/` com:
- Instalador NSIS
- Atalho na Área de Trabalho
- Atalho no Menu Iniciar

### 8.2. Instalação pelo executável

1. Execute o instalador em `electron/dist/`
2. Siga o assistente de instalação
3. O app será instalado e poderá iniciar com o Windows

---

## 9. Executando como Serviço

### 9.1. Backend com PM2 (recomendado para produção)

```powershell
npm install -g pm2
cd F:\ProjetoNotificacao\backend
pm2 start src/server.js --name "glpi-notify-backend"
pm2 save
pm2 startup
```

### 9.2. App Desktop como serviço

O app Electron pode ser configurado para iniciar com o Windows:
- Ative a opção **"Iniciar com o Windows"** nas configurações do app
- Ou use o **Task Scheduler** do Windows

---

## 10. Solução de Problemas

### 10.1. Backend não inicia

**Erro: `PORT already in use`**

```powershell
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### 10.2. Erro de conexão com GLPI

- Verifique se a `GLPI_URL` está correta (sem `/apirest.php`)
- Verifique se o `GLPI_APP_TOKEN` é válido
- Verifique se o usuário tem permissão de API no GLPI

### 10.3. App Electron não abre

```powershell
cd F:\ProjetoNotificacao\electron
npx electron . --dev
```

Verifique o console DevTools para erros.

### 10.4. Notificações não aparecem

- Verifique se o backend está rodando (`http://localhost:3000/api/health`)
- Verifique se o `GLPI_POLL_INTERVAL` está configurado
- Verifique os logs do backend por erros de conexão GLPI

### 10.5. Login falha no Electron

- Backend deve estar rodando
- URL do servidor deve ser `http://localhost:3000`
- Credenciais devem ser válidas no GLPI
- Verifique se não há firewall bloqueando a porta 3000

### 10.6. Banco de dados corrompido

```powershell
cd F:\ProjetoNotificacao\backend
Remove-Item data\glpi_notify.db -Force
npm run migrate
```

### 10.7. Reinstalar dependências

```powershell
# Backend
cd F:\ProjetoNotificacao\backend
Remove-Item node_modules -Recurse -Force
Remove-Item package-lock.json -Force
npm install

# Electron
cd F:\ProjetoNotificacao\electron
Remove-Item node_modules -Recurse -Force
Remove-Item package-lock.json -Force
npm install
```

---

## Contato

**Desenvolvido por**: Anatalimar M Lemos
**Função**: Analista de Suporte — GEINF/DETINF
**Local**: Manaus — Amazonas
