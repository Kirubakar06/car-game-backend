import { Chess, type Square } from "chess.js";
import "./style.css";

type GameMode = "car-racing" | "bike-racing" | "chess";
type GameCard = {
  id: GameMode;
  title: string;
  description: string;
  badge: string;
};

const appElement = document.querySelector<HTMLDivElement>("#app");
if (!appElement) throw new Error("App root element is missing");
const app: HTMLDivElement = appElement;

const games: GameCard[] = [
  { id: "car-racing", title: "Neon Circuit", description: "Dodge traffic, recover from collisions, and finish all five laps.", badge: "CAR RACING" },
  { id: "bike-racing", title: "Velocity Run", description: "Take the bike through traffic. Keep your line, accelerate, and complete the course.", badge: "BIKE RACING" },
  { id: "chess", title: "Classic Chess", description: "A local two-player chess match with legal moves, check, and checkmate.", badge: "CHESS" }
];

let disposeGame: (() => void) | undefined;

function route(): string {
  return location.hash.replace(/^#\/?/, "");
}

function openGame(id: GameMode): void {
  location.hash = `/${id}`;
}

function renderHome(): void {
  disposeGame?.();
  disposeGame = undefined;
  app.innerHTML = `
    <main class="home">
      <header class="topbar">
        <a class="brand" href="#" aria-label="Nexora home"><span class="brand-mark">N</span> NEXORA</a>
        <span class="online-pill"><i></i> ARCADE READY</span>
      </header>
      <section class="hero">
        <p class="eyebrow">YOUR NEXT ROUND STARTS HERE</p>
        <h1>Choose your <span>game.</span></h1>
        <p class="hero-copy">Jump into the Nexora arcade. Pick a game and play right away.</p>
      </section>
      <section class="game-grid" aria-label="Available games">
        ${games.map((game, index) => `
          <button class="game-card card-${game.id}" data-game="${game.id}" type="button">
            <span class="card-number">0${index + 1}</span>
            <span class="game-art art-${game.id}" aria-hidden="true">
              ${game.id === "chess"
                ? '<span class="chess-art">♞</span>'
                : `<span class="road-art"><i></i><i></i><i></i><b>${game.id === "car-racing" ? "▰" : "◆"}</b></span>`}
            </span>
            <span class="game-badge">${game.badge}</span>
            <span class="card-title">${game.title}</span>
            <span class="card-description">${game.description}</span>
            <span class="play-link">PLAY GAME <b aria-hidden="true">↗</b></span>
          </button>
        `).join("")}
      </section>
      <footer class="home-footer">
        <span>LOCAL ARCADE · MORE MODES COMING SOON</span>
        <span>© NEXORA GAMING</span>
      </footer>
    </main>
  `;

  app.querySelectorAll<HTMLButtonElement>("[data-game]").forEach((button) => {
    button.addEventListener("click", () => openGame(button.dataset.game as GameMode));
  });
}

function renderGameFrame(mode: GameMode, title: string, subtitle: string): void {
  disposeGame?.();
  disposeGame = undefined;
  app.innerHTML = `
    <main class="play-page">
      <header class="topbar play-topbar">
        <a class="brand" href="#"><span class="brand-mark">N</span> NEXORA</a>
        <a class="back-link" href="#">← ALL GAMES</a>
      </header>
      <section class="play-heading">
        <div><p class="eyebrow">${mode.replace("-", " ").toUpperCase()}</p><h1>${title}</h1></div>
        <p class="play-subtitle">${subtitle}</p>
      </section>
      <div id="game-stage" class="game-stage"></div>
      <footer class="play-footer"><span>LOCAL ARCADE MATCH</span><span>Progress is played on this device.</span></footer>
    </main>
  `;
}

type RacerKind = "car" | "bike";

function runRacingGame(kind: RacerKind): () => void {
  const mode: GameMode = kind === "car" ? "car-racing" : "bike-racing";
  renderGameFrame(
    mode,
    kind === "car" ? "Neon Circuit" : "Velocity Run",
    kind === "car" ? "Five laps. Collisions slow you down, so dodge traffic and reach the flag." : "Steer around traffic. One crash puts your bike out of the race."
  );
  const stageElement = app.querySelector<HTMLDivElement>("#game-stage");
  if (!stageElement) return () => undefined;
  const stage: HTMLDivElement = stageElement;
  stage.innerHTML = `
    <div class="race-hud">
      <div><span class="hud-label">SPEED</span><strong id="speed-value">0</strong><small>KM/H</small></div>
      <div><span class="hud-label">LAP</span><strong id="lap-value">1 / 5</strong></div>
      <div><span class="hud-label">DISTANCE</span><strong id="distance-value">0</strong><small>M</small></div>
    </div>
    <div class="race-layout">
      <div class="canvas-wrap">
        <canvas id="race-canvas" width="900" height="520" aria-label="${kind} racing game canvas"></canvas>
        <div id="race-finish" class="race-finish hidden"></div>
      </div>
      <aside class="race-side">
        <p class="eyebrow">CONTROLS</p>
        <div class="control-key"><kbd>W</kbd><kbd>↑</kbd><span>Forward / accelerate</span></div>
        <div class="control-key"><kbd>S</kbd><kbd>↓</kbd><span>Back / brake</span></div>
        <div class="control-key"><kbd>A</kbd><kbd>←</kbd><span>Steer left</span></div>
        <div class="control-key"><kbd>D</kbd><kbd>→</kbd><span>Steer right</span></div>
        <p id="race-message" class="race-message">Press accelerate to start your run.</p>
      </aside>
    </div>
    <div class="touch-controls" aria-label="Touch controls">
      <button type="button" data-control="left" aria-label="Steer left">←</button>
      <button type="button" data-control="backward" aria-label="Move backward">↓</button>
      <button type="button" data-control="forward" aria-label="Move forward">↑</button>
      <button type="button" data-control="right" aria-label="Steer right">→</button>
      <button type="button" data-control="brake">BRAKE</button>
      <button type="button" data-control="gas">GO</button>
    </div>
    <p class="local-note">Single-player arcade demo. Multiplayer races use the backend API.</p>
  `;

  const canvasElement = stage.querySelector<HTMLCanvasElement>("#race-canvas");
  const contextValue = canvasElement?.getContext("2d");
  if (!canvasElement || !contextValue) {
    stage.innerHTML = '<p class="error-card">This browser could not start the racing canvas.</p>';
    return () => undefined;
  }
  const canvas: HTMLCanvasElement = canvasElement;
  const context: CanvasRenderingContext2D = contextValue;

  const keys = new Set<string>();
  const touch = new Set<string>();
  let lane = 1;
  let speed = 0;
  let distance = 0;
  let scroll = 0;
  let lastFrame = 0;
  let lastSpawn = 0;
  let lastHud = 0;
  let animationId = 0;
  let stopped = false;
  let finished = false;
  let result: "win" | "out" | null = null;
  let message = "Press accelerate to start your run.";
  let messageUntil = 0;
  let obstacles: Array<{ lane: number; y: number; color: string }> = [];
  const totalDistance = 1200;
  const road = { left: 210, right: 690, top: 0, bottom: canvas.height };
  const playerY = 390;

  function setMessage(value: string, duration = 1600): void {
    message = value;
    messageUntil = performance.now() + duration;
  }

  function drawVehicle(x: number, y: number, color: string, isPlayer: boolean): void {
    context.save();
    context.translate(x, y);
    if (kind === "bike") {
      context.fillStyle = "#0a0c12";
      context.beginPath();
      context.ellipse(0, -16, 8, 12, 0, 0, Math.PI * 2);
      context.ellipse(0, 17, 8, 12, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(0, -25);
      context.lineTo(13, 2);
      context.lineTo(8, 20);
      context.lineTo(-8, 20);
      context.lineTo(-13, 2);
      context.closePath();
      context.fill();
      context.fillStyle = "#eaf7ff";
      context.fillRect(-3, -18, 6, 8);
    } else {
      context.fillStyle = "#090b11";
      context.fillRect(-24, -23, 8, 18);
      context.fillRect(16, -23, 8, 18);
      context.fillRect(-24, 8, 8, 18);
      context.fillRect(16, 8, 8, 18);
      context.fillStyle = color;
      context.beginPath();
      context.roundRect(-18, -30, 36, 60, 9);
      context.fill();
      context.fillStyle = "#c8edff";
      context.beginPath();
      context.roundRect(-12, -14, 24, 16, 5);
      context.fill();
      context.fillStyle = "#ff435e";
      context.fillRect(-12, 22, 7, 4);
      context.fillRect(5, 22, 7, 4);
    }
    if (isPlayer) {
      context.shadowColor = color;
      context.shadowBlur = 20;
      context.strokeStyle = "#fff";
      context.lineWidth = 2;
      context.strokeRect(-20, -32, 40, 64);
    }
    context.restore();
  }

  function draw(now: number): void {
    context.fillStyle = "#112117";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#1a2c20";
    for (let y = -40 + (scroll % 80); y < canvas.height; y += 80) {
      context.fillRect(35, y, 80, 14);
      context.fillRect(785, y + 32, 82, 12);
    }
    context.fillStyle = "#262a35";
    context.fillRect(road.left, road.top, road.right - road.left, road.bottom);
    context.fillStyle = "#474c59";
    context.fillRect(road.left, 0, 12, canvas.height);
    context.fillRect(road.right - 12, 0, 12, canvas.height);
    context.strokeStyle = "#d1d6df";
    context.lineWidth = 5;
    context.setLineDash([34, 30]);
    context.lineDashOffset = -scroll;
    for (let divider = 1; divider < 3; divider += 1) {
      const x = road.left + ((road.right - road.left) / 3) * divider;
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, canvas.height);
      context.stroke();
    }
    context.setLineDash([]);
    context.fillStyle = "#db3356";
    context.fillRect(road.left + 12, 0, 8, canvas.height);
    context.fillStyle = "#36d9a1";
    context.fillRect(road.right - 20, 0, 8, canvas.height);
    obstacles.forEach((obstacle) => {
      const x = road.left + ((road.right - road.left) / 3) * (obstacle.lane + 0.5);
      drawVehicle(x, obstacle.y, obstacle.color, false);
    });
    const playerX = road.left + ((road.right - road.left) / 3) * (lane + 0.5);
    drawVehicle(playerX, playerY, kind === "car" ? "#ffb84d" : "#32e6cf", true);
    if (finished) {
      context.fillStyle = "rgba(5, 8, 15, .78)";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.textAlign = "center";
      context.fillStyle = "#f6f7fb";
      context.font = "700 48px Inter, sans-serif";
      context.fillText(result === "out" ? "BIKE OUT" : "YOU WIN!", canvas.width / 2, canvas.height / 2 - 24);
      context.fillStyle = "#32e6cf";
      context.font = "500 18px Inter, sans-serif";
      if (result === "win") {
        const flagX = canvas.width / 2 - 28;
        const flagY = canvas.height / 2 + 4;
        context.fillStyle = "#f6f7fb";
        context.fillRect(flagX, flagY, 3, 42);
        for (let row = 0; row < 4; row += 1) {
          for (let column = 0; column < 6; column += 1) {
            context.fillStyle = (row + column) % 2 === 0 ? "#f6f7fb" : "#182131";
            context.fillRect(flagX + 3 + column * 9, flagY + row * 8, 9, 8);
          }
        }
      }
      context.fillStyle = "#32e6cf";
      context.fillText(result === "out" ? "Traffic collision ended your run" : `Your run: ${Math.round(distance)} m`, canvas.width / 2, canvas.height / 2 + 72);
    }
  }

  function updateHud(now: number): void {
    if (now - lastHud < 120) return;
    lastHud = now;
    const speedValue = stage.querySelector<HTMLElement>("#speed-value");
    const lapValue = stage.querySelector<HTMLElement>("#lap-value");
    const distanceValue = stage.querySelector<HTMLElement>("#distance-value");
    const messageElement = stage.querySelector<HTMLElement>("#race-message");
    if (speedValue) speedValue.textContent = String(Math.round(speed));
    if (lapValue) lapValue.textContent = `${Math.min(5, Math.floor(distance / 240) + 1)} / 5`;
    if (distanceValue) distanceValue.textContent = String(Math.min(totalDistance, Math.round(distance)));
    if (messageElement) messageElement.textContent = now < messageUntil ? message : "Avoid traffic and reach the finish.";
  }

  function frame(now: number): void {
    if (stopped) return;
    const delta = lastFrame === 0 ? 0 : Math.min((now - lastFrame) / 1000, 0.04);
    lastFrame = now;
    if (!finished) {
      const accelerating = keys.has("ArrowUp") || keys.has("w") || touch.has("gas") || touch.has("forward");
      const braking = keys.has("ArrowDown") || keys.has("s") || touch.has("brake") || touch.has("backward");
      const left = keys.has("ArrowLeft") || keys.has("a") || touch.has("left");
      const right = keys.has("ArrowRight") || keys.has("d") || touch.has("right");
      const maxSpeed = kind === "car" ? 260 : 235;
      speed = Math.max(0, Math.min(maxSpeed, speed + (accelerating ? 110 : -25) * delta));
      if (braking) speed = Math.max(0, speed - 175 * delta);
      if (left && !right) lane = Math.max(0, lane - 1);
      if (right && !left) lane = Math.min(2, lane + 1);
      if (left || right) {
        keys.delete("ArrowLeft"); keys.delete("ArrowRight"); keys.delete("a"); keys.delete("d");
        touch.delete("left"); touch.delete("right");
      }
      distance += (speed / 3.6) * delta;
      scroll = (scroll + speed * delta * 1.8) % 80;

      if (now - lastSpawn > Math.max(500, 1400 - speed * 3)) {
        lastSpawn = now;
        const obstacleLane = Math.floor(Math.random() * 3);
        obstacles.push({
          lane: obstacleLane,
          y: -50,
          color: ["#6e75ff", "#ff526b", "#f3f5fa"][Math.floor(Math.random() * 3)] ?? "#6e75ff"
        });
      }
      obstacles = obstacles
        .map((obstacle) => ({ ...obstacle, y: obstacle.y + (150 + speed * 0.55) * delta }))
        .filter((obstacle) => obstacle.y < canvas.height + 60);
      if (obstacles.some((obstacle) => obstacle.lane === lane && Math.abs(obstacle.y - playerY) < 38)) {
        obstacles = obstacles.filter((obstacle) => !(obstacle.lane === lane && Math.abs(obstacle.y - playerY) < 38));
        if (kind === "bike") {
          speed = 0;
          finished = true;
          result = "out";
          setMessage("Crash! Your bike is out of the race.", 5000);
        } else {
          speed = Math.max(35, speed * 0.48);
          setMessage("Traffic hit! Your car slowed down. Recover and keep racing.");
        }
      }
      if (distance >= totalDistance) {
        distance = totalDistance;
        finished = true;
        result = "win";
        setMessage("Course complete!", 5000);
      }
      updateHud(now);
    }
    draw(now);
    animationId = requestAnimationFrame(frame);
  }

  const keyDown = (event: KeyboardEvent): void => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)) event.preventDefault();
    keys.add(key);
  };
  const keyUp = (event: KeyboardEvent): void => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    keys.delete(key);
  };
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  stage.querySelectorAll<HTMLButtonElement>("[data-control]").forEach((button) => {
    const control = button.dataset.control ?? "";
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      touch.add(control);
      button.setPointerCapture(event.pointerId);
    });
    const release = (): void => { touch.delete(control); };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });
  animationId = requestAnimationFrame(frame);
  return () => {
    stopped = true;
    cancelAnimationFrame(animationId);
    window.removeEventListener("keydown", keyDown);
    window.removeEventListener("keyup", keyUp);
  };
}

const pieceGlyphs: Record<string, string> = {
  wk: "♔", wq: "♕", wr: "♖", wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟"
};

function runChessGame(): () => void {
  renderGameFrame("chess", "Classic Chess", "Two players · one board · make every move count.");
  const stageElement = app.querySelector<HTMLDivElement>("#game-stage");
  if (!stageElement) return () => undefined;
  const stage: HTMLDivElement = stageElement;
  stage.innerHTML = `
    <div class="chess-layout">
      <section class="board-panel">
        <div class="board-topline"><span>WHITE <b>♙</b></span><span id="chess-status" role="status">White to move</span><span>BLACK <b>♟</b></span></div>
        <div id="chess-board" class="chess-board" role="grid" aria-label="Chess board"></div>
        <div class="board-actions"><button id="reset-chess" class="secondary-button" type="button">NEW GAME</button><span id="move-count">0 moves</span></div>
      </section>
      <aside class="chess-side">
        <p class="eyebrow">GAME MODE</p>
        <div class="chess-mode-controls" role="group" aria-label="Choose chess game mode">
          <button id="mode-two-player" class="secondary-button active-mode" type="button" aria-pressed="true">2 PLAYERS</button>
          <button id="mode-ai" class="secondary-button" type="button" aria-pressed="false">VS NEXORA AI</button>
        </div>
        <p class="eyebrow">HOW TO PLAY</p>
        <h2>Make your move.</h2>
        <p id="chess-mode-description">White and Black take turns on this device. Choose a piece, then a highlighted legal square.</p>
        <p class="chess-rules">Standard chess rules: check and checkmate, castling, en passant, pawn promotion, stalemate, repetition, and draw conditions.</p>
        <div class="turn-indicator"><i id="turn-dot"></i><span id="turn-label">White's turn</span></div>
        <div class="move-list"><span class="hud-label">MOVE HISTORY</span><ol id="move-history"></ol></div>
        <p class="local-note">The AI plays Black. Chess rules and legal moves are enforced locally; online play is not enabled.</p>
      </aside>
    </div>
  `;

  const boardElement = stage.querySelector<HTMLDivElement>("#chess-board");
  if (!boardElement) return () => undefined;
  const chessBoard: HTMLDivElement = boardElement;
  let game = new Chess();
  let selected: Square | null = null;
  let legalTargets = new Set<Square>();
  let destroyed = false;
  let playMode: "two-player" | "ai" = "two-player";
  let aiThinking = false;
  let aiTimer = 0;

  function statusText(): string {
    if (aiThinking) return "Nexora AI is thinking…";
    if (game.isCheckmate()) return `Checkmate — ${game.turn() === "w" ? "Black" : "White"} wins`;
    if (game.isStalemate()) return "Draw — stalemate";
    if (game.isThreefoldRepetition()) return "Draw — repetition";
    if (game.isInsufficientMaterial()) return "Draw — insufficient material";
    if (game.isDraw()) return "Draw";
    const color = game.turn() === "w" ? "White" : playMode === "ai" ? "Nexora AI (Black)" : "Black";
    return game.isCheck() ? `${color} to move — check` : `${color} to move`;
  }

  function paintBoard(): void {
    if (destroyed) return;
    chessBoard.innerHTML = "";
    const rows = game.board();
    rows.forEach((row, rowIndex) => {
      row.forEach((piece, columnIndex) => {
        const square = `${"abcdefgh"[columnIndex]}${8 - rowIndex}` as Square;
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = `board-square ${(rowIndex + columnIndex) % 2 === 0 ? "light-square" : "dark-square"}`;
        if (piece) cell.classList.add(piece.color === "w" ? "white-piece" : "black-piece");
        if (selected === square) cell.classList.add("selected-square");
        if (legalTargets.has(square)) cell.classList.add(piece ? "capture-square" : "legal-square");
        cell.setAttribute("role", "gridcell");
        cell.setAttribute("aria-label", `${square}${piece ? ` ${piece.color === "w" ? "white" : "black"} ${piece.type}` : ""}`);
        cell.disabled = aiThinking || (playMode === "ai" && game.turn() === "b");
        const glyph = piece ? pieceGlyphs[`${piece.color}${piece.type}`] : "";
        cell.textContent = glyph ?? "";
        if (columnIndex === 0) {
          const rank = document.createElement("span");
          rank.className = "rank-label";
          rank.textContent = String(8 - rowIndex);
          cell.append(rank);
        }
        if (rowIndex === 7) {
          const file = document.createElement("span");
          file.className = "file-label";
          file.textContent = "abcdefgh"[columnIndex] ?? "";
          cell.append(file);
        }
        cell.addEventListener("click", () => chooseSquare(square));
        chessBoard.append(cell);
      });
    });

    const status = stage.querySelector<HTMLElement>("#chess-status");
    const turnLabel = stage.querySelector<HTMLElement>("#turn-label");
    const turnDot = stage.querySelector<HTMLElement>("#turn-dot");
    const history = stage.querySelector<HTMLOListElement>("#move-history");
    const moveCount = stage.querySelector<HTMLElement>("#move-count");
    if (status) status.textContent = statusText();
    if (turnLabel) turnLabel.textContent = aiThinking
      ? "Nexora AI is thinking…"
      : `${playMode === "ai" && game.turn() === "b" ? "Nexora AI (Black)" : game.turn() === "w" ? "White" : "Black"}'s turn`;
    if (turnDot) turnDot.className = game.turn() === "w" ? "white-turn" : "black-turn";
    if (history) history.innerHTML = game.history().map((move, index) =>
      `<li><span>${Math.floor(index / 2) + 1}${index % 2 === 0 ? "." : "..."}</span>${move}</li>`
    ).join("");
    if (moveCount) moveCount.textContent = `${game.history().length} ${game.history().length === 1 ? "move" : "moves"}`;
  }

  function chooseSquare(square: Square): void {
    if (game.isGameOver() || aiThinking || (playMode === "ai" && game.turn() === "b")) return;
    if (selected && legalTargets.has(square)) {
      const piece = game.get(selected);
      let promotion: "q" | "r" | "b" | "n" | undefined;
      if (piece?.type === "p" && (square.endsWith("8") || square.endsWith("1"))) {
        const choice = window.prompt("Promote to queen, rook, bishop, or knight? (q/r/b/n)", "q")?.toLowerCase();
        promotion = choice === "r" || choice === "b" || choice === "n" ? choice : "q";
      }
      game.move({ from: selected, to: square, ...(promotion ? { promotion } : {}) });
      selected = null;
      legalTargets.clear();
      paintBoard();
      scheduleAiMove();
      return;
    }

    const piece = game.get(square);
    if (piece && piece.color === game.turn()) {
      selected = square;
      legalTargets = new Set(game.moves({ square, verbose: true }).map((move) => move.to));
    } else {
      selected = null;
      legalTargets.clear();
    }
    paintBoard();
  }

  function evaluate(position: Chess): number {
    if (position.isCheckmate()) return position.turn() === "b" ? -10000 : 10000;
    if (position.isDraw()) return 0;
    const values: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
    let score = 0;
    position.board().forEach((row, rowIndex) => row.forEach((piece, columnIndex) => {
      if (!piece) return;
      const material = values[piece.type] ?? 0;
      const centerBonus = 3.5 - (Math.abs(3.5 - columnIndex) + Math.abs(3.5 - rowIndex)) / 2;
      score += (piece.color === "b" ? 1 : -1) * (material + centerBonus);
    }));
    return score;
  }

  function search(position: Chess, depth: number, alpha: number, beta: number): number {
    if (depth === 0 || position.isGameOver()) return evaluate(position);
    const maximizing = position.turn() === "b";
    let best = maximizing ? -Infinity : Infinity;
    for (const move of position.moves({ verbose: true })) {
      const next = new Chess(position.fen());
      next.move({ from: move.from, to: move.to, ...(move.promotion ? { promotion: move.promotion } : {}) });
      const score = search(next, depth - 1, alpha, beta);
      if (maximizing) {
        best = Math.max(best, score);
        alpha = Math.max(alpha, best);
      } else {
        best = Math.min(best, score);
        beta = Math.min(beta, best);
      }
      if (beta <= alpha) break;
    }
    return best;
  }

  function scheduleAiMove(): void {
    if (playMode !== "ai" || game.isGameOver() || game.turn() !== "b") return;
    aiThinking = true;
    paintBoard();
    window.clearTimeout(aiTimer);
    aiTimer = window.setTimeout(() => {
      if (destroyed || playMode !== "ai" || game.isGameOver()) return;
      const choices = game.moves({ verbose: true });
      let bestScore = -Infinity;
      let bestMoves: typeof choices = [];
      choices.forEach((move) => {
        const next = new Chess(game.fen());
        next.move({ from: move.from, to: move.to, ...(move.promotion ? { promotion: move.promotion } : {}) });
        const score = search(next, 1, -Infinity, Infinity);
        if (score > bestScore) {
          bestScore = score;
          bestMoves = [move];
        } else if (score === bestScore) {
          bestMoves.push(move);
        }
      });
      const move = bestMoves[Math.floor(Math.random() * bestMoves.length)];
      if (move) game.move({ from: move.from, to: move.to, ...(move.promotion ? { promotion: move.promotion } : {}) });
      aiThinking = false;
      paintBoard();
    }, 350);
  }

  const resetButton = stage.querySelector<HTMLButtonElement>("#reset-chess");
  const reset = (): void => {
    window.clearTimeout(aiTimer);
    aiThinking = false;
    game = new Chess();
    selected = null;
    legalTargets.clear();
    paintBoard();
  };
  const setMode = (mode: "two-player" | "ai"): void => {
    playMode = mode;
    const twoPlayerButton = stage.querySelector<HTMLButtonElement>("#mode-two-player");
    const aiButton = stage.querySelector<HTMLButtonElement>("#mode-ai");
    const description = stage.querySelector<HTMLElement>("#chess-mode-description");
    if (twoPlayerButton) {
      twoPlayerButton.classList.toggle("active-mode", mode === "two-player");
      twoPlayerButton.setAttribute("aria-pressed", String(mode === "two-player"));
    }
    if (aiButton) {
      aiButton.classList.toggle("active-mode", mode === "ai");
      aiButton.setAttribute("aria-pressed", String(mode === "ai"));
    }
    if (description) description.textContent = mode === "ai"
      ? "Play White against Nexora AI as Black. The AI responds automatically after your move."
      : "White and Black take turns on this device. Choose a piece, then a highlighted legal square.";
    reset();
  };
  const twoPlayerButton = stage.querySelector<HTMLButtonElement>("#mode-two-player");
  const aiButton = stage.querySelector<HTMLButtonElement>("#mode-ai");
  const onTwoPlayer = (): void => setMode("two-player");
  const onAi = (): void => setMode("ai");
  twoPlayerButton?.addEventListener("click", onTwoPlayer);
  aiButton?.addEventListener("click", onAi);
  resetButton?.addEventListener("click", reset);
  paintBoard();
  return () => {
    destroyed = true;
    window.clearTimeout(aiTimer);
    twoPlayerButton?.removeEventListener("click", onTwoPlayer);
    aiButton?.removeEventListener("click", onAi);
    resetButton?.removeEventListener("click", reset);
  };
}

function renderRoute(): void {
  const selected = route() as GameMode | "";
  if (selected === "car-racing") disposeGame = runRacingGame("car");
  else if (selected === "bike-racing") disposeGame = runRacingGame("bike");
  else if (selected === "chess") disposeGame = runChessGame();
  else renderHome();
}

window.addEventListener("hashchange", renderRoute);
renderRoute();
