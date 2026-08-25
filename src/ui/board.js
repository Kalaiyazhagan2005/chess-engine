import {
    WHITE, BLACK, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, NO_PIECE,
    makeSquare, squareFile, squareRank, squareToString,
    FLAG_PROMOTION, FLAG_CASTLE, FLAG_EN_PASSANT
} from '../engine-js/types.js';

// Clean SVG piece vectors
export const PIECE_SVGS = {
    wP: `<svg viewBox="0 0 45 45" class="piece-svg"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#fcf8f0" stroke="#51442e" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    wN: `<svg viewBox="0 0 45 45" class="piece-svg"><g fill="#fcf8f0" stroke="#51442e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-4.04 3-6 2.1-2.6 4.46-4.96 5-7 1-4.2-2.17-5.5-2.17-5.5C20.5 11 22 10 22 10z"/><circle cx="16" cy="18" r="1.2" fill="#51442e"/></g></svg>`,
    wB: `<svg viewBox="0 0 45 45" class="piece-svg"><g fill="#fcf8f0" stroke="#51442e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/><path d="M17.5 26h10M22.5 21v10" stroke="#51442e" stroke-width="1.3"/></g></svg>`,
    wR: `<svg viewBox="0 0 45 45" class="piece-svg"><g fill="#fcf8f0" stroke="#51442e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/><path d="M11 14h23l-2.5 18H13.5L11 14z"/><path d="M14 29.5h17" stroke="#51442e" stroke-width="1.2"/></g></svg>`,
    wQ: `<svg viewBox="0 0 45 45" class="piece-svg"><g fill="#fcf8f0" stroke="#51442e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM24.5 7.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM33 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0z"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11-6-16-6 16-7-11-2 12zm0 0c0 3 2.5 4 4.5 4h18c2 0 4.5-1 4.5-4"/><path d="M11.5 30c3.5-1 18.5-1 22 0 1.5 2 0 6 0 6H11.5s-1.5-4 0-6z"/><path d="M9 39h27v-3H9v3z"/></g></svg>`,
    wK: `<svg viewBox="0 0 45 45" class="piece-svg"><g fill="#fcf8f0" stroke="#51442e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-1-8 2.5-8 2.5s-2.5-5.5-8-5.5-8 5.5-8 5.5-4-3.5-8-2.5c-3 6 6 10.5 6 10.5v7z"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/></g></svg>`,
    bP: `<svg viewBox="0 0 45 45" class="piece-svg"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#51442e" stroke="#382e20" stroke-width="1.5" stroke-linecap="round"/><path d="M12 36c3.5-1 17.5-1 21 0" stroke="#ba986d" stroke-width="1.2"/></svg>`,
    bN: `<svg viewBox="0 0 45 45" class="piece-svg"><g fill="#51442e" stroke="#382e20" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-4.04 3-6 2.1-2.6 4.46-4.96 5-7 1-4.2-2.17-5.5-2.17-5.5C20.5 11 22 10 22 10z"/><circle cx="16" cy="18" r="1.2" fill="#ba986d"/></g></svg>`,
    bB: `<svg viewBox="0 0 45 45" class="piece-svg"><g fill="#51442e" stroke="#382e20" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/><path d="M17.5 26h10M22.5 21v10" stroke="#ba986d" stroke-width="1.3"/></g></svg>`,
    bR: `<svg viewBox="0 0 45 45" class="piece-svg"><g fill="#51442e" stroke="#382e20" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/><path d="M11 14h23l-2.5 18H13.5L11 14z"/><path d="M14 29.5h17" stroke="#ba986d" stroke-width="1.2"/></g></svg>`,
    bQ: `<svg viewBox="0 0 45 45" class="piece-svg"><g fill="#51442e" stroke="#382e20" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM24.5 7.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM33 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0z"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11-6-16-6 16-7-11-2 12zm0 0c0 3 2.5 4 4.5 4h18c2 0 4.5-1 4.5-4"/><path d="M11.5 30c3.5-1 18.5-1 22 0 1.5 2 0 6 0 6H11.5s-1.5-4 0-6z"/><path d="M9 39h27v-3H9v3z"/></g></svg>`,
    bK: `<svg viewBox="0 0 45 45" class="piece-svg"><g fill="#51442e" stroke="#382e20" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-1-8 2.5-8 2.5s-2.5-5.5-8-5.5-8 5.5-8 5.5-4-3.5-8-2.5c-3 6 6 10.5 6 10.5v7z"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke="#ba986d"/></g></svg>`
};

const PIECE_NAMES = [
    'wP', 'wN', 'wB', 'wR', 'wQ', 'wK',
    'bP', 'bN', 'bB', 'bR', 'bQ', 'bK'
];

export class ChessBoardUI {
    constructor(containerEl, options = {}) {
        this.container = containerEl;
        this.isFlipped = options.isFlipped || false;
        this.onMoveAttempt = options.onMoveAttempt || (() => {});
        this.selectedSq = -1;
        this.legalMovesFromSelected = [];
        this.lastMove = null;
        this.inCheckSq = -1;
        this.interactive = true;
        this.pendingPromotion = null;

        this.initDOM();
        this.bindEvents();
    }

    initDOM() {
        this.container.innerHTML = `
            <div class="chessboard-container">
                <div class="chessboard-grid" id="boardGrid"></div>
                <div class="promotion-modal hidden" id="promoModal">
                    <div class="promo-dialog">
                        <div class="promo-title">Select Promotion</div>
                        <div class="promo-options" id="promoOptions"></div>
                    </div>
                </div>
            </div>
        `;
        this.gridEl = this.container.querySelector('#boardGrid');
        this.promoModalEl = this.container.querySelector('#promoModal');
        this.promoOptionsEl = this.container.querySelector('#promoOptions');

        // Generate 64 squares
        this.squares = new Array(64);
        for (let i = 0; i < 64; i++) {
            const sqEl = document.createElement('div');
            sqEl.className = 'chess-square';
            sqEl.dataset.sq = i;
            this.gridEl.appendChild(sqEl);
            this.squares[i] = sqEl;
        }
    }

    bindEvents() {
        this.gridEl.addEventListener('click', (e) => {
            if (!this.interactive || this.pendingPromotion) return;

            const sqEl = e.target.closest('.chess-square');
            if (!sqEl) return;
            const sq = parseInt(sqEl.dataset.sq, 10);
            this.handleSquareClick(sq);
        });

        // Drag and drop
        let draggedSq = -1;
        let ghostEl = null;

        this.gridEl.addEventListener('mousedown', (e) => {
            if (!this.interactive || this.pendingPromotion) return;
            const sqEl = e.target.closest('.chess-square');
            if (!sqEl) return;
            const sq = parseInt(sqEl.dataset.sq, 10);
            const pieceEl = sqEl.querySelector('.chess-piece');
            if (!pieceEl) return;

            draggedSq = sq;
            this.handleSquareClick(sq);

            ghostEl = pieceEl.cloneNode(true);
            ghostEl.classList.add('dragging-ghost');
            document.body.appendChild(ghostEl);

            const moveGhost = (ev) => {
                if (ghostEl) {
                    ghostEl.style.left = `${ev.clientX - 28}px`;
                    ghostEl.style.top = `${ev.clientY - 28}px`;
                }
            };
            moveGhost(e);

            const onMouseUp = (ev) => {
                document.removeEventListener('mousemove', moveGhost);
                document.removeEventListener('mouseup', onMouseUp);
                if (ghostEl) {
                    ghostEl.remove();
                    ghostEl = null;
                }
                const targetSqEl = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.chess-square');
                if (targetSqEl) {
                    const toSq = parseInt(targetSqEl.dataset.sq, 10);
                    if (toSq !== draggedSq) {
                        this.handleSquareClick(toSq);
                    }
                }
                draggedSq = -1;
            };

            document.addEventListener('mousemove', moveGhost);
            document.addEventListener('mouseup', onMouseUp);
        });
    }

    handleSquareClick(sq) {
        if (this.selectedSq === -1) {
            // First click
            const moves = this.onMoveAttempt({ type: 'select', from: sq });
            if (moves && moves.length > 0) {
                this.selectedSq = sq;
                this.legalMovesFromSelected = moves;
                this.updateHighlights();
            }
        } else {
            // Destination click
            const matchingMoves = this.legalMovesFromSelected.filter(m => m.to === sq);

            if (matchingMoves.length === 1 && matchingMoves[0].flag !== FLAG_PROMOTION) {
                const move = matchingMoves[0];
                this.selectedSq = -1;
                this.legalMovesFromSelected = [];
                this.updateHighlights();
                this.onMoveAttempt({ type: 'execute', move });
            } else if (matchingMoves.length > 0 && matchingMoves[0].flag === FLAG_PROMOTION) {
                // Show promotion dialog
                this.showPromotionDialog(this.selectedSq, sq, matchingMoves);
            } else {
                // Clicked another square -> reselect if own piece or deselect
                const moves = this.onMoveAttempt({ type: 'select', from: sq });
                if (moves && moves.length > 0) {
                    this.selectedSq = sq;
                    this.legalMovesFromSelected = moves;
                } else {
                    this.selectedSq = -1;
                    this.legalMovesFromSelected = [];
                }
                this.updateHighlights();
            }
        }
    }

    showPromotionDialog(fromSq, toSq, promoMoves) {
        this.pendingPromotion = { fromSq, toSq, promoMoves };
        this.promoOptionsEl.innerHTML = '';

        const isWhite = squareRank(toSq) === 7;
        const colorPrefix = isWhite ? 'w' : 'b';

        const pieces = [
            { pt: QUEEN, key: colorPrefix + 'Q', label: 'Queen' },
            { pt: KNIGHT, key: colorPrefix + 'N', label: 'Knight' },
            { pt: ROOK, key: colorPrefix + 'R', label: 'Rook' },
            { pt: BISHOP, key: colorPrefix + 'B', label: 'Bishop' }
        ];

        pieces.forEach(p => {
            const btn = document.createElement('button');
            btn.className = 'promo-btn';
            btn.innerHTML = `${PIECE_SVGS[p.key]}<span>${p.label}</span>`;
            btn.onclick = () => {
                const move = promoMoves.find(m => m.promotion === p.pt) || promoMoves[0];
                this.promoModalEl.classList.add('hidden');
                this.pendingPromotion = null;
                this.selectedSq = -1;
                this.legalMovesFromSelected = [];
                this.updateHighlights();
                this.onMoveAttempt({ type: 'execute', move });
            };
            this.promoOptionsEl.appendChild(btn);
        });

        this.promoModalEl.classList.remove('hidden');
    }

    setBoard(boardArray, options = {}) {
        const { lastMove, inCheckSq, isFlipped } = options;
        if (isFlipped !== undefined) this.isFlipped = isFlipped;
        if (lastMove !== undefined) this.lastMove = lastMove;
        if (inCheckSq !== undefined) this.inCheckSq = inCheckSq;

        for (let r = 0; r < 8; r++) {
            for (let f = 0; f < 8; f++) {
                const displayRank = this.isFlipped ? r : 7 - r;
                const displayFile = this.isFlipped ? 7 - f : f;
                const sq = makeSquare(displayFile, displayRank);

                const domIdx = (r * 8) + f;
                const sqEl = this.squares[domIdx];
                sqEl.dataset.sq = sq;

                const isLight = (displayRank + displayFile) % 2 !== 0;
                sqEl.className = `chess-square ${isLight ? 'light' : 'dark'}`;

                // Square coordinate labels
                sqEl.innerHTML = '';
                if (f === 0) {
                    const rankLabel = document.createElement('span');
                    rankLabel.className = 'coord-rank';
                    rankLabel.textContent = (displayRank + 1);
                    sqEl.appendChild(rankLabel);
                }
                if (r === 7) {
                    const fileLabel = document.createElement('span');
                    fileLabel.className = 'coord-file';
                    fileLabel.textContent = String.fromCharCode('a'.charCodeAt(0) + displayFile);
                    sqEl.appendChild(fileLabel);
                }

                // Piece
                const p = boardArray[sq];
                if (p !== NO_PIECE && PIECE_NAMES[p]) {
                    const pieceKey = PIECE_NAMES[p];
                    const pieceEl = document.createElement('div');
                    pieceEl.className = 'chess-piece';
                    pieceEl.innerHTML = PIECE_SVGS[pieceKey] || '';
                    sqEl.appendChild(pieceEl);
                }
            }
        }

        this.updateHighlights();
    }

    updateHighlights() {
        for (let i = 0; i < 64; i++) {
            const sqEl = this.squares[i];
            const sq = parseInt(sqEl.dataset.sq, 10);

            sqEl.classList.remove('selected', 'last-move', 'in-check', 'legal-dest', 'legal-capture');

            // Remove existing hint dots
            const hint = sqEl.querySelector('.move-hint');
            if (hint) hint.remove();

            if (sq === this.selectedSq) {
                sqEl.classList.add('selected');
            }

            if (this.lastMove && (sq === this.lastMove.from || sq === this.lastMove.to)) {
                sqEl.classList.add('last-move');
            }

            if (sq === this.inCheckSq) {
                sqEl.classList.add('in-check');
            }

            const isLegal = this.legalMovesFromSelected.some(m => m.to === sq);
            if (isLegal) {
                const hintEl = document.createElement('div');
                const hasPiece = sqEl.querySelector('.chess-piece');
                if (hasPiece) {
                    sqEl.classList.add('legal-capture');
                    hintEl.className = 'move-hint capture-ring';
                } else {
                    sqEl.classList.add('legal-dest');
                    hintEl.className = 'move-hint move-dot';
                }
                sqEl.appendChild(hintEl);
            }
        }
    }

    flip() {
        this.isFlipped = !this.isFlipped;
    }
}
