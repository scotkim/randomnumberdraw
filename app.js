const state = {
  participants: [],
  history: [],
  lastDrawn: null,
  isRolling: false,
  lowScoreMode: false,
};

const elements = {
  participantCount: document.getElementById("participantCount"),
  generateBtn: document.getElementById("generateBtn"),
  quickNumber: document.getElementById("quickNumber"),
  quickDelta: document.getElementById("quickDelta"),
  quickApplyBtn: document.getElementById("quickApplyBtn"),
  lowScoreToggle: document.getElementById("lowScoreToggle"),
  oddDelta: document.getElementById("oddDelta"),
  evenDelta: document.getElementById("evenDelta"),
  oddApplyBtn: document.getElementById("oddApplyBtn"),
  evenApplyBtn: document.getElementById("evenApplyBtn"),
  statusMessage: document.getElementById("statusMessage"),
  remainingCount: document.getElementById("remainingCount"),
  remainingTickets: document.getElementById("remainingTickets"),
  lastDrawn: document.getElementById("lastDrawn"),
  drawResult: document.getElementById("drawResult"),
  drawDisplay: document.getElementById("drawDisplay"),
  drawBtn: document.getElementById("drawBtn"),
  undoBtn: document.getElementById("undoBtn"),
  resetBtn: document.getElementById("resetBtn"),
  oddList: document.getElementById("oddList"),
  evenList: document.getElementById("evenList"),
  oddCount: document.getElementById("oddCount"),
  evenCount: document.getElementById("evenCount"),
  historyList: document.getElementById("historyList"),
};

let statusTimer = null;
let rollIntervalId = null;
let rollTimeoutId = null;

function stopRolling() {
  if (rollIntervalId) {
    clearInterval(rollIntervalId);
    rollIntervalId = null;
  }
  if (rollTimeoutId) {
    clearTimeout(rollTimeoutId);
    rollTimeoutId = null;
  }
  state.isRolling = false;
  elements.drawDisplay.classList.remove("rolling");
}

function setStatus(message) {
  elements.statusMessage.textContent = message;
  if (statusTimer) {
    clearTimeout(statusTimer);
  }
  if (message) {
    statusTimer = setTimeout(() => {
      elements.statusMessage.textContent = "";
    }, 3500);
  }
}

function generateParticipants(count) {
  stopRolling();
  const total = Number(count);
  if (!Number.isInteger(total) || total < 2) {
    setStatus("총 인원은 2 이상이어야 합니다.");
    return;
  }

  state.participants = Array.from({ length: total }, (_, index) => ({
    number: index + 1,
    weight: 1,
    active: true,
  }));
  state.history = [];
  state.lastDrawn = null;
  elements.quickNumber.max = total;
  render();
  setStatus("번호가 생성되었습니다.");
}

function resetCurrent() {
  stopRolling();
  if (!state.participants.length) {
    setStatus("먼저 번호를 생성하세요.");
    return;
  }
  generateParticipants(state.participants.length);
}

function adjustWeight(number, delta) {
  if (state.isRolling) {
    setStatus("추첨 중에는 조정할 수 없습니다.");
    return;
  }
  const participant = state.participants.find((item) => item.number === number);
  if (!participant) {
    setStatus("존재하지 않는 번호입니다.");
    return;
  }
  if (!participant.active) {
    setStatus("이미 뽑힌 번호입니다.");
    return;
  }

  participant.weight = Math.max(0, participant.weight + delta);
  render();
  const label = delta > 0 ? `+${delta}` : `${delta}`;
  setStatus(`번호 ${number}에 ${label} 적용 완료`);
}

function adjustTeamWeights(parity, delta) {
  if (state.isRolling) {
    setStatus("추첨 중에는 조정할 수 없습니다.");
    return false;
  }
  if (!state.participants.length) {
    setStatus("먼저 번호를 생성하세요.");
    return false;
  }
  if (!Number.isInteger(delta) || delta === 0) {
    setStatus("팀 조정값을 입력하세요.");
    return false;
  }
  const teamParticipants = state.participants.filter(
    (item) => item.active && item.number % 2 === parity,
  );
  if (!teamParticipants.length) {
    setStatus("남아 있는 팀 번호가 없습니다.");
    return false;
  }
  teamParticipants.forEach((participant) => {
    participant.weight = Math.max(0, participant.weight + delta);
  });
  render();
  const label = delta > 0 ? `+${delta}` : `${delta}`;
  const teamLabel = parity === 1 ? "홀수팀" : "짝수팀";
  setStatus(`${teamLabel}에 ${label} 적용 완료`);
  return true;
}

function getAvailableParticipants() {
  return state.participants.filter((item) => item.active && item.weight > 0);
}

function getMaxScore(pool) {
  return pool.reduce((max, item) => Math.max(max, item.weight), 0);
}

function getEffectiveWeight(item, maxScore, useLowScore) {
  if (item.weight <= 0) {
    return 0;
  }
  if (!useLowScore) {
    return item.weight;
  }
  if (maxScore <= 0) {
    return 0;
  }
  return Math.max(1, maxScore + 1 - item.weight);
}

function pickWeighted(pool, maxScore, useLowScore) {
  const total = pool.reduce(
    (sum, item) => sum + getEffectiveWeight(item, maxScore, useLowScore),
    0,
  );
  let threshold = Math.random() * total;
  for (const item of pool) {
    threshold -= getEffectiveWeight(item, maxScore, useLowScore);
    if (threshold < 0) {
      return item;
    }
  }
  return pool[pool.length - 1];
}

function performDraw() {
  if (state.isRolling) {
    return;
  }
  const available = getAvailableParticipants();
  if (!available.length) {
    setStatus("남은 티켓이 없습니다.");
    return;
  }

  state.isRolling = true;
  elements.drawBtn.disabled = true;
  elements.undoBtn.disabled = true;
  elements.drawDisplay.classList.add("rolling");

  const useLowScore = state.lowScoreMode;
  const maxScore = useLowScore ? getMaxScore(available) : 0;
  const rollNumbers = available.map((item) => item.number);
  rollIntervalId = setInterval(() => {
    const randomIndex = Math.floor(Math.random() * rollNumbers.length);
    elements.drawResult.textContent = rollNumbers[randomIndex];
  }, 90);

  rollTimeoutId = setTimeout(() => {
    clearInterval(rollIntervalId);
    rollIntervalId = null;
    const selected = pickWeighted(available, maxScore, useLowScore);
    selected.active = false;
    state.lastDrawn = selected.number;
    state.history.unshift({
      number: selected.number,
      time: new Date(),
    });
    state.isRolling = false;
    elements.drawDisplay.classList.remove("rolling");
    rollTimeoutId = null;
    render();
  }, 800);
}

function undoLastDraw() {
  stopRolling();
  const last = state.history.shift();
  if (!last) {
    return;
  }
  const participant = state.participants.find((item) => item.number === last.number);
  if (participant) {
    participant.active = true;
  }
  state.lastDrawn = state.history.length ? state.history[0].number : null;
  render();
}

function renderList(container, participants, maxScore) {
  container.innerHTML = "";
  const controlsLocked = state.isRolling;
  const useLowScore = state.lowScoreMode;

  if (!participants.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "번호를 먼저 생성하세요.";
    container.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  participants.forEach((participant, index) => {
    const card = document.createElement("div");
    const minusDisabled = controlsLocked || !participant.active || participant.weight <= 0;
    const plusDisabled = controlsLocked || !participant.active;
    const showPriority = useLowScore && participant.active && participant.weight > 0;
    const effectiveWeight = getEffectiveWeight(participant, maxScore, useLowScore);
    const priorityRow = showPriority
      ? `<div class="ticket-row alt">
          <span>우대 티켓</span>
          <span class="ticket-count">${effectiveWeight}</span>
        </div>`
      : "";

    card.className = "number-card";
    card.dataset.number = participant.number;
    if (!participant.active) {
      card.classList.add("drawn");
    } else if (participant.weight === 0) {
      card.classList.add("empty");
    }
    card.style.setProperty("--delay", `${Math.min(index * 0.02, 0.3)}s`);
    card.innerHTML = `
      <div class="number">${participant.number}</div>
      <div class="ticket-row">
        <span>티켓</span>
        <span class="ticket-count">${participant.weight}</span>
      </div>
      ${priorityRow}
      <div class="adjust-controls">
        <button type="button" data-action="minus" ${minusDisabled ? "disabled" : ""}>-</button>
        <button type="button" data-action="plus" ${plusDisabled ? "disabled" : ""}>+</button>
      </div>
    `;
    fragment.appendChild(card);
  });

  container.appendChild(fragment);
}

function renderHistory() {
  elements.historyList.innerHTML = "";
  if (!state.history.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "아직 추첨 기록이 없습니다.";
    elements.historyList.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  state.history.forEach((entry) => {
    const item = document.createElement("div");
    item.className = "history-item";
    item.textContent = `${entry.number}번 · ${entry.time.toLocaleTimeString("ko-KR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })}`;
    fragment.appendChild(item);
  });
  elements.historyList.appendChild(fragment);
}

function render() {
  const activeParticipants = state.participants.filter((item) => item.active);
  const availableParticipants = getAvailableParticipants();
  const useLowScore = state.lowScoreMode;
  const maxScore = useLowScore ? getMaxScore(availableParticipants) : 0;
  const remainingTickets = availableParticipants.reduce(
    (sum, item) => sum + getEffectiveWeight(item, maxScore, useLowScore),
    0,
  );

  elements.remainingCount.textContent = activeParticipants.length;
  elements.remainingTickets.textContent = remainingTickets;
  elements.lastDrawn.textContent = state.lastDrawn ?? "-";
  if (!state.isRolling) {
    elements.drawResult.textContent = state.lastDrawn ?? "-";
  }
  elements.oddCount.textContent = `${activeParticipants.filter((item) => item.number % 2 === 1).length}명`;
  elements.evenCount.textContent = `${activeParticipants.filter((item) => item.number % 2 === 0).length}명`;

  const oddParticipants = state.participants.filter((item) => item.number % 2 === 1);
  const evenParticipants = state.participants.filter((item) => item.number % 2 === 0);
  renderList(elements.oddList, oddParticipants, maxScore);
  renderList(elements.evenList, evenParticipants, maxScore);
  renderHistory();

  elements.drawBtn.disabled = state.isRolling || availableParticipants.length === 0;
  elements.undoBtn.disabled = state.isRolling || state.history.length === 0;
  elements.quickApplyBtn.disabled = state.isRolling || state.participants.length === 0;
  elements.oddApplyBtn.disabled = state.isRolling || state.participants.length === 0;
  elements.evenApplyBtn.disabled = state.isRolling || state.participants.length === 0;
  elements.lowScoreToggle.disabled = state.isRolling;
}

function handleAdjustClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }
  const card = event.target.closest(".number-card");
  if (!card) {
    return;
  }
  const number = Number(card.dataset.number);
  if (!Number.isInteger(number)) {
    return;
  }
  const delta = button.dataset.action === "plus" ? 1 : -1;
  adjustWeight(number, delta);
}

function handleQuickApply() {
  if (state.isRolling) {
    setStatus("추첨 중에는 조정할 수 없습니다.");
    return;
  }
  const number = Number(elements.quickNumber.value);
  const delta = Number(elements.quickDelta.value);
  if (!Number.isInteger(number) || !Number.isInteger(delta) || delta === 0) {
    setStatus("번호와 +/- 값을 정확히 입력하세요.");
    return;
  }
  if (number < 1 || number > state.participants.length) {
    setStatus("참가자 번호 범위를 벗어났습니다.");
    return;
  }
  adjustWeight(number, delta);
  elements.quickDelta.value = "";
}

function handleTeamApply(parity) {
  const input = parity === 1 ? elements.oddDelta : elements.evenDelta;
  const delta = Number(input.value);
  if (adjustTeamWeights(parity, delta)) {
    input.value = "";
  }
}

elements.generateBtn.addEventListener("click", () => {
  generateParticipants(elements.participantCount.value);
});

elements.quickApplyBtn.addEventListener("click", handleQuickApply);

elements.drawBtn.addEventListener("click", performDraw);

elements.oddApplyBtn.addEventListener("click", () => handleTeamApply(1));

elements.evenApplyBtn.addEventListener("click", () => handleTeamApply(0));

elements.lowScoreToggle.addEventListener("change", () => {
  state.lowScoreMode = elements.lowScoreToggle.checked;
  render();
  setStatus(state.lowScoreMode ? "낮은 점수 우대 모드가 켜졌습니다." : "기본 모드로 전환했습니다.");
});

elements.undoBtn.addEventListener("click", () => {
  if (!state.history.length) {
    return;
  }
  const shouldUndo = window.confirm("최근 추첨을 되돌릴까요?");
  if (!shouldUndo) {
    return;
  }
  undoLastDraw();
});

elements.resetBtn.addEventListener("click", () => {
  const shouldReset = window.confirm(
    "초기화하면 모든 기록과 추첨 결과가 지워집니다. 계속할까요?",
  );
  if (!shouldReset) {
    return;
  }
  resetCurrent();
});

elements.oddList.addEventListener("click", handleAdjustClick);

elements.evenList.addEventListener("click", handleAdjustClick);

generateParticipants(elements.participantCount.value);

window.addEventListener("beforeunload", (event) => {
  event.preventDefault();
  event.returnValue = "";
});
