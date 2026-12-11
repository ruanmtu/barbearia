# Agendamento - Barbearia

Site de agendamento online com área do barbeiro. Estrutura:

- `site/` — páginas publicadas em `public_html/` da Hostinger (a cada push na `main`)
  - `index.html`, `style.css`, `app.js` — interface (cliente e barbeiro)
  - `api/` — API em PHP que grava no MySQL
- `db/schema.sql` — tabelas do MySQL
- `.github/workflows/deploy.yml` — deploy por FTP

## Configuração na Hostinger (uma vez)

1. **Banco:** em *Bancos de dados*, crie um MySQL. No phpMyAdmin, rode o `db/schema.sql`.
2. **Configuração da API:** no Gerenciador de arquivos, dentro de `public_html/api/`, copie `config.example.php` para `config.php` e preencha:
   - dados do banco (`db_dsn`, `db_user`, `db_pass`);
   - `setup_token` (uma frase longa e secreta);
   - nome, endereço e telefone da barbearia.
   O `config.php` **não** vai para o GitHub, e o deploy não o apaga.
3. **Primeiro login do barbeiro:** abra `https://barbearia.bvtech.site`, aperte F12, vá em *Console* e rode (troque os valores):

   ```js
   fetch('api/index.php?a=setup', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({ token: 'SEU_SETUP_TOKEN', usuario: 'barbeiro', senha: 'senha-forte-aqui' })
   }).then(r => r.json()).then(console.log)
   ```

   Depois disso, essa rota fica bloqueada. Para trocar a senha depois, peça ajuda.

## Secrets do GitHub (para o deploy)

Em **Settings → Secrets and variables → Actions**: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`.
