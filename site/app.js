(() => {
  'use strict';

  const API = 'api/index.php?a=';

  const S = {
    view: 'inicio',          // inicio | login | barbeiro
    passo: 1,                // 1 dados · 2 data · 3 horário · 4 confirmar · 5 sucesso
    info: null,
    servicos: [],
    barbeiros: [],
    datas: [],
    horarios: [],
    resumo: null,
    user: null,
    tab: 'agenda',           // agenda | cad
    dia: null,               // definido em init()
    agenda: [],
    f: { nome: '', whatsapp: '', servico: null, data: null, ini: null, hora: null },
  };

  const ROTULO = { agendado: 'agendado', concluido: 'concluído', cancelado: 'cancelado' };

  // ---------- Utilidades ----------
  const $ = (sel, el = document) => el.querySelector(sel);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const isoDe = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  function hojeISO() { return isoDe(new Date()); }
  function addDias(iso, n) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDe(d); }
  const dataBR = iso => iso.split('-').reverse().join('/');
  const fmtDiaSemana = iso => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  const fmtLongo = iso => {
    const s = new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  const zapLink = (tel, texto) => `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`;
  const fmtTel = v => {
    const d = String(v).replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) return d;
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  };

  function toast(texto, tipo = 'ok') {
    const t = $('#toast');
    t.textContent = texto;
    t.className = `toast show ${tipo}`;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove('show'), 3800);
  }

  async function api(acao, { method = 'GET', body, params = '' } = {}) {
    const opts = { method, credentials: 'same-origin', headers: {} };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const r = await fetch(API + acao + params, opts);
    let j = {};
    try { j = await r.json(); } catch (e) { /* resposta sem JSON */ }
    if (!r.ok) throw Object.assign(new Error(j.erro || 'Não foi possível concluir. Tente novamente.'), { status: r.status });
    return j;
  }

  // ---------- Carregamento inicial ----------
  async function carregarCatalogo() {
    const [s, b] = await Promise.all([api('servicos'), api('barbeiros')]);
    S.servicos = s.servicos;
    S.barbeiros = b.barbeiros;
  }

  function preencherRodape() {
    const i = S.info;
    if (!i) return;
    document.querySelectorAll('.nome-barbearia').forEach(el => el.textContent = i.nome);
    $('#fHorario').textContent = `${i.abertura} às ${i.fechamento}, todos os dias`;
    $('#fEndereco').textContent = i.endereco;
    $('#fTelefone').textContent = i.telefone;
  }

  // ---------- Renderização ----------
  function render() {
    if (S.view === 'inicio') renderInicio();
    else if (S.view === 'login') renderLogin();
    else renderBarbeiro();
  }

  function go(view) {
    S.view = view;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Cliente: fluxo de agendamento
  function renderInicio() {
    if (S.passo === 5) return renderSucesso();
    const nomes = ['Seus dados', 'Data', 'Horário', 'Confirmar'];
    const etapas = `<ol class="etapas">${nomes.map((n, i) => {
      const k = i + 1;
      const cls = k < S.passo ? 'feito' : k === S.passo ? 'atual' : '';
      return `<li class="${cls}"><span>${k < S.passo ? '✓' : k}</span>${n}</li>`;
    }).join('')}</ol>`;

    const corpo = [passo1, passo2, passo3, passo4][S.passo - 1]();

    $('#app').innerHTML = `
      <section class="hero">
        <h1>Seu horário, <em>no seu tempo.</em></h1>
        <p>Escolha o serviço, o dia e a hora. Em poucos toques, seu horário está marcado.</p>
      </section>
      <section class="card">${etapas}${corpo}</section>`;
  }

  function voltar() {
    return `<div class="acoes-passo"><button type="button" class="btn ghost" data-act="voltar">← Voltar</button></div>`;
  }

  function passo1() {
    const f = S.f;
    const servicos = S.servicos.length
      ? S.servicos.map(s => `
          <button type="button" class="servico ${f.servico === s.id ? 'sel' : ''}" data-act="serv" data-id="${s.id}">
            <b>${esc(s.nome)}</b>
            <span>${s.duracao} min</span>
            <strong>${brl(s.preco)}</strong>
          </button>`).join('')
      : '<p class="vazio">Nenhum serviço disponível no momento.</p>';
    return `
      <form data-form="dados" class="stack">
        <h2>Quem é você?</h2>
        <label>Nome
          <input name="nome" value="${esc(f.nome)}" maxlength="80" placeholder="Como podemos te chamar?" autocomplete="name" required>
        </label>
        <label>WhatsApp
          <input name="whatsapp" value="${esc(f.whatsapp)}" type="tel" inputmode="tel" placeholder="(11) 99999-9999" autocomplete="tel" required>
        </label>
        <h2 style="margin-top:8px">Qual serviço você quer?</h2>
        <div class="servicos">${servicos}</div>
        <button type="submit" class="btn primario grande">Continuar</button>
      </form>`;
  }

  function passo2() {
    if (!S.datas.length) {
      return `<h2>Escolha o dia</h2>
        <p class="vazio">Não há datas disponíveis para este serviço nos próximos dias.</p>${voltar()}`;
    }
    const datas = S.datas.map(d => {
      const dt = new Date(d + 'T12:00:00');
      return `
        <button type="button" class="dia ${S.f.data === d ? 'sel' : ''}" data-act="data" data-id="${d}">
          <small>${fmtDiaSemana(d)}</small>
          <b>${dt.getDate()}</b>
          <small>${dt.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small>
        </button>`;
    }).join('');
    return `<h2>Escolha o dia</h2><div class="datas">${datas}</div>${voltar()}`;
  }

  function passo3() {
    const horas = S.horarios.length
      ? `<div class="horas">${S.horarios.map(h => `
          <button type="button" class="hora-btn ${S.f.ini === h.ini ? 'sel' : ''}" data-act="hora" data-ini="${h.ini}" data-h="${h.hora}">${h.hora}</button>`).join('')}</div>`
      : '<p class="vazio">Sem horários livres neste dia. Volte e escolha outra data.</p>';
    return `<h2>Horários de ${esc(fmtLongo(S.f.data))}</h2>${horas}${voltar()}`;
  }

  function passo4() {
    const f = S.f;
    const sv = S.servicos.find(s => s.id === f.servico);
    return `
      <h2>Confirme seu agendamento</h2>
      <dl class="resumo">
        <div><dt>Cliente</dt><dd>${esc(f.nome)}</dd></div>
        <div><dt>WhatsApp</dt><dd>${esc(f.whatsapp)}</dd></div>
        <div><dt>Serviço</dt><dd>${esc(sv?.nome)} · ${sv?.duracao} min</dd></div>
        <div><dt>Dia</dt><dd>${esc(fmtLongo(f.data))}</dd></div>
        <div><dt>Horário</dt><dd>${f.hora}</dd></div>
        <div><dt>Valor</dt><dd>${brl(sv?.preco)}</dd></div>
      </dl>
      <button type="button" class="btn primario grande" data-act="confirmar">Confirmar agendamento</button>
      ${voltar()}`;
  }

  function renderSucesso() {
    const r = S.resumo;
    $('#app').innerHTML = `
      <section class="card sucesso">
        <div class="check" aria-hidden="true">✓</div>
        <h2>Agendamento confirmado!</h2>
        <p>${esc(r.servico)} com ${esc(r.barbeiro)}<br><b>${esc(dataBR(r.data))} às ${esc(r.hora)}</b></p>
        <p class="muted">Se precisar mudar, fale com a barbearia pelo WhatsApp.</p>
        <button type="button" class="btn primario grande" data-act="novo">Fazer outro agendamento</button>
      </section>`;
  }

  // Barbeiro: login
  function renderLogin() {
    $('#app').innerHTML = `
      <section class="card login">
        <h2>Área do barbeiro</h2>
        <p class="muted">Entre para ver e gerenciar os agendamentos.</p>
        <form data-form="login" class="stack">
          <label>Usuário
            <input name="usuario" autocomplete="username" required>
          </label>
          <label>Senha
            <input name="senha" type="password" autocomplete="current-password" required>
          </label>
          <button type="submit" class="btn primario grande">Entrar</button>
        </form>
        <div class="acoes-passo"><button type="button" class="btn ghost" data-act="voltar-inicio">← Voltar ao agendamento</button></div>
      </section>`;
  }

  // Barbeiro: painel
  function renderBarbeiro() {
    const abas = `
      <nav class="abas" role="tablist">
        <button type="button" class="${S.tab === 'agenda' ? 'on' : ''}" data-act="aba" data-id="agenda">Agenda</button>
        <button type="button" class="${S.tab === 'cad' ? 'on' : ''}" data-act="aba" data-id="cad">Cadastros</button>
      </nav>`;
    $('#app').innerHTML = `
      <section class="painel">
        <div class="painel-top">
          <div><small>Logado como</small><b>${esc(S.user)}</b></div>
          <button type="button" class="btn ghost sm" data-act="sair">Sair</button>
        </div>
        ${abas}
        <div id="conteudo">${S.tab === 'agenda' ? conteudoAgenda() : conteudoCadastros()}</div>
      </section>`;
  }

  function conteudoAgenda() {
    const lista = S.agenda;
    const ativos = lista.filter(a => a.status !== 'cancelado');
    const fat = ativos.reduce((s, a) => s + a.preco, 0);
    const cards = lista.length
      ? lista.map(cardAgenda).join('')
      : '<p class="vazio">Nenhum agendamento neste dia.</p>';
    return `
      <div class="dia-nav">
        <button type="button" class="btn ghost ic" data-act="dia" data-d="-1" aria-label="Dia anterior">‹</button>
        <div class="dia-atual">
          <b>${esc(fmtLongo(S.dia))}</b>
          <input type="date" id="diaInput" value="${S.dia}" aria-label="Escolher data">
        </div>
        <button type="button" class="btn ghost ic" data-act="dia" data-d="1" aria-label="Próximo dia">›</button>
      </div>
      <div class="dia-acoes"><button type="button" class="btn ghost sm" data-act="hoje">Ir para hoje</button></div>
      <div class="stats">
        <div><b>${ativos.length}</b><span>ativos</span></div>
        <div><b>${ativos.filter(a => a.status === 'concluido').length}</b><span>concluídos</span></div>
        <div><b>${brl(fat)}</b><span>previsto</span></div>
      </div>
      ${cards}`;
  }

  function cardAgenda(a) {
    const msg = `Olá ${a.cliente}, seu horário na barbearia está confirmado para ${dataBR(S.dia)} às ${a.hora}.`;
    const zap = a.telefone
      ? `<a class="zap" target="_blank" rel="noopener" href="${zapLink(a.telefone, msg)}">💬 WhatsApp · ${esc(fmtTel(a.telefone.replace(/^55/, '')))}</a>`
      : '';
    const acoes = `
      ${a.status === 'agendado' ? `
        <button type="button" class="btn sm" data-act="st" data-id="${a.id}" data-s="concluido">✔ Concluir</button>
        <button type="button" class="btn ghost sm" data-act="st" data-id="${a.id}" data-s="cancelado">Cancelar</button>` : ''}
      <button type="button" class="btn danger sm" data-act="del" data-id="${a.id}">Excluir</button>`;
    return `
      <article class="ag ${a.status}">
        <div class="ag-hora">${a.hora}<small>${a.fim}</small></div>
        <div>
          <div class="ag-top">
            <b>${esc(a.cliente)}</b>
            <span class="badge ${a.status}">${ROTULO[a.status]}</span>
          </div>
          <div class="muted">${esc(a.servico)} · ${esc(a.barbeiro)} · ${brl(a.preco)}</div>
          ${zap}
          <div class="ag-acoes">${acoes}</div>
        </div>
      </article>`;
  }

  function conteudoCadastros() {
    return `
      <h3>Barbeiros</h3>
      <form data-form="barb" class="linha">
        <input name="nome" placeholder="Nome do barbeiro" maxlength="80" required>
        <button type="submit" class="btn ghost sm">Adicionar</button>
      </form>
      <ul class="lista">
        ${S.barbeiros.map(b => `
          <li><span>${esc(b.nome)}</span>
            <button type="button" class="btn danger sm" data-act="rem-barb" data-id="${b.id}">Remover</button></li>`).join('')
          || '<li class="muted">Nenhum barbeiro cadastrado.</li>'}
      </ul>

      <h3>Serviços</h3>
      <form data-form="serv" class="stack">
        <input name="nome" placeholder="Nome do serviço" maxlength="80" required>
        <div class="linha">
          <input name="duracao" type="number" min="5" max="240" step="5" placeholder="Minutos" inputmode="numeric" required>
          <input name="preco" type="number" min="0" max="9999" step="0.5" placeholder="Preço (R$)" inputmode="decimal" required>
          <button type="submit" class="btn ghost sm">Adicionar</button>
        </div>
      </form>
      <ul class="lista">
        ${S.servicos.map(s => `
          <li><span>${esc(s.nome)}<small class="muted">${s.duracao} min · ${brl(s.preco)}</small></span>
            <button type="button" class="btn danger sm" data-act="rem-serv" data-id="${s.id}">Remover</button></li>`).join('')
          || '<li class="muted">Nenhum serviço cadastrado.</li>'}
      </ul>`;
  }

  // ---------- Fluxo do cliente ----------
  async function carregarDatas() {
    const r = await api('datas', { params: `&servico=${S.f.servico}` });
    S.datas = r.datas;
  }

  async function carregarHorarios() {
    const r = await api('horarios', { params: `&servico=${S.f.servico}&data=${S.f.data}` });
    S.horarios = r.horarios;
  }

  async function enviarDados(form) {
    const nome = form.nome.value.trim();
    const digitos = form.whatsapp.value.replace(/\D/g, '');
    S.f.nome = nome;
    S.f.whatsapp = form.whatsapp.value;
    if (nome.length < 2) return toast('Informe seu nome.', 'err');
    if (digitos.length < 10 || digitos.length > 11) return toast('Informe um WhatsApp com DDD.', 'err');
    if (!S.f.servico) return toast('Escolha um serviço.', 'err');
    await carregarDatas();
    S.f.data = null;
    S.f.ini = null;
    S.passo = 2;
    render();
  }

  async function confirmar() {
    try {
      const r = await api('agendar', {
        method: 'POST',
        body: {
          nome: S.f.nome,
          whatsapp: S.f.whatsapp.replace(/\D/g, ''),
          servico_id: S.f.servico,
          data: S.f.data,
          ini: S.f.ini,
        },
      });
      S.resumo = r.resumo;
      S.passo = 5;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast(err.message, 'err');
      if (err.status === 409) {
        // Horário foi ocupado por outro cliente: volta para escolher outro
        await carregarHorarios().catch(() => {});
        S.f.ini = null;
        S.passo = 3;
        render();
      }
    }
  }

  // ---------- Área do barbeiro ----------
  async function carregarAgenda() {
    try {
      const r = await api('agenda', { params: `&data=${S.dia}` });
      S.agenda = r.agendamentos;
      renderBarbeiro();
    } catch (err) {
      if (err.status === 401) {
        S.user = null;
        toast('Sua sessão expirou. Entre novamente.', 'err');
        go('login');
        return;
      }
      toast(err.message, 'err');
    }
  }

  async function acao(act, el) {
    switch (act) {
      case 'serv':
        S.f.servico = Number(el.dataset.id);
        return render();

      case 'voltar':
        if (S.passo > 1) S.passo -= 1;
        return render();

      case 'data':
        S.f.data = el.dataset.id;
        S.f.ini = null;
        try { await carregarHorarios(); } catch (e) { return toast(e.message, 'err'); }
        S.passo = 3;
        return render();

      case 'hora':
        S.f.ini = Number(el.dataset.ini);
        S.f.hora = el.dataset.h;
        S.passo = 4;
        return render();

      case 'confirmar':
        return confirmar();

      case 'novo':
        Object.assign(S.f, { data: null, ini: null, hora: null, servico: null });
        S.passo = 1;
        return render();

      case 'voltar-inicio':
        return go('inicio');

      case 'sair':
        await api('sair', { method: 'POST' }).catch(() => {});
        S.user = null;
        toast('Você saiu da área do barbeiro.');
        return go('inicio');

      case 'aba':
        S.tab = el.dataset.id;
        if (S.tab === 'agenda') return carregarAgenda();
        return renderBarbeiro();

      case 'dia':
        S.dia = addDias(S.dia, Number(el.dataset.d));
        return carregarAgenda();

      case 'hoje':
        S.dia = hojeISO();
        return carregarAgenda();

      case 'st':
        await api('status', { method: 'POST', body: { id: Number(el.dataset.id), status: el.dataset.s } });
        toast(el.dataset.s === 'concluido' ? 'Atendimento concluído.' : 'Agendamento cancelado.');
        return carregarAgenda();

      case 'del':
        if (!confirm('Excluir este agendamento? Essa ação não pode ser desfeita.')) return;
        await api('excluir', { method: 'POST', body: { id: Number(el.dataset.id) } });
        toast('Agendamento excluído.');
        return carregarAgenda();

      case 'rem-barb':
        if (!confirm('Remover este barbeiro da agenda?')) return;
        await api('barbeiro_remover', { method: 'POST', body: { id: Number(el.dataset.id) } });
        await carregarCatalogo();
        toast('Barbeiro removido.');
        return renderBarbeiro();

      case 'rem-serv':
        if (!confirm('Remover este serviço?')) return;
        await api('servico_remover', { method: 'POST', body: { id: Number(el.dataset.id) } });
        await carregarCatalogo();
        toast('Serviço removido.');
        return renderBarbeiro();
    }
  }

  // ---------- Eventos ----------
  document.addEventListener('click', async e => {
    const el = e.target.closest('[data-act],[data-go]');
    if (!el) return;
    if (el.dataset.go) {
      if (el.dataset.go === 'login') {
        if (S.user) {
          S.view = 'barbeiro';
          S.tab = 'agenda';
          S.dia = hojeISO();
          return carregarAgenda();
        }
        return go('login');
      }
      return go(el.dataset.go);
    }
    try {
      await acao(el.dataset.act, el);
    } catch (err) {
      toast(err.message, 'err');
    }
  });

  document.addEventListener('input', e => {
    const form = e.target.form;
    if (!form || form.dataset.form !== 'dados') return;
    if (e.target.name === 'whatsapp') e.target.value = fmtTel(e.target.value);
    S.f[e.target.name] = e.target.value;
  });

  document.addEventListener('change', e => {
    if (e.target.id === 'diaInput') {
      S.dia = e.target.value || hojeISO();
      carregarAgenda();
    }
  });

  document.addEventListener('submit', async e => {
    const form = e.target;
    const tipo = form.dataset.form;
    if (!tipo) return;
    e.preventDefault();
    try {
      if (tipo === 'dados') return await enviarDados(form);

      if (tipo === 'login') {
        const usuario = form.usuario.value.trim();
        await api('login', { method: 'POST', body: { usuario, senha: form.senha.value } });
        S.user = usuario;
        S.view = 'barbeiro';
        S.tab = 'agenda';
        S.dia = hojeISO();
        return carregarAgenda();
      }

      if (tipo === 'barb') {
        await api('barbeiro_salvar', { method: 'POST', body: { nome: form.nome.value.trim() } });
        await carregarCatalogo();
        toast('Barbeiro adicionado.');
        return renderBarbeiro();
      }

      if (tipo === 'serv') {
        await api('servico_salvar', {
          method: 'POST',
          body: {
            nome: form.nome.value.trim(),
            duracao: Number(form.duracao.value),
            preco: Number(form.preco.value),
          },
        });
        await carregarCatalogo();
        toast('Serviço adicionado.');
        return renderBarbeiro();
      }
    } catch (err) {
      toast(err.message, 'err');
    }
  });

  // ---------- Início ----------
  async function init() {
    $('#ano').textContent = new Date().getFullYear();
    S.dia = hojeISO();
    try { S.info = await api('info'); preencherRodape(); } catch (e) { /* rodapé fica vazio */ }
    try { await carregarCatalogo(); } catch (e) { toast('Não foi possível carregar os serviços.', 'err'); }
    try {
      const me = await api('me');
      if (me.logado) S.user = me.usuario;
    } catch (e) { /* sem sessão */ }
    render();
  }

  init();
})();
