# Agendamento - Barbearia

Site estático de agendamento. A pasta `site/` é publicada automaticamente em `public_html/` da Hostinger a cada push na branch `main`.

## Configuração (uma vez)

No GitHub, em **Settings → Secrets and variables → Actions**, crie:

- `FTP_SERVER` — IP ou host do FTP da Hostinger
- `FTP_USERNAME` — usuário FTP
- `FTP_PASSWORD` — senha FTP

Depois, rode o workflow em **Actions → Deploy para Hostinger → Run workflow**, ou faça um push na `main`.
