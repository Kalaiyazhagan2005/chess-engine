import { Position } from '../engine-js/position.js';
import { MoveGen } from '../engine-js/movegen.js';
import { Evaluator } from '../engine-js/evaluate.js';
import {
    WHITE, BLACK, NO_PIECE, moveToUci, squareToString
} from '../engine-js/types.js';
import { ChessBoardUI } from './board.js';
import { EvalBar } from './evalbar.js';
import { moveToSan, exportPgn } from './pgn.js';
import { soundFx } from './audio.js';

class ChessApp {
    constructor() {
        this.position = new Position();
        this.gameHistory = []; // { move, san, fenBefore, fenAfter, score }
        this.historyIndex = -1;
        this.isAiThinking = false;
        this.engineWorker = null;
        this.nativeEngineAvailable = false;
        this.activeSearchStream = null;

        // Settings
        this.gameMode = 'pvai'; // 'pvai', 'pvp', 'aivai'
        this.playerColor = WHITE;
        this.aiDepth = 6;
        this.aiMoveTime = 0; // ms (0 = depth based)

        this.initDOM();
        this.initEngine();
        this.initBoard();
        this.bindControls();
        this.updateUI();
    }

    initDOM() {
        this.boardContainer = document.getElementById('boardContainer');
        this.evalBarContainer = document.getElementById('evalBarContainer');
        this.statusTextEl = document.getElementById('statusText');
        this.statusDotEl = document.getElementById('statusDot');
        this.evalScoreEl = document.getElementById('evalScore');
        this.searchDepthEl = document.getElementById('searchDepth');
        this.searchNodesEl = document.getElementById('searchNodes');
        this.searchNpsEl = document.getElementById('searchNps');
        this.searchPvEl = document.getElementById('searchPv');
        this.historyTableBody = document.getElementById('historyTableBody');
        this.gameResultBanner = document.getElementById('gameResultBanner');

        // Modals
        this.fenModal = document.getElementById('fenModal');
        this.pgnModal = document.getElementById('pgnModal');
        this.fenInput = document.getElementById('fenInput');
        this.pgnText = document.getElementById('pgnText');
    }

    async initEngine() {
        // Check if server with C++ native engine is running
        try {
            const res = await fetch('/api/status');
            if (res.ok) {
                const data = await res.json();
                if (data.hasNativeEngine) {
                    this.nativeEngineAvailable = true;
                    console.log('[App] Native C++ Sovereign Engine is connected.');
                    const badge = document.getElementById('engineTypeBadge');
                    if (badge) badge.textContent = 'C++ Native';
                }
            }
        } catch (e) {
            console.log('[App] Running standalone in browser (Web Worker Bitboard engine).');
        }

        // Initialize Web Worker engine (works both standalone & client-side fallback)
        try {
            this.engineWorker = new Worker(new URL('../engine-js/worker.js', import.meta.url), { type: 'module' });
            this.engineWorker.onmessage = (e) => {
                const { type, payload } = e.data;
                if (type === 'info') {
                    this.onEngineInfo(payload);
                } else if (type === 'bestmove') {
                    this.onEngineBestMove(payload.move);
                }
            };
        } catch (e) {
            console.warn('[App] Web Worker initialization fallback:', e);
        }
    }

    initBoard() {
        this.evalBar = new EvalBar(this.evalBarContainer);
        this.board = new ChessBoardUI(this.boardContainer, {
            isFlipped: this.playerColor === BLACK,
            onMoveAttempt: (action) => this.handleBoardAction(action)
        });
        this.syncBoardDisplay();
    }

    bindControls() {
        // New Game
        document.getElementById('btnNewGame')?.addEventListener('click', () => this.startNewGame());

        // Flip Board
        document.getElementById('btnFlip')?.addEventListener('click', () => {
            this.board.flip();
            this.syncBoardDisplay();
        });

        // Undo Move
        document.getElementById('btnUndo')?.addEventListener('click', () => this.undoMove());

        // Resign
        document.getElementById('btnResign')?.addEventListener('click', () => this.handlePlayerResign());

        // Sound Toggle
        const btnSound = document.getElementById('btnSound');
        btnSound?.addEventListener('click', () => {
            const enabled = soundFx.toggle();
            btnSound.textContent = enabled ? 'Sound: On' : 'Sound: Muted';
        });

        // Fullscreen Toggle
        const btnFullscreen = document.getElementById('btnFullscreen');
        btnFullscreen?.addEventListener('click', () => this.toggleFullscreen());
        document.addEventListener('fullscreenchange', () => {
            if (btnFullscreen) {
                btnFullscreen.textContent = document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen';
            }
        });

        // Navigation Controls
        document.getElementById('btnNavStart')?.addEventListener('click', () => this.navigateToMove(-1));
        document.getElementById('btnNavPrev')?.addEventListener('click', () => this.navigateToMove(this.historyIndex - 1));
        document.getElementById('btnNavNext')?.addEventListener('click', () => this.navigateToMove(this.historyIndex + 1));
        document.getElementById('btnNavEnd')?.addEventListener('click', () => this.navigateToMove(this.gameHistory.length - 1));

        // Game Mode Change
        const modeSelect = document.getElementById('modeSelect');
        modeSelect?.addEventListener('change', (e) => {
            this.gameMode = e.target.value;
            this.checkAiTurn();
        });

        // Play As Change
        const playAsSelect = document.getElementById('playAsSelect');
        playAsSelect?.addEventListener('change', (e) => {
            this.playerColor = e.target.value === 'black' ? BLACK : WHITE;
            this.board.isFlipped = this.playerColor === BLACK;
            this.syncBoardDisplay();
            this.checkAiTurn();
        });

        // Difficulty Level
        const difficultySelect = document.getElementById('difficultySelect');
        difficultySelect?.addEventListener('change', (e) => {
            const val = e.target.value;
            if (val === 'casual') this.aiDepth = 4;
            else if (val === 'club') this.aiDepth = 6;
            else if (val === 'expert') this.aiDepth = 8;
            else if (val === 'master') this.aiDepth = 10;
            else if (val === 'grandmaster') this.aiDepth = 12;
            else if (val === 'supergm') this.aiDepth = 14;
            else if (val === 'deep') this.aiDepth = 16;
        });

        // FEN Modal
        document.getElementById('btnFen')?.addEventListener('click', () => {
            this.fenInput.value = this.position.getFen();
            this.fenModal.classList.remove('hidden');
        });
        document.getElementById('btnFenApply')?.addEventListener('click', () => {
            const fen = this.fenInput.value.trim();
            if (this.position.setFen(fen)) {
                this.gameHistory = [];
                this.historyIndex = -1;
                this.fenModal.classList.add('hidden');
                this.syncBoardDisplay();
                this.updateUI();
                this.checkAiTurn();
            } else {
                alert('Invalid FEN string.');
            }
        });
        document.getElementById('btnFenClose')?.addEventListener('click', () => this.fenModal.classList.add('hidden'));

        // PGN Modal
        document.getElementById('btnPgn')?.addEventListener('click', () => {
            this.pgnText.value = exportPgn(this.gameHistory);
            this.pgnModal.classList.remove('hidden');
        });
        document.getElementById('btnPgnCopy')?.addEventListener('click', () => {
            navigator.clipboard.writeText(this.pgnText.value);
            const btn = document.getElementById('btnPgnCopy');
            btn.textContent = 'Copied!';
            setTimeout(() => btn.textContent = 'Copy to Clipboard', 1500);
        });
        document.getElementById('btnPgnDownload')?.addEventListener('click', () => {
            const blob = new Blob([this.pgnText.value], { type: 'text/plain' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `sovereign-game-${Date.now()}.pgn`;
            a.click();
        });
        document.getElementById('btnPgnClose')?.addEventListener('click', () => this.pgnModal.classList.add('hidden'));
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        }
    }

    startNewGame() {
        if (this.isAiThinking) {
            this.stopAi();
        }
        this.position.setStartingPosition();
        this.gameHistory = [];
        this.historyIndex = -1;
        this.gameResultBanner.classList.add('hidden');
        this.syncBoardDisplay();
        this.updateUI();
        this.checkAiTurn();
    }

    handleBoardAction(action) {
        if (this.isAiThinking) return [];

        // Cannot move if not current move in history (viewing past move)
        if (this.historyIndex !== this.gameHistory.length - 1) {
            this.navigateToMove(this.gameHistory.length - 1);
        }

        // Mode validation: in PvAI, only allow human turn
        if (this.gameMode === 'pvai') {
            if (this.position.activeColor !== this.playerColor) {
                return [];
            }
        } else if (this.gameMode === 'aivai') {
            return []; // AI vs AI is automated
        }

        if (action.type === 'select') {
            const fromSq = action.from;
            const piece = this.position.board[fromSq];
            if (piece === NO_PIECE) return [];

            const legals = [];
            MoveGen.generateLegalMoves(this.position, legals);
            return legals.filter(m => m.from === fromSq);
        } else if (action.type === 'execute') {
            this.executeMove(action.move);
        }
    }

    executeMove(move) {
        const fenBefore = this.position.getFen();
        const posCopy = new Position();
        posCopy.setFen(fenBefore);

        const ok = this.position.makeMove(move);
        if (!ok) return;

        const san = moveToSan(posCopy, move, this.position);
        const fenAfter = this.position.getFen();

        // Audio feedback
        if (this.position.inCheck()) {
            soundFx.playCheck();
        } else if (move.captured !== 7 || move.flag === 2) {
            soundFx.playCapture();
        } else if (move.flag === 3) {
            soundFx.playCastle();
        } else {
            soundFx.playMove();
        }

        this.gameHistory.push({
            move,
            san,
            fenBefore,
            fenAfter,
            score: 0
        });
        this.historyIndex = this.gameHistory.length - 1;

        this.syncBoardDisplay();
        this.updateUI();
        this.checkGameOver();

        // Trigger AI turn if applicable
        this.checkAiTurn();
    }

    undoMove() {
        if (this.isAiThinking) this.stopAi();
        if (this.gameHistory.length === 0) return;

        if (this.gameMode === 'pvai') {
            // Undo 2 halfmoves (AI + Player) if player turn, or 1 if AI turn
            const count = this.position.activeColor === this.playerColor ? 2 : 1;
            for (let i = 0; i < count && this.gameHistory.length > 0; i++) {
                const last = this.gameHistory.pop();
                this.position.unmakeMove(last.move);
            }
        } else {
            const last = this.gameHistory.pop();
            this.position.unmakeMove(last.move);
        }

        this.historyIndex = this.gameHistory.length - 1;
        this.syncBoardDisplay();
        this.updateUI();
    }

    navigateToMove(index) {
        if (this.isAiThinking) return;
        if (index < -1 || index >= this.gameHistory.length) return;

        this.historyIndex = index;
        if (index === -1) {
            this.position.setStartingPosition();
        } else {
            this.position.setFen(this.gameHistory[index].fenAfter);
        }

        this.syncBoardDisplay();
        this.updateHistoryTable();
    }

    checkAiTurn() {
        if (this.isGameOver()) return;

        const isWhiteTurn = this.position.activeColor === WHITE;
        const shouldAiMove = (this.gameMode === 'aivai') ||
            (this.gameMode === 'pvai' && this.position.activeColor !== this.playerColor);

        if (shouldAiMove && !this.isAiThinking) {
            setTimeout(() => this.startAiSearch(), 120);
        }
    }

    startAiSearch() {
        this.isAiThinking = true;
        this.statusDotEl.classList.add('thinking');
        this.statusTextEl.textContent = 'Engine searching...';

        const currentFen = this.position.getFen();

        if (this.nativeEngineAvailable) {
            // Stream search from C++ server
            const url = `/api/search-stream?fen=${encodeURIComponent(currentFen)}&depth=${this.aiDepth}`;
            const eventSource = new EventSource(url);
            this.activeSearchStream = eventSource;

            eventSource.onmessage = (e) => {
                try {
                    const data = JSON.parse(e.data);
                    const line = data.line;
                    if (line.startsWith('info')) {
                        this.parseUciInfoLine(line);
                    } else if (line.startsWith('bestmove')) {
                        const parts = line.split(' ');
                        const bestMoveStr = parts[1];
                        eventSource.close();
                        this.activeSearchStream = null;
                        this.onEngineBestMove(bestMoveStr);
                    }
                } catch (err) {}
            };

            eventSource.onerror = () => {
                eventSource.close();
                this.activeSearchStream = null;
                // Fallback to Worker engine
                this.engineWorker.postMessage({
                    type: 'setPosition',
                    payload: { fen: currentFen }
                });
                this.engineWorker.postMessage({
                    type: 'go',
                    payload: { depth: this.aiDepth }
                });
            };
        } else if (this.engineWorker) {
            // Browser Web Worker engine
            this.engineWorker.postMessage({
                type: 'setPosition',
                payload: { fen: currentFen }
            });
            this.engineWorker.postMessage({
                type: 'go',
                payload: { depth: this.aiDepth }
            });
        }
    }

    parseUciInfoLine(line) {
        const tokens = line.split(' ');
        const info = {};
        for (let i = 0; i < tokens.length; i++) {
            if (tokens[i] === 'depth') info.depth = parseInt(tokens[i+1], 10);
            if (tokens[i] === 'score' && tokens[i+1] === 'cp') info.score = parseInt(tokens[i+2], 10);
            if (tokens[i] === 'nodes') info.nodes = parseInt(tokens[i+1], 10);
            if (tokens[i] === 'nps') info.nps = parseInt(tokens[i+1], 10);
            if (tokens[i] === 'time') info.timeMs = parseInt(tokens[i+1], 10);
            if (tokens[i] === 'pv') {
                info.pv = tokens.slice(i + 1).join(' ');
                break;
            }
        }
        this.onEngineInfo(info);
    }

    onEngineInfo(info) {
        if (info.depth !== undefined) this.searchDepthEl.textContent = info.depth;
        if (info.nodes !== undefined) this.searchNodesEl.textContent = info.nodes.toLocaleString();
        if (info.nps !== undefined) this.searchNpsEl.textContent = (info.nps / 1000).toFixed(0) + 'k';
        if (info.score !== undefined) {
            this.lastEngineScore = info.score;
            const sideAdjusted = this.position.activeColor === WHITE ? info.score : -info.score;
            this.evalBar.update(sideAdjusted, this.board.isFlipped);
            this.evalScoreEl.textContent = (sideAdjusted / 100).toFixed(2);
        }
        if (info.pv) this.searchPvEl.textContent = info.pv;
    }

    onEngineBestMove(moveStr) {
        this.isAiThinking = false;
        this.statusDotEl.classList.remove('thinking');
        this.statusTextEl.textContent = this.position.activeColor === WHITE ? 'White to move' : 'Black to move';

        // Check if AI resigns in an overwhelmingly lost position (<= -850 cp or forced mate against AI)
        if (this.gameMode === 'pvai' && this.lastEngineScore !== undefined && this.lastEngineScore <= -850 && this.gameHistory.length >= 10) {
            const aiSide = this.position.activeColor === WHITE ? 'White' : 'Black';
            const winner = this.position.activeColor === WHITE ? 'Black' : 'White';
            soundFx.playEnd();
            this.gameResultBanner.textContent = `${aiSide} resigns (AI). ${winner} wins!`;
            this.gameResultBanner.classList.remove('hidden');
            this.statusTextEl.textContent = `Game Over — ${aiSide} resigns`;
            return;
        }

        if (!moveStr || moveStr === '0000') return;

        const legals = [];
        MoveGen.generateLegalMoves(this.position, legals);
        const match = legals.find(m => moveToUci(m) === moveStr);

        if (match) {
            this.executeMove(match);
        } else if (legals.length > 0) {
            this.executeMove(legals[0]);
        }
    }

    handlePlayerResign() {
        if (!this.gameResultBanner.classList.contains('hidden')) return;
        const currentSide = this.position.activeColor === WHITE ? 'White' : 'Black';
        const winner = this.position.activeColor === WHITE ? 'Black' : 'White';
        soundFx.playEnd();
        this.gameResultBanner.textContent = `${currentSide} resigns. ${winner} wins!`;
        this.gameResultBanner.classList.remove('hidden');
        this.statusTextEl.textContent = `Game Over — ${currentSide} resigns`;
        this.statusDotEl.classList.remove('thinking');
        if (this.isAiThinking) this.stopAi();
    }

    stopAi() {
        if (this.activeSearchStream) {
            this.activeSearchStream.close();
            this.activeSearchStream = null;
        }
        if (this.engineWorker) {
            this.engineWorker.postMessage({ type: 'stop' });
        }
        this.isAiThinking = false;
        this.statusDotEl.classList.remove('thinking');
    }

    syncBoardDisplay() {
        const lastMoveItem = this.gameHistory[this.historyIndex];
        const lastMove = lastMoveItem ? lastMoveItem.move : null;
        const inCheckSq = this.position.inCheck() ? this.position.kingSquare(this.position.activeColor) : -1;

        this.board.setBoard(this.position.board, {
            lastMove,
            inCheckSq,
            isFlipped: this.board.isFlipped
        });
    }

    updateUI() {
        // Turn Status
        if (!this.isAiThinking) {
            const side = this.position.activeColor === WHITE ? 'White' : 'Black';
            this.statusTextEl.textContent = `${side} to move`;
        }

        // Static evaluation if not searching
        if (!this.isAiThinking) {
            const score = Evaluator.evaluate(this.position);
            const sideAdjusted = this.position.activeColor === WHITE ? score : -score;
            this.evalBar.update(sideAdjusted, this.board.isFlipped);
            this.evalScoreEl.textContent = (sideAdjusted / 100).toFixed(2);
        }

        this.updateHistoryTable();
    }

    updateHistoryTable() {
        this.historyTableBody.innerHTML = '';
        const rows = Math.ceil(this.gameHistory.length / 2);

        for (let r = 0; r < rows; r++) {
            const tr = document.createElement('tr');
            const numTd = document.createElement('td');
            numTd.className = 'move-num';
            numTd.textContent = `${r + 1}.`;
            tr.appendChild(numTd);

            // White Move
            const wIdx = r * 2;
            const wItem = this.gameHistory[wIdx];
            const wTd = document.createElement('td');
            wTd.className = 'move-san';
            if (wIdx === this.historyIndex) wTd.classList.add('active');
            wTd.textContent = wItem ? wItem.san : '';
            wTd.onclick = () => this.navigateToMove(wIdx);
            tr.appendChild(wTd);

            // Black Move
            const bIdx = r * 2 + 1;
            const bItem = this.gameHistory[bIdx];
            const bTd = document.createElement('td');
            bTd.className = 'move-san';
            if (bIdx === this.historyIndex) bTd.classList.add('active');
            bTd.textContent = bItem ? bItem.san : '';
            bTd.onclick = () => this.navigateToMove(bIdx);
            tr.appendChild(bTd);

            this.historyTableBody.appendChild(tr);
        }

        // Scroll to active
        const activeCell = this.historyTableBody.querySelector('.move-san.active');
        if (activeCell) {
            activeCell.scrollIntoView({ block: 'nearest' });
        }
    }

    isGameOver() {
        const legals = [];
        MoveGen.generateLegalMoves(this.position, legals);
        if (legals.length === 0) return true;
        if (this.position.isDraw()) return true;
        return false;
    }

    checkGameOver() {
        const legals = [];
        MoveGen.generateLegalMoves(this.position, legals);

        if (legals.length === 0) {
            soundFx.playGameEnd();
            if (this.position.inCheck()) {
                const winner = this.position.activeColor === WHITE ? 'Black' : 'White';
                this.gameResultBanner.className = 'game-result-banner checkmate';
                this.gameResultBanner.textContent = `Checkmate! ${winner} wins.`;
                this.gameResultBanner.classList.remove('hidden');
            } else {
                this.gameResultBanner.className = 'game-result-banner draw';
                this.gameResultBanner.textContent = 'Draw by Stalemate.';
                this.gameResultBanner.classList.remove('hidden');
            }
        } else if (this.position.isFiftyMoveDraw()) {
            soundFx.playGameEnd();
            this.gameResultBanner.className = 'game-result-banner draw';
            this.gameResultBanner.textContent = 'Draw by 50-move rule.';
            this.gameResultBanner.classList.remove('hidden');
        } else if (this.position.isThreefoldRepetition()) {
            soundFx.playGameEnd();
            this.gameResultBanner.className = 'game-result-banner draw';
            this.gameResultBanner.textContent = 'Draw by Threefold Repetition.';
            this.gameResultBanner.classList.remove('hidden');
        } else if (this.position.isInsufficientMaterial()) {
            soundFx.playGameEnd();
            this.gameResultBanner.className = 'game-result-banner draw';
            this.gameResultBanner.textContent = 'Draw by Insufficient Material.';
            this.gameResultBanner.classList.remove('hidden');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new ChessApp();
});
