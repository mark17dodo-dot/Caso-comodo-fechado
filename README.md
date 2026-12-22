# Caso do Cômodo Fechado — Multiplayer (GitHub + Render)

## Como rodar localmente
1. Extraia o arquivo ZIP.
2. Abra o terminal na pasta extraída.
3. Execute:
   ```bash
   npm install
   npm start
   ```
4. Acesse `http://localhost:3000` em duas abas/dispositivos para jogar em dupla (Leo e Maya).

## Como publicar no GitHub e Render
1. Suba `package.json`, `server.js`, `README.md` e a pasta `public/` para um repositório no GitHub.
2. No Render, crie um **Web Service** conectado ao repositório.
3. Configure:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Abra a URL `.onrender.com` e compartilhe com o segundo jogador.
