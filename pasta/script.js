/* =====================================================
   EFFUGIUM - SISTEMA OPERACIONAL
===================================================== */

let abaAtual = 'dashboard';
let dataFiltro = new Date().toISOString().split('T')[0];

let reservas = JSON.parse(localStorage.getItem('effugium_reservas') || '[]');
let avisos = JSON.parse(localStorage.getItem('effugium_avisos') || '[]');

/* =====================================================
   HORÁRIOS CONFORME TABELA
   0: Dom (13-22) | 1: Seg (Fechado) | 2-5: Ter-Sex (07-16) | 6: Sáb (13-22)
===================================================== */
const horariosFuncionamento = {
    0: ['13:00', '14:30', '16:00', '17:30', '19:00', '20:30'], // Domingo
    1: [],                                                     // Segunda (Fechado)
    2: ['07:00', '08:30', '10:00', '11:30', '13:00', '14:30'], // Terça
    3: ['07:00', '08:30', '10:00', '11:30', '13:00', '14:30'], // Quarta
    4: ['07:00', '08:30', '10:00', '11:30', '13:00', '14:30'], // Quinta
    5: ['07:00', '08:30', '10:00', '11:30', '13:00', '14:30'], // Sexta
    6: ['13:00', '14:30', '16:00', '17:30', '19:00', '20:30']  // Sábado
};

const nomesDias = [
    'DOMINGO', 'SEGUNDA-FEIRA', 'TERÇA-FEIRA', 
    'QUARTA-FEIRA', 'QUINTA-FEIRA', 'SEXTA-FEIRA', 'SÁBADO'
];

const nomesSetores = {
    pedidos: 'PEDIDOS RECEBIDOS',
    recepcao: 'RECEPÇÃO / CHECK-IN',
    operacao: 'OPERAÇÃO (EM JOGO)',
    reset: 'RESET DAS SALAS',
    concluidas: 'OPERACIONAL CONCLUÍDO',
    Todos: 'TODOS OS SETORES'
};

const fluxoSetores = {
    pedidos: { proximo: 'recepcao', acao: 'Encaminhar para Recepção ➔' },
    recepcao: { proximo: 'operacao', acao: 'Iniciar Operação (Entrar em Jogo) ➔' },
    operacao: { proximo: 'reset', acao: 'Finalizar Jogo e Enviar p/ Reset ➔' },
    reset: { proximo: 'concluidas', acao: 'Concluir Reset e Liberar Sala ✔' }
};

const salas = [
    { nome: 'Porão do Serial Killer', descricao: 'Uma fuga sombria onde cada pista pode revelar algo pior.' },
    { nome: 'Jogos Mortais', descricao: 'Desafios, enigmas e decisões sob pressão.' },
    { nome: 'Circo de Horrores', descricao: 'O espetáculo começou. Agora encontre uma saída.' },
    { nome: 'Sozinho no Espaço?', descricao: 'Uma experiência claustrofóbica em meio ao desconhecido.' },
    { nome: 'Escape do Alternativo', descricao: 'Um ambiente estranho onde nada parece estar no lugar.' }
];

/* =====================================================
   INICIALIZAÇÃO & NAVEGAÇÃO
===================================================== */
document.addEventListener('DOMContentLoaded', iniciarSistema);

function iniciarSistema() {
    const filtro = document.getElementById('filtro-data');
    if (filtro) filtro.value = dataFiltro;

    atualizarDiaSemana();
    atualizarScheduleBanner();
    atualizarBadges();
    switchTab('dashboard');
}

function switchTab(tab) {
    abaAtual = tab;

    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));

    const botoes = document.querySelectorAll('.nav-btn');
    botoes.forEach(btn => {
        const texto = btn.innerText.toLowerCase();
        if (
            (tab === 'dashboard' && texto.includes('painel')) ||
            (tab === 'pedidos' && texto.includes('pedidos')) ||
            (tab === 'recepcao' && texto.includes('recepção')) ||
            (tab === 'operacao' && texto.includes('operação')) ||
            (tab === 'reset' && texto.includes('reset')) ||
            (tab === 'concluidas' && texto.includes('concluídas')) ||
            (tab === 'avisos' && texto.includes('comunicações'))
        ) {
            btn.classList.add('active');
        }
    });

    const titulos = {
        dashboard: 'Painel Geral de Operações',
        pedidos: 'Controle de Pedidos',
        recepcao: 'Recepção e Check-in',
        operacao: 'Operação das Salas em Andamento',
        reset: 'Reset e Higienização de Salas',
        concluidas: 'Operações Concluídas do Dia',
        avisos: 'Comunicações Intersetoriais'
    };

    document.getElementById('page-title').textContent = titulos[tab] || 'Effugium';

    renderizarConteudo(tab);
    atualizarBadges();
}

function renderizarConteudo(tab) {
    const area = document.getElementById('content-area');
    if (!area) return;

    if (tab === 'dashboard') {
        area.innerHTML = renderDashboard();
        return;
    }

    if (tab === 'avisos') {
        area.innerHTML = renderAvisos();
        return;
    }

    if (tab === 'concluidas') {
        area.innerHTML = renderConcluidas();
        return;
    }

    area.innerHTML = renderSetor(tab);
}

/* =====================================================
   PAINEL DASHBOARD
===================================================== */
function renderDashboard() {
    const reservasHoje = reservas.filter(r => r.data === dataFiltro);
    const totalJogadores = reservasHoje.reduce((total, r) => total + Number(r.jogadores || 0), 0);
    const avisosPendentes = contarTodosAvisosPendentes();

    return `
        <div class="panel-grid">
            <div class="card">
                <div class="card-label">Reservas no dia</div>
                <div class="card-value red">${reservasHoje.length}</div>
            </div>
            <div class="card">
                <div class="card-label">Jogadores previstos</div>
                <div class="card-value">${totalJogadores}</div>
            </div>
            <div class="card">
                <div class="card-label">Alertas pendentes</div>
                <div class="card-value red">${avisosPendentes}</div>
            </div>
            <div class="card">
                <div class="card-label">Salas Ativas</div>
                <div class="card-value">${salas.length}</div>
            </div>
        </div>

        ${renderAlertasDashboard()}

        <div class="section">
            <div class="section-header">
                <h2>RESERVAS DO DIA</h2>
                <span>${formatarData(dataFiltro)}</span>
            </div>
            ${renderReservasHoje(reservasHoje)}
        </div>

        <div class="section">
            <div class="section-header">
                <h2>SALAS DO EFFUGIUM</h2>
                <span>${salas.length} EXPERIÊNCIAS</span>
            </div>
            <div class="room-grid">
                ${salas.map((sala, index) => `
                    <div class="room-card">
                        <div class="room-number">SALA 0${index + 1}</div>
                        <h3>${sala.nome}</h3>
                        <p>${sala.descricao}</p>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
}

function renderAlertasDashboard() {
    const pendentes = avisos.filter(a => !a.lidos || !a.lidos.includes('dashboard'));
    if (!pendentes.length) return '';

    return `
        <div class="section">
            <div class="section-header">
                <h2>ALERTAS RECENTES</h2>
                <span>${pendentes.length} PENDENTE(S)</span>
            </div>
            <div class="notification-list">
                ${pendentes.slice().reverse().slice(0, 5).map(renderNotificacao).join('')}
            </div>
        </div>
    `;
}

function renderReservasHoje(lista) {
    if (!lista.length) {
        return `
            <div class="empty-state">
                <h3>NENHUMA RESERVA</h3>
                <p>Não existem reservas cadastradas para esta data.</p>
            </div>
        `;
    }

    const ordenadas = [...lista].sort((a, b) => a.horario.localeCompare(b.horario));

    return `
        <div class="reservation-list">
            ${ordenadas.map(r => `
                <div class="reservation-item">
                    <div class="reservation-time">${r.horario}</div>
                    <div>
                        <div class="reservation-name">${escapeHtml(r.cliente)}</div>
                        <div class="reservation-room">${escapeHtml(r.sala)}</div>
                    </div>
                    <div class="status-badge status-${r.status || 'pedidos'}">
                        ${(r.status || 'pedidos').toUpperCase()}
                    </div>
                    <div class="reservation-players">${r.jogadores} jogadores</div>
                </div>
            `).join('')}
        </div>
    `;
}

/* =====================================================
   SETORES DINÂMICOS (KANBAN)
===================================================== */
function renderSetor(setor) {
    const alertas = obterAvisosDoSetor(setor);
    marcarAvisosComoVisualizados(setor);

    const processosDoSetor = reservas.filter(
        r => r.data === dataFiltro && (r.status || 'pedidos') === setor
    ).sort((a, b) => a.horario.localeCompare(b.horario));

    const infoFluxo = fluxoSetores[setor];

    return `
        ${renderAlertasSetor(alertas)}

        <div class="section">
            <div class="section-header">
                <h2>${nomesSetores[setor] || 'SETOR'}</h2>
                <span>${processosDoSetor.length} PROCESSO(S) EM ANDAMENTO</span>
            </div>

            ${processosDoSetor.length === 0 ? `
                <div class="empty-state">
                    <h3>NENHUM PROCESSO NESTE SETOR</h3>
                    <p>Não há reservas na etapa de ${nomesSetores[setor]} para esta data.</p>
                </div>
            ` : `
                <div class="process-grid">
                    ${processosDoSetor.map(r => `
                        <div class="process-card process-${setor}">
                            <div class="process-header">
                                <span class="process-time">⏰ ${r.horario}</span>
                                <span class="process-players">👥 ${r.jogadores} Jogadores</span>
                            </div>
                            <div class="process-body">
                                <h3 class="process-title">${escapeHtml(r.cliente)}</h3>
                                <div class="process-room">🚪 ${escapeHtml(r.sala)}</div>
                            </div>
                            <div class="process-footer">
                                ${infoFluxo ? `
                                    <button class="btn btn-advance" onclick="avancarSetor(${r.id})">
                                        ${infoFluxo.acao}
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    `).join('')}
                </div>
            `}
        </div>
    `;
}

function avancarSetor(idReserva) {
    const res = reservas.find(r => r.id === idReserva);
    if (!res) return;

    const statusAtual = res.status || 'pedidos';
    const proximaEtapa = fluxoSetores[statusAtual]?.proximo;

    if (proximaEtapa) {
        res.status = proximaEtapa;
        salvarDados();
        atualizarBadges();
        renderizarConteudo(abaAtual);

        const nomeProximo = nomesSetores[proximaEtapa] || proximaEtapa.toUpperCase();
        mostrarNotificacaoVisual(
            'PROCESSO ENCAMINHADO',
            `${res.cliente} foi enviado para: ${nomeProximo}`
        );
    }
}

function renderConcluidas() {
    const concluidasHoje = reservas.filter(
        r => r.data === dataFiltro && r.status === 'concluidas'
    );

    return `
        <div class="section">
            <div class="section-header">
                <h2>OPERAÇÕES FINALIZADAS</h2>
                <span>${concluidasHoje.length} CONCLUÍDA(S)</span>
            </div>

            ${concluidasHoje.length === 0 ? `
                <div class="empty-state">
                    <h3>NENHUMA OPERAÇÃO CONCLUÍDA HOJE</h3>
                    <p>As reservas concluídas no setor de Reset ficarão arquivadas aqui.</p>
                </div>
            ` : `
                <div class="process-grid">
                    ${concluidasHoje.map(r => `
                        <div class="process-card process-concluidas">
                            <div class="process-header">
                                <span class="process-time">⏰ ${r.horario}</span>
                                <span class="process-players">👥 ${r.jogadores} Jogadores</span>
                            </div>
                            <div class="process-body">
                                <h3 class="process-title">${escapeHtml(r.cliente)}</h3>
                                <div class="process-room">🚪 ${escapeHtml(r.sala)}</div>
                            </div>
                            <div class="process-footer">
                                <span class="tag-finished">✓ OPERAÇÃO FINALIZADA COM SUCESSO</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `}
        </div>
    `;
}

/* =====================================================
   ALERTAS & COMUNICAÇÕES
===================================================== */
function renderAlertasSetor(lista) {
    if (!lista.length) return '';

    return `
        <div>
            ${lista.slice().reverse().map(aviso => `
                <div class="notification urgente" style="margin-bottom: 16px;">
                    <div class="notification-title">
                        <strong>NOVA COMUNICAÇÃO</strong>
                        <span>${formatarHora(aviso.data)}</span>
                    </div>
                    <p>${escapeHtml(aviso.mensagem)}</p>
                </div>
            `).join('')}
        </div>
    `;
}

function renderAvisos() {
    if (!avisos.length) {
        return `
            <div class="section">
                <div class="empty-state">
                    <h3>NENHUMA COMUNICAÇÃO</h3>
                    <p>Não existem avisos registrados.</p>
                </div>
            </div>
        `;
    }

    return `
        <div class="section">
            <div class="section-header">
                <h2>COMUNICAÇÕES INTERSETORIAIS</h2>
                <span>${avisos.length} REGISTRO(S)</span>
            </div>
            <div class="notification-list">
                ${avisos.slice().reverse().map(renderNotificacao).join('')}
            </div>
        </div>
    `;
}

function renderNotificacao(aviso) {
    const setor = nomesSetores[aviso.setor] || aviso.setor;

    return `
        <div class="notification ${aviso.prioridade || 'normal'}">
            <div class="notification-title">
                <strong>COMUNICAÇÃO • ${setor}</strong>
                <span class="notification-time">${formatarHora(aviso.data)}</span>
            </div>
            <p>${escapeHtml(aviso.mensagem)}</p>
        </div>
    `;
}

function criarAviso(event) {
    event.preventDefault();

    const setor = document.getElementById('aviso-setor').value;
    const mensagem = document.getElementById('aviso-mensagem').value.trim();
    const prioridade = document.getElementById('aviso-prioridade').value;

    if (!mensagem) return;

    const novoAviso = {
        id: Date.now(),
        setor: setor,
        mensagem: mensagem,
        prioridade: prioridade,
        data: new Date().toISOString(),
        lidos: []
    };

    avisos.push(novoAviso);
    salvarDados();

    document.getElementById('form-aviso').reset();
    closeModal('modal-aviso');
    atualizarBadges();
    renderizarConteudo(abaAtual);

    mostrarNotificacaoVisual('COMUNICAÇÃO ENVIADA', 'O aviso foi distribuído para a equipe.');
}

function obterAvisosDoSetor(setor) {
    return avisos.filter(aviso => aviso.setor === setor || aviso.setor === 'Todos');
}

function contarAvisosPendentes(setor) {
    return avisos.filter(aviso => {
        const pertence = aviso.setor === setor || aviso.setor === 'Todos';
        if (!pertence) return false;
        const lidos = aviso.lidos || [];
        return !lidos.includes(setor);
    }).length;
}

function contarTodosAvisosPendentes() {
    const setores = ['pedidos', 'recepcao', 'operacao', 'reset'];
    let total = 0;
    setores.forEach(setor => { total += contarAvisosPendentes(setor); });
    return total;
}

function atualizarBadges() {
    const setores = ['pedidos', 'recepcao', 'operacao', 'reset'];

    setores.forEach(setor => {
        const badge = document.getElementById(`badge-${setor}`);
        if (!badge) return;

        const qtdProcessos = reservas.filter(
            r => r.data === dataFiltro && (r.status || 'pedidos') === setor
        ).length;

        badge.textContent = qtdProcessos;
        badge.style.display = qtdProcessos > 0 ? 'flex' : 'none';
    });

    const badgeAvisos = document.getElementById('badge-avisos');
    if (badgeAvisos) {
        badgeAvisos.textContent = avisos.length;
        badgeAvisos.style.display = avisos.length > 0 ? 'flex' : 'none';
    }
}

function marcarAvisosComoVisualizados(setor) {
    avisos.forEach(aviso => {
        if (aviso.setor === setor || aviso.setor === 'Todos') {
            if (!aviso.lidos) aviso.lidos = [];
            if (!aviso.lidos.includes(setor)) aviso.lidos.push(setor);
        }
    });
    salvarDados();
}

/* =====================================================
   RESERVAS E HORÁRIOS DA TABELA
===================================================== */
function criarReserva(event) {
    event.preventDefault();

    const cliente = document.getElementById('res-cliente').value.trim();
    const sala = document.getElementById('res-sala').value;
    const data = document.getElementById('res-data').value;
    const horario = document.getElementById('res-horario').value;
    const jogadores = document.getElementById('res-jogadores').value;

    if (!cliente || !sala || !data || !horario) return;

    const dataObj = new Date(`${data}T12:00:00`);
    const dia = dataObj.getDay();
    const horarios = horariosFuncionamento[dia] || [];

    if (!horarios.includes(horario)) {
        alert('Este horário não está disponível para este dia.');
        return;
    }

    const jaExiste = reservas.some(r => r.data === data && r.horario === horario && r.sala === sala);
    if (jaExiste) {
        alert('Este horário já possui uma reserva para esta sala.');
        return;
    }

    reservas.push({
        id: Date.now(),
        cliente: cliente,
        sala: sala,
        data: data,
        horario: horario,
        jogadores: Number(jogadores),
        status: 'pedidos'
    });

    salvarDados();

    document.getElementById('form-reserva').reset();
    document.getElementById('res-data').value = dataFiltro;
    atualizarHorariosDisponiveis();
    closeModal('modal-reserva');
    atualizarBadges();
    renderizarConteudo(abaAtual);

    mostrarNotificacaoVisual('RESERVA REGISTRADA', `${cliente} foi adicionado aos Pedidos.`);
}

function atualizarHorariosDisponiveis() {
    const campoData = document.getElementById('res-data');
    const campoHorario = document.getElementById('res-horario');
    const helper = document.getElementById('alerta-horario');

    if (!campoData || !campoHorario) return;

    const data = campoData.value;
    if (!data) {
        campoHorario.innerHTML = `<option value="">Selecione uma data</option>`;
        return;
    }

    const dataObj = new Date(`${data}T12:00:00`);
    const dia = dataObj.getDay();
    const horarios = horariosFuncionamento[dia] || [];

    campoHorario.innerHTML = '';

    if (!horarios.length) {
        campoHorario.innerHTML = `<option value="">FECHADO (SEGUNDA-FEIRA)</option>`;
        if (helper) {
            helper.textContent = `Estabelecimento fechado na ${nomesDias[dia]}.`;
            helper.className = 'form-helper error';
        }
        return;
    }

    horarios.forEach(horario => {
        const ocupado = reservas.some(r => r.data === data && r.horario === horario);
        const option = document.createElement('option');
        option.value = horario;
        option.textContent = ocupado ? `${horario} — OCUPADO` : horario;
        option.disabled = ocupado;
        campoHorario.appendChild(option);
    });

    if (helper) {
        helper.textContent = `${nomesDias[dia]} • ${horarios.length} horários disponíveis.`;
        helper.className = 'form-helper';
    }
}

function alterarDataFiltro(valor) {
    if (!valor) return;
    dataFiltro = valor;
    atualizarDiaSemana();
    atualizarScheduleBanner();
    atualizarBadges();
    renderizarConteudo(abaAtual);
}

function atualizarDiaSemana() {
    const campo = document.getElementById('dia-semana');
    if (!campo) return;
    const data = new Date(`${dataFiltro}T12:00:00`);
    campo.textContent = nomesDias[data.getDay()];
}

function atualizarScheduleBanner() {
    const banner = document.getElementById('schedule-banner');
    if (!banner) return;

    const data = new Date(`${dataFiltro}T12:00:00`);
    const dia = data.getDay();
    const horarios = horariosFuncionamento[dia] || [];

    if (!horarios.length) {
        banner.className = 'schedule-banner closed';
        banner.innerHTML = `<strong>${nomesDias[dia]}</strong> &nbsp; • &nbsp; EFFUGIUM FECHADO`;
        return;
    }

    banner.className = 'schedule-banner';
    banner.innerHTML = `
        <strong>${nomesDias[dia]}</strong> &nbsp; • &nbsp; 
        HORÁRIO: ${horarios[0]} às ${horarios[horarios.length - 1]} &nbsp;
        (${horarios.join(' • ')})
    `;
}

function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add('open');

    if (id === 'modal-reserva') {
        const campoData = document.getElementById('res-data');
        if (campoData) {
            campoData.value = dataFiltro;
            atualizarHorariosDisponiveis();
        }
    }
}

function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove('open');
}

document.addEventListener('click', function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.classList.remove('open');
    }
});

function salvarDados() {
    localStorage.setItem('effugium_reservas', JSON.stringify(reservas));
    localStorage.setItem('effugium_avisos', JSON.stringify(avisos));
}

function mostrarNotificacaoVisual(titulo, mensagem) {
    const existente = document.getElementById('system-toast');
    if (existente) existente.remove();

    const toast = document.createElement('div');
    toast.id = 'system-toast';
    toast.innerHTML = `
        <strong>${escapeHtml(titulo)}</strong>
        <span>${escapeHtml(mensagem)}</span>
    `;

    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}

function formatarData(data) {
    if (!data) return '---';
    const partes = data.split('-');
    return partes.length !== 3 ? data : `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function formatarHora(data) {
    if (!data) return '---';
    const d = new Date(data);
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}