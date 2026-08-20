const STORAGE_KEY = "effugium_logistica_v1";

/* =========================================
   CONFIGURAÇÕES
========================================= */

const ROOMS = [
  "Porão do Serial Killer",
  "Jogos Mortais",
  "Circo de Horrores",
  "Sozinho no Espaço?",
  "Escape do Alternativo"
];

const PIPELINE = [
  "Pedidos",
  "Recepção",
  "Operação",
  "Reset"
];

const SECTORS = {
  Pedidos: {
    view: "pedidos",
    duty: "Receber, conferir e distribuir novas reservas para os setores responsáveis."
  },
  Recepção: {
    view: "recepcao",
    duty: "Confirmar a chegada do grupo, conferir a reserva, orientar o cliente e realizar o briefing."
  },
  Operação: {
    view: "operacao",
    duty: "Acompanhar a experiência, controlar o cronômetro, monitorar a sala e enviar dicas quando necessário."
  },
  Reset: {
    view: "reset",
    duty: "Reorganizar pistas, chaves, cadeados, efeitos e ambiente para liberar a sala para o próximo grupo."
  },
  Manutenção: {
    view: "manutencao",
    duty: "Prevenir e corrigir falhas em mecanismos, iluminação, áudio, sensores e equipamentos."
  },
  Estoque: {
    view: "estoque",
    duty: "Controlar materiais, consumíveis e peças de reposição, mantendo estoque mínimo operacional."
  },
  Equipe: {
    view: "equipe",
    duty: "Organizar responsáveis, escalas, distribuição de tarefas e acompanhamento da operação."
  }
};

/* =========================================
   HORÁRIO DE FUNCIONAMENTO EXATO
========================================= */

const HOURS = {
  0: ["13:00", "22:00"], // DOMINGO
  1: null,               // SEGUNDA-FEIRA (FECHADO)
  2: ["07:00", "16:00"], // TERÇA-FEIRA
  3: ["07:00", "16:00"], // QUARTA-FEIRA
  4: ["07:00", "16:00"], // QUINTA-FEIRA
  5: ["07:00", "16:00"], // SEXTA-FEIRA
  6: ["13:00", "22:00"]  // SÁBADO
};

const DAY_NAMES = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado"
];

/* =========================================
   ESTADO DA APLICAÇÃO
========================================= */

let state = loadState();
let currentView = "dashboard";
let selectedDate = todayISO();

/* =========================================
   STORAGE E PERSISTÊNCIA
========================================= */

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {
      reservations: [],
      tasks: [],
      messages: []
    };
  } catch {
    return {
      reservations: [],
      tasks: [],
      messages: []
    };
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/* =========================================
   UTILITÁRIOS DE DATA E HORA
========================================= */

function uid(prefix = "id") {
  return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
}

function todayISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function addDaysISO(iso, days) {
  const d = dateObj(iso);
  d.setDate(d.getDate() + days);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function dateObj(iso) {
  return new Date(iso + "T00:00:00");
}

function fmtDate(iso) {
  return dateObj(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

function nowTime() {
  return new Date().toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function esc(value = "") {
  return String(value).replace(/[&<>'"]/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;"
  }[char]));
}

function minutes(hm) {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}

function addHour(hm) {
  const m = minutes(hm) + 60;
  return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
}

/* =========================================
   SLOTS E HORÁRIOS DE FUNCIONAMENTO
========================================= */

function slotsFor(date) {
  const day = dateObj(date).getDay();
  const h = HOURS[day];

  if (!h) {
    return [];
  }

  let output = [];
  for (let m = minutes(h[0]); m <= minutes(h[1]) - 60; m += 30) {
    output.push(
      String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0")
    );
  }

  return output;
}

function isOpen(date) {
  return !!HOURS[dateObj(date).getDay()];
}

/* =========================================
   GERENCIAMENTO DE TAREFAS E NOTIFICAÇÕES
========================================= */

function getReservation(id) {
  return state.reservations.find(r => r.id === id);
}

function createTask(sector, title, description, reservationId = null, priority = "normal") {
  const created = Date.now();
  // REGRA DE TEMPO: OPERAÇÃO TEM 1 HORA (60 min), DEMAIS SETORES 30 MINUTOS
  const limitMinutes = (sector === "Operação") ? 60 : 30;

  state.tasks.push({
    id: uid("task"),
    sector,
    title,
    description,
    reservationId,
    priority,
    status: "pending",
    createdAt: created,
    dueAt: created + limitMinutes * 60 * 1000
  });
}

function unreadMessages(sector) {
  return state.messages.filter(
    m => !m.read && (m.to === "Todos" || m.to === sector)
  ).length;
}

function pendingTasks(sector) {
  return state.tasks.filter(t => t.sector === sector && t.status !== "done").length;
}

function newReservations() {
  return state.reservations.filter(r => r.status === "Nova").length;
}

function notify(text, type = "") {
  const element = document.createElement("div");
  element.className = "toast " + type;
  element.textContent = text;
  document.getElementById("toastContainer").appendChild(element);
  setTimeout(() => element.remove(), 3800);
}

/* =========================================
   RENDERIZAÇÃO GERAL
========================================= */

function render() {
  renderDashboard();
  renderPedidos();

  Object.keys(SECTORS)
    .filter(sector => sector !== "Pedidos")
    .forEach(renderSector);

  renderCommunication();
  updateBadges();
  updateHeader();
}

function updateHeader() {
  document.getElementById("pageTitle").textContent =
    currentView === "comunicacao"
      ? "Comunicação"
      : currentView === "dashboard"
      ? "Dashboard"
      : currentView[0].toUpperCase() + currentView.slice(1);
}

function updateBadges() {
  document.querySelectorAll("[data-badge]").forEach(element => {
    const sector = element.dataset.badge;
    let number;

    if (sector === "Pedidos") {
      number = newReservations() + pendingTasks("Pedidos");
    } else {
      number = pendingTasks(sector) + unreadMessages(sector);
    }

    element.textContent = number || "";
  });

  const total =
    newReservations() +
    state.tasks.filter(t => t.status !== "done").length +
    state.messages.filter(m => !m.read).length;

  document.getElementById("globalNotificationCount").textContent = total || "";
}

/* =========================================
   DASHBOARD
========================================= */

function renderDashboard() {
  const view = document.getElementById("dashboard");
  const date = selectedDate;
  const reservations = state.reservations.filter(r => r.date === date);
  const active = reservations.filter(r => r.status !== "Concluída").length;

  view.innerHTML = `
    <div class="grid kpi-grid">
      <div class="card kpi">
        <div class="kpi-label">RESERVAS DO DIA</div>
        <div class="kpi-value">${reservations.length}</div>
        <div class="kpi-foot">Agenda de ${fmtDate(date)}</div>
      </div>

      <div class="card kpi">
        <div class="kpi-label">PROCESSOS ATIVOS</div>
        <div class="kpi-value">${active}</div>
        <div class="kpi-foot">Reservas ainda em fluxo</div>
      </div>

      <div class="card kpi">
        <div class="kpi-label">TAREFAS PENDENTES</div>
        <div class="kpi-value">${state.tasks.filter(t => t.status !== "done").length}</div>
        <div class="kpi-foot">Operação: 1h | Demais: 30m</div>
      </div>

      <div class="card kpi">
        <div class="kpi-label">STATUS OPERACIONAL</div>
        <div class="kpi-value" style="font-size:20px;color:var(--green)">ONLINE</div>
        <div class="kpi-foot">Central administrativa ativa</div>
      </div>
    </div>

    <div class="section-title">
      <div>
        <h2>Grade de horários</h2>
        <p>Reservas ocupam uma janela de 60 minutos. Clique em um horário livre para cadastrar.</p>
      </div>

      <div class="date-control">
        <button class="nav-date-btn" id="prevDateBtn">&lt;</button>
        <input id="dashboardDate" type="date" value="${date}">
        <button class="nav-date-btn" id="nextDateBtn">&gt;</button>
        <button class="small-btn" id="todayBtn">Hoje</button>
      </div>
    </div>

    <div class="card schedule-card">
      <div class="schedule-head">
        <div>
          <b>${DAY_NAMES[dateObj(date).getDay()]}</b>
          <span class="muted">• ${fmtDate(date)}</span>
        </div>

        <span class="pill ${isOpen(date) ? "green" : "red"}">
          ${
            isOpen(date)
              ? `Aberto ${HOURS[dateObj(date).getDay()][0]}–${HOURS[dateObj(date).getDay()][1]}`
              : "FECHADO"
          }
        </span>
      </div>

      ${renderSchedule(date)}
    </div>

    <div class="section-title">
      <div>
        <h2>Fluxo logístico</h2>
        <p>Avanço dos processos da reserva até o reset.</p>
      </div>
    </div>

    <div class="pipeline">
      ${PIPELINE.map((sector, index) => `
        <div class="stage">
          <div class="num">0${index + 1}</div>
          <b>${sector}</b>
          <small>${stageCount(sector, date)} reserva(s) em processo</small>
        </div>
      `).join("")}

      <div class="stage">
        <div class="num">05</div>
        <b>Concluída</b>
        <small>${reservations.filter(r => r.status === "Concluída").length} reserva(s) concluída(s)</small>
      </div>
    </div>
  `;

  document.getElementById("dashboardDate").addEventListener("change", event => {
    selectedDate = event.target.value;
    render();
  });

  document.getElementById("prevDateBtn").addEventListener("click", () => {
    selectedDate = addDaysISO(selectedDate, -1);
    render();
  });

  document.getElementById("nextDateBtn").addEventListener("click", () => {
    selectedDate = addDaysISO(selectedDate, 1);
    render();
  });

  document.getElementById("todayBtn").addEventListener("click", () => {
    selectedDate = todayISO();
    render();
  });

  view.querySelectorAll(".slot.free").forEach(element => {
    element.addEventListener("click", () => {
      openReservationModal(date, element.dataset.time);
    });
  });
}

function stageCount(stage, date) {
  return state.reservations.filter(
    r => r.date === date && (r.status === stage || (stage === "Pedidos" && r.status === "Nova"))
  ).length;
}

function renderSchedule(date) {
  if (!isOpen(date)) {
    return `
      <div class="closed">
        <strong>ESTABELECIMENTO FECHADO</strong>
        ${DAY_NAMES[dateObj(date).getDay()]} não possui horário de funcionamento.
      </div>
    `;
  }

  const slots = slotsFor(date);

  return `
    <div class="schedule">
      ${slots.map(time => {
        const reservation = state.reservations.find(
          r => r.date === date && r.time === time
        );

        if (reservation) {
          return `
            <div class="slot busy" data-id="${reservation.id}">
              <div class="slot-time">${time} → ${addHour(time)}</div>
              <div class="slot-name">${esc(reservation.customer)}</div>
              <div class="slot-room">${esc(reservation.room)} • ${reservation.people} pessoa(s)</div>
            </div>
          `;
        }

        return `
          <div class="slot free" data-time="${time}">
            <div class="slot-time">${time}</div>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

/* =========================================
   ABA PEDIDOS
========================================= */

function renderPedidos() {
  const view = document.getElementById("pedidos");
  const reservations = [...state.reservations].sort((a,b) => (a.date + a.time).localeCompare(b.date + b.time));

  view.innerHTML = `
    <div class="sector-hero">
      <div>
        <h2>Pedidos & Reservas</h2>
        <p>Central de entrada. Toda nova reserva gera uma notificação e uma tarefa logitística.</p>
      </div>

      <button class="primary-btn" id="newReservationBtn2">＋ Nova reserva</button>
    </div>

    <div class="duty">
      <b>DEVER DO SETOR:</b> ${SECTORS.Pedidos.duty}
    </div>

    <div class="notice-list">
      ${
        state.reservations.filter(r => r.status === "Nova").map(r => `
          <div class="notice">
            <b>🔴 NOVA RESERVA:</b> ${esc(r.customer)} • ${fmtDate(r.date)} (${DAY_NAMES[dateObj(r.date).getDay()]}) às ${r.time} • ${esc(r.room)}.
            Confira e encaminhe para o setor responsável.
          </div>
        `).join("") || `<div class="notice">Nenhuma nova reserva aguardando distribuição.</div>`
      }
    </div>

    <div class="filter-row">
      <select id="resFilter">
        <option value="all">Todas as reservas</option>
        <option value="Nova">Novas</option>
        <option value="Recepção">Recepção</option>
        <option value="Operação">Operação</option>
        <option value="Reset">Reset</option>
        <option value="Concluída">Concluídas</option>
      </select>
    </div>

    <div id="reservationList" class="reservation-grid">
      ${reservations.map(renderReservation).join("") || `<div class="empty">Nenhuma reserva cadastrada.</div>`}
    </div>
  `;

  document.getElementById("newReservationBtn2").onclick = () => openReservationModal(selectedDate);

  document.getElementById("resFilter").addEventListener("change", event => {
    const filter = event.target.value;
    document.getElementById("reservationList").innerHTML =
      reservations.filter(r => filter === "all" || r.status === filter).map(renderReservation).join("") ||
      `<div class="empty">Nenhuma reserva neste filtro.</div>`;
    bindReservationButtons();
  });

  bindReservationButtons();
}

function renderReservation(r) {
  const index = Math.max(0, PIPELINE.indexOf(r.status === "Nova" ? "Pedidos" : r.status));

  return `
    <article class="card reservation ${r.status === "Nova" ? "new" : ""}">
      <div class="reservation-top">
        <div>
          <h3>${esc(r.customer)}</h3>
          <span class="muted">ID ${esc(r.id.slice(-6))}</span>
        </div>
        <span class="status ${r.status === "Concluída" ? "done" : ""}">${esc(r.status)}</span>
      </div>

      <div class="res-info">
        <div class="info-box">
          <small>DATA / HORA</small>
          <b>${fmtDate(r.date)} (${DAY_NAMES[dateObj(r.date).getDay()].slice(0,3)}) • ${r.time}</b>
        </div>
        <div class="info-box">
          <small>SALA</small>
          <b>${esc(r.room)}</b>
        </div>
        <div class="info-box">
          <small>GRUPO</small>
          <b>${r.people} pessoa(s)</b>
        </div>
        <div class="info-box">
          <small>CONTATO</small>
          <b>${esc(r.phone || "Não informado")}</b>
        </div>
      </div>

      <div class="timeline">
        ${[0, 1, 2, 3].map(i => `
          <span class="${r.status === "Concluída" || i <= index ? "active" : ""}"></span>
        `).join("")}
      </div>

      <div class="task-actions">
        ${
          r.status === "Nova"
            ? `<button class="small-btn red advance-res" data-id="${r.id}">[ AVANÇAR PROCESSO ] Encaminhar Recepção →</button>`
            : `<button class="small-btn" data-open-sector="${r.status === "Concluída" ? "Pedidos" : r.status}">
                ${r.status === "Concluída" ? "Fluxo concluído" : "Ver setor atual →"}
               </button>`
        }
        <button class="small-btn delete-res" data-id="${r.id}">Excluir</button>
      </div>
    </article>
  `;
}

function bindReservationButtons() {
  document.querySelectorAll(".advance-res").forEach(button => {
    button.onclick = () => startReservationFlow(button.dataset.id);
  });

  document.querySelectorAll(".delete-res").forEach(button => {
    button.onclick = () => deleteReservation(button.dataset.id);
  });

  document.querySelectorAll("[data-open-sector]").forEach(button => {
    button.onclick = () => showView(button.dataset.openSector);
  });
}

function startReservationFlow(id) {
  const reservation = getReservation(id);
  if (!reservation) return;

  state.tasks
    .filter(t => t.sector === "Pedidos" && t.reservationId === id && t.status !== "done")
    .forEach(t => {
      t.status = "done";
      t.completedAt = Date.now();
    });

  reservation.status = "Recepção";

  createTask(
    "Recepção",
    `Recepcionar ${reservation.customer}`,
    `Conferir reserva de ${reservation.people} pessoa(s), confirmar sala ${reservation.room} e realizar briefing.`,
    reservation.id,
    "alta"
  );

  save();
  notify("Reserva encaminhada para Recepção. Tarefa de 30 minutos criada.");
  render();
}

function deleteReservation(id) {
  if (!confirm("Excluir esta reserva e suas tarefas vinculadas?")) return;

  state.reservations = state.reservations.filter(r => r.id !== id);
  state.tasks = state.tasks.filter(t => t.reservationId !== id);
  save();
  notify("Reserva excluída.", "warn");
  render();
}

/* =========================================
   SETORES E CRONÔMETROS
========================================= */

function renderSector(sector) {
  const config = SECTORS[sector];
  const view = document.getElementById(config.view);
  const tasks = state.tasks
    .filter(t => t.sector === sector && t.status !== "done")
    .sort((a, b) => a.dueAt - b.dueAt);

  const messages = state.messages.filter(
    m => !m.read && (m.to === "Todos" || m.to === sector)
  );

  const limitText = sector === "Operação" ? "1 HORA (60 minutos)" : "30 minutos";

  view.innerHTML = `
    <div class="sector-hero">
      <div>
        <h2>${sector}</h2>
        <p>Central operacional do setor. Limite por tarefa: <b>${limitText}</b>.</p>
      </div>

      <span class="pill ${tasks.length ? "red" : "green"}">
        ${tasks.length ? tasks.length + " pendência(s)" : "Sem pendências"}
      </span>
    </div>

    <div class="duty">
      <b>DEVER DO SETOR:</b> ${config.duty}
    </div>

    <div class="section-title">
      <div>
        <h2>Notificações do Setor</h2>
        <p>Avisos recebidos e tarefas direcionadas.</p>
      </div>
    </div>

    <div class="notice-list">
      ${
        messages.map(m => `
          <div class="notice">
            <b>AVISO • ${esc(m.from)} (Prioridade: ${esc(m.priority || 'Normal')})</b><br>
            ${esc(m.message)}<br>
            <button class="small-btn" style="margin-top:7px" data-read-message="${m.id}">Marcar como lida</button>
          </div>
        `).join("") || `<div class="notice">Nenhum aviso novo.</div>`
      }
    </div>

    <div class="section-title">
      <div>
        <h2>Tarefas do setor</h2>
        <p>Acompanhamento dos cronômetros operacionais.</p>
      </div>

      ${
        ["Manutenção", "Estoque", "Equipe"].includes(sector)
          ? `<button class="small-btn red" data-create-task="${sector}">＋ Criar tarefa</button>`
          : ""
      }
    </div>

    <div class="task-grid">
      ${
        tasks.map(t => renderTask(t, sector)).join("") ||
        `<div class="empty">Tudo em ordem. Nenhuma tarefa pendente neste setor.</div>`
      }
    </div>
  `;

  view.querySelectorAll("[data-read-message]").forEach(button => {
    button.onclick = () => {
      const msg = state.messages.find(m => m.id === button.dataset.readMessage);
      if (msg) msg.read = true;
      save();
      render();
    };
  });

  view.querySelectorAll("[data-create-task]").forEach(button => {
    button.onclick = () => openTaskModal(sector);
  });

  view.querySelectorAll("[data-complete-task]").forEach(button => {
    button.onclick = () => completeTask(button.dataset.completeTask);
  });
}

function renderTask(task, sector) {
  const remaining = task.dueAt - Date.now();
  const overdue = remaining < 0;

  return `
    <article class="card task ${overdue ? "overdue" : ""}">
      <div class="task-head">
        <h3>${esc(task.title)}</h3>
        <span class="pill ${task.priority === "alta" ? "red" : ""}">${esc(task.priority)}</span>
      </div>

      <p>${esc(task.description)}</p>

      <div class="task-meta">
        <span class="pill">Criada ${new Date(task.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
        ${task.reservationId ? `<span class="pill">Reserva ${esc(task.reservationId.slice(-6))}</span>` : ""}
      </div>

      <div class="timer ${overdue ? "overdue-label" : "ok"}" data-timer="${task.id}" data-due="${task.dueAt}" data-sector="${sector}">
        ${formatTimer(remaining, sector)}
      </div>

      <div class="task-actions">
        <button class="small-btn red" data-complete-task="${task.id}">[ AVANÇAR PROCESSO ]</button>
      </div>
    </article>
  `;
}

function formatTimer(ms, sector = "") {
  if (ms < 0) {
    const overdueLabel = sector === "Operação" ? "OPERAÇÃO EM ATRASO" : "PEDIDO EM ATRASO";
    const absMs = Math.abs(ms);
    const total = Math.floor(absMs / 1000);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${overdueLabel} (-${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")})`;
  }

  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateTimers() {
  document.querySelectorAll("[data-timer]").forEach(element => {
    const due = Number(element.dataset.due);
    const sector = element.dataset.sector || "";
    const remaining = due - Date.now();

    element.textContent = formatTimer(remaining, sector);
    element.classList.toggle("overdue-label", remaining < 0);

    const card = element.closest(".card");
    if (card) {
      card.classList.toggle("overdue", remaining < 0);
    }
  });
}

/* =========================================
   AVANÇO DE ETAPAS
========================================= */

function completeTask(id) {
  const task = state.tasks.find(x => x.id === id);
  if (!task || task.status === "done") return;

  task.status = "done";
  task.completedAt = Date.now();

  const reservation = task.reservationId ? getReservation(task.reservationId) : null;

  if (reservation) {
    if (task.sector === "Recepção") {
      reservation.status = "Operação";
      createTask(
        "Operação",
        `Operar sessão • ${reservation.customer}`,
        `Monitorar sala ${reservation.room}. Duração limite de 1 HORA (60 min).`,
        reservation.id,
        "alta"
      );
    } else if (task.sector === "Operação") {
      reservation.status = "Reset";
      createTask(
        "Reset",
        `Resetar ${reservation.room} • ${reservation.customer}`,
        `Repor pistas, chaves, cadeados e conferir efeitos da sala para próxima sessão.`,
        reservation.id,
        "alta"
      );
    } else if (task.sector === "Reset") {
      reservation.status = "Concluída";
    }
  }

  save();
  notify("Etapa concluída. Processo avançado para o próximo setor!", "good");
  render();
}

/* =========================================
   COMUNICAÇÃO
========================================= */

function renderCommunication() {
  const view = document.getElementById("comunicacao");
  const messages = [...state.messages].sort((a, b) => b.createdAt - a.createdAt);

  view.innerHTML = `
    <div class="sector-hero">
      <div>
        <h2>Comunicação</h2>
        <p>Envie avisos diretos para um setor específico ou para toda a operação.</p>
      </div>
    </div>

    <div class="comm-layout">
      <div class="card">
        <h3 style="margin-top:0">Novo aviso</h3>
        <div class="form-stack">
          <div class="field">
            <label>SETOR DESTINATÁRIO</label>
            <select id="msgTo">
              <option>Todos</option>
              ${Object.keys(SECTORS).map(sector => `<option>${sector}</option>`).join("")}
            </select>
          </div>

          <div class="field">
            <label>PRIORIDADE</label>
            <select id="msgPriority">
              <option value="Normal">Normal</option>
              <option value="Alta">Alta</option>
              <option value="Urgente">Urgente</option>
            </select>
          </div>

          <div class="field">
            <label>REMETENTE / TÍTULO</label>
            <input id="msgFrom" value="Central Administrativa">
          </div>

          <div class="field">
            <label>MENSAGEM</label>
            <textarea id="msgText" placeholder="Ex.: Reserva das 15:00 precisa ser preparada."></textarea>
          </div>

          <button class="primary-btn" id="sendMsg">[ ENVIAR AVISO ]</button>
        </div>
      </div>

      <div class="card">
        <div class="section-title" style="margin-top:0">
          <div>
            <h2>Histórico de avisos</h2>
            <p>Registro de mensagens internas.</p>
          </div>
        </div>

        ${
          messages.map(m => `
            <div class="message ${m.read ? "" : "unread"}">
              <div class="message-top">
                <strong>${esc(m.from)} → ${esc(m.to)} (Prioridade: ${esc(m.priority || 'Normal')})</strong>
                <span>${new Date(m.createdAt).toLocaleString("pt-BR")}</span>
              </div>
              <p>${esc(m.message)}</p>
              ${!m.read ? `<button class="small-btn" data-read-message="${m.id}">Marcar como lida</button>` : ""}
            </div>
          `).join("") || `<div class="empty">Nenhuma mensagem enviada.</div>`
        }
      </div>
    </div>
  `;

  document.getElementById("sendMsg").onclick = () => {
    const text = document.getElementById("msgText").value.trim();
    if (!text) return notify("Digite uma mensagem válida.", "warn");

    const toSector = document.getElementById("msgTo").value;
    const priority = document.getElementById("msgPriority").value;
    const from = document.getElementById("msgFrom").value.trim() || "Central";

    state.messages.push({
      id: uid("msg"),
      to: toSector,
      priority: priority,
      from: from,
      message: text,
      createdAt: Date.now(),
      read: false
    });

    save();
    notify(`Aviso enviado para ${toSector}!`);
    render();
  };

  view.querySelectorAll("[data-read-message]").forEach(button => {
    button.onclick = () => {
      const msg = state.messages.find(x => x.id === button.dataset.readMessage);
      if (msg) msg.read = true;
      save();
      render();
    };
  });
}

/* =========================================
   MODAL — CRIAR RESERVA
========================================= */

function openReservationModal(date = todayISO(), time = "") {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";

  modal.innerHTML = `
    <div class="modal">
      <h2>Nova reserva</h2>
      <div class="modal-sub">Selecione data e horário disponíveis no sistema.</div>

      <div class="form-grid">
        <div class="field full">
          <label>NOME DO RESPONSÁVEL / GRUPO</label>
          <input id="rCustomer" placeholder="Ex.: Gabriel e Amigos">
        </div>

        <div class="field">
          <label>DATA</label>
          <input id="rDate" type="date" value="${date}">
        </div>

        <div class="field">
          <label>HORÁRIO DISPONÍVEL</label>
          <select id="rTime"></select>
        </div>

        <div class="field">
          <label>SALA / TEMA</label>
          <select id="rRoom">
            ${ROOMS.map(room => `<option>${room}</option>`).join("")}
          </select>
        </div>

        <div class="field">
          <label>QUANTIDADE DE PESSOAS</label>
          <input id="rPeople" type="number" min="1" max="10" value="4">
        </div>

        <div class="field full">
          <label>TELEFONE / CONTATO</label>
          <input id="rPhone" placeholder="(11) 99999-9999">
        </div>
      </div>

      <div class="modal-actions">
        <button class="small-btn" id="cancelModal">Cancelar</button>
        <button class="primary-btn" id="saveReservation">Confirmar Reserva</button>
      </div>
    </div>
  `;

  document.getElementById("modalRoot").appendChild(modal);

  const timeSelect = modal.querySelector("#rTime");

  function fillTimes() {
    const selectedDateValue = modal.querySelector("#rDate").value;
    const availableSlots = slotsFor(selectedDateValue);

    if (!isOpen(selectedDateValue) || availableSlots.length === 0) {
      timeSelect.innerHTML = "<option value=''>FECHADO NESTA DATA</option>";
      return;
    }

    timeSelect.innerHTML = availableSlots.map(slot => `
      <option ${slot === time ? "selected" : ""}>${slot}</option>
    `).join("");
  }

  fillTimes();

  modal.querySelector("#rDate").addEventListener("change", fillTimes);
  modal.querySelector("#cancelModal").onclick = () => modal.remove();
  modal.addEventListener("click", event => { if (event.target === modal) modal.remove(); });

  modal.querySelector("#saveReservation").onclick = () => {
    const customer = modal.querySelector("#rCustomer").value.trim();
    const reservationDate = modal.querySelector("#rDate").value;
    const reservationTime = modal.querySelector("#rTime").value;
    const room = modal.querySelector("#rRoom").value;
    const people = Number(modal.querySelector("#rPeople").value);
    const phone = modal.querySelector("#rPhone").value.trim();

    if (!customer) return notify("Informe o nome do responsável.", "warn");
    if (!reservationTime || !isOpen(reservationDate)) return notify("Empresa fechada nesta data ou sem horários válidos.", "warn");

    const conflict = state.reservations.some(
      r => r.date === reservationDate && r.time === reservationTime && r.room === room && r.status !== "Concluída"
    );

    if (conflict) return notify("Este horário já está ocupado para esta sala.", "warn");

    const reservation = {
      id: uid("res"),
      customer,
      date: reservationDate,
      time: reservationTime,
      room,
      people,
      phone,
      status: "Nova",
      createdAt: Date.now()
    };

    state.reservations.push(reservation);

    createTask(
      "Pedidos",
      `Nova reserva • ${customer}`,
      `Conferir ${room}, ${people} pessoa(s), ${fmtDate(reservationDate)} às ${reservationTime}.`,
      reservation.id,
      "alta"
    );

    save();
    modal.remove();
    selectedDate = reservationDate;
    notify("🔴 Reserva criada com sucesso!");
    render();
  };
}

/* =========================================
   MODAL — CRIAR TAREFA DE SETOR
========================================= */

function openTaskModal(sector) {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";

  modal.innerHTML = `
    <div class="modal">
      <h2>Nova tarefa • ${sector}</h2>
      <div class="modal-sub">
        ${sector === "Operação" ? "Limite oficial de 1 HORA (60 min)." : "Limite oficial de 30 MINUTOS."}
      </div>

      <div class="form-stack">
        <div class="field">
          <label>TÍTULO DA TAREFA</label>
          <input id="tTitle" placeholder="Ex.: Manutenção preventiva no sensor">
        </div>

        <div class="field">
          <label>DESCRIÇÃO</label>
          <textarea id="tDesc" placeholder="Detalhamento da instrução..."></textarea>
        </div>

        <div class="field">
          <label>PRIORIDADE</label>
          <select id="tPriority">
            <option value="normal">Normal</option>
            <option value="alta">Alta</option>
          </select>
        </div>
      </div>

      <div class="modal-actions">
        <button class="small-btn" id="cancelTask">Cancelar</button>
        <button class="primary-btn" id="saveTask">Criar tarefa</button>
      </div>
    </div>
  `;

  document.getElementById("modalRoot").appendChild(modal);

  modal.querySelector("#cancelTask").onclick = () => modal.remove();
  modal.querySelector("#saveTask").onclick = () => {
    const title = modal.querySelector("#tTitle").value.trim();
    const description = modal.querySelector("#tDesc").value.trim() || "Executar tarefa do setor.";
    const priority = modal.querySelector("#tPriority").value;

    if (!title) return notify("Informe um título.", "warn");

    createTask(sector, title, description, null, priority);
    save();
    modal.remove();
    notify(`Tarefa criada para ${sector}.`);
    render();
  };
}

/* =========================================
   NAVEGAÇÃO E SISTEMA DE RESET
========================================= */

function showView(name) {
  if (name === "reset") {
    confirmResetSystem();
    return;
  }

  if (name === "Pedidos") name = "pedidos";
  if (SECTORS[name]) name = SECTORS[name].view;

  currentView = name;

  document.querySelectorAll(".view").forEach(view => {
    view.classList.toggle("active", view.id === name);
  });

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.view === name);
  });

  updateHeader();
  render();
}

function confirmResetSystem() {
  if (confirm("REINICIALIZAR SISTEMA:\nDeseja apagar todas as reservas de teste, tarefas, notificações e retornar o sistema ao estado inicial?")) {
    state = { reservations: [], tasks: [], messages: [] };
    save();
    notify("Sistema resetado para o estado inicial.", "warn");
    showView("dashboard");
  }
}

/* =========================================
   EVENTOS E CICLO DE VIDA
========================================= */

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => showView(button.dataset.view));
});

document.getElementById("newReservationBtn").onclick = () => openReservationModal(selectedDate);
document.getElementById("resetDataBtn").onclick = confirmResetSystem;

document.getElementById("notificationBtn").onclick = () => {
  const pending = state.tasks.filter(t => t.status !== "done").length;
  const newR = newReservations();
  const unread = state.messages.filter(m => !m.read).length;
  notify(`Resumo: ${newR} nova(s) reserva(s), ${pending} tarefa(s) pendente(s), ${unread} aviso(s) não lido(s).`);
};

setInterval(() => {
  document.getElementById("currentTime").textContent = nowTime();
  updateTimers();
}, 1000);

document.getElementById("currentDate").textContent = new Date().toLocaleDateString("pt-BR", {
  weekday: "short",
  day: "2-digit",
  month: "short"
});

document.getElementById("currentTime").textContent = nowTime();

/* INICIALIZAR */
render();