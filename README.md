[README_Hemobanco_Frontend.md](https://github.com/user-attachments/files/35718822/README_Hemobanco_Frontend.md)
# Hemobase — Frontend

Interface web do sistema **Hemobase**, projeto de TCC voltado ao apoio de rotinas de cadastro e gerenciamento relacionadas à doação de sangue. O frontend foi desenvolvido com React e Vite e se comunica com a API do projeto.

## Tecnologias

- React 19
- JavaScript (ES Modules)
- Vite 6
- CSS
- Fetch API para comunicação com o backend

## Funcionalidades e telas

A interface contém páginas e componentes para:

- Login e acesso ao sistema
- Painel principal
- Cadastro e consulta de doadores
- Cadastro de colaboradores
- Registro de doações
- Consulta e gerenciamento de doadores bloqueados
- Declarações
- Notificações
- Visualização de mapa/região atendida

As operações que dependem de persistência são realizadas pela API Hemobanco.

## Estrutura principal

```text
src/
├── App.jsx
├── main.jsx
├── index.css
├── components/       # Componentes reutilizáveis e estrutura da aplicação
├── pages/            # Telas e funcionalidades
└── lib/
    ├── api.js        # Cliente e funções de acesso à API
    ├── storage.js    # Utilidades de armazenamento local
    └── utils.js      # Funções auxiliares

public/
└── img/              # Imagens e recursos estáticos
```

## Pré-requisitos

- Node.js 18 ou superior
- npm
- API Hemobanco configurada e em execução

## Instalação e execução local

Clone o repositório e entre na pasta do frontend:

```bash
git clone <URL_DO_REPOSITORIO>
cd <PASTA_DO_FRONTEND>
npm install
npm run dev
```

O Vite disponibiliza a aplicação, por padrão, em:

`http://localhost:5173`

Para gerar a versão de produção:

```bash
npm run build
```

Para testar localmente o build:

```bash
npm run preview
```

## Configuração da API

Em desenvolvimento, o cliente utiliza por padrão:

`http://localhost:3000`

Para apontar o frontend para outra API, crie um arquivo `.env` na raiz do projeto e defina:

```env
VITE_API_URL=http://localhost:3000
```

Em produção, configure `VITE_API_URL` com a URL pública do backend **antes de executar o build**. Exemplo:

```env
VITE_API_URL=https://sua-api.onrender.com
```

A variável é incorporada ao bundle durante a compilação. Se ela não estiver configurada em produção, o frontend não terá um endereço de API definido.

## Executar frontend e backend juntos

1. Inicie o backend Hemobase em sua pasta, seguindo o README do repositório da API.
2. Confirme que a API está respondendo em `http://localhost:3000`.
3. Instale as dependências deste frontend e execute `npm run dev`.

## Deploy no Render

Crie um **Static Site** para este repositório:

- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `dist`
- **Environment Variable:** `VITE_API_URL` com a URL da API publicada

## Observação

Este repositório contém a interface frontend. O banco de dados, as migrations e os endpoints REST ficam no repositório backend/API do Hemobase.

## Licença

Projeto desenvolvido para fins acadêmicos. Consulte o responsável pelo repositório antes de reutilizar ou distribuir o código.