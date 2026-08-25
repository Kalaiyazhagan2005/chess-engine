import {
    WHITE, BLACK, NO_COLOR, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, NO_PIECE_TYPE,
    W_PAWN, W_KNIGHT, W_BISHOP, W_ROOK, W_QUEEN, W_KING,
    B_PAWN, B_KNIGHT, B_BISHOP, B_ROOK, B_QUEEN, B_KING, NO_PIECE,
    PIECE_NB, SQUARE_NB, makePiece, pieceType, pieceColor,
    makeSquare, squareFile, squareRank, squareToString, stringToSquare,
    NO_CASTLING, WHITE_OO, WHITE_OOO, BLACK_OO, BLACK_OOO,
    WHITE_CASTLING, BLACK_CASTLING, FLAG_NORMAL, FLAG_PROMOTION, FLAG_EN_PASSANT, FLAG_CASTLE
} from './types.js';

import {
    squareBb, popcount, lsb, popLsb, PawnAttacks, KnightAttacks, KingAttacks,
    bishopAttacks, rookAttacks, queenAttacks
} from './bitboard.js';

import { PieceSquare, Side, Castling, EnPassant } from './zobrist.js';

export const STARTING_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export class Position {
    constructor() {
        this.pieceBb = new Array(PIECE_NB).fill(0n);
        this.colors = [0n, 0n];
        this.board = new Array(SQUARE_NB).fill(NO_PIECE);

        this.activeColor = WHITE;
        this.castlingRights = NO_CASTLING;
        this.epSquare = -1;
        this.halfmoveClock = 0;
        this.fullmoveNumber = 1;
        this.zobristKey = 0n;

        this.history = [];
        this.keyHistory = [];

        this.setStartingPosition();
    }

    clear() {
        for (let i = 0; i < PIECE_NB; i++) this.pieceBb[i] = 0n;
        this.colors[WHITE] = 0n;
        this.colors[BLACK] = 0n;
        for (let i = 0; i < SQUARE_NB; i++) this.board[i] = NO_PIECE;

        this.activeColor = WHITE;
        this.castlingRights = NO_CASTLING;
        this.epSquare = -1;
        this.halfmoveClock = 0;
        this.fullmoveNumber = 1;
        this.zobristKey = 0n;

        this.history = [];
        this.keyHistory = [];
    }

    putPiece(sq, p) {
        const bb = squareBb(sq);
        this.pieceBb[p] |= bb;
        this.colors[pieceColor(p)] |= bb;
        this.board[sq] = p;
        this.zobristKey ^= PieceSquare[p][sq];
    }

    removePiece(sq) {
        const p = this.board[sq];
        if (p === NO_PIECE) return;
        const bb = squareBb(sq);
        this.pieceBb[p] &= ~bb;
        this.colors[pieceColor(p)] &= ~bb;
        this.board[sq] = NO_PIECE;
        this.zobristKey ^= PieceSquare[p][sq];
    }

    movePiece(from, to) {
        const p = this.board[from];
        const fromTo = squareBb(from) | squareBb(to);
        this.pieceBb[p] ^= fromTo;
        this.colors[pieceColor(p)] ^= fromTo;
        this.board[from] = NO_PIECE;
        this.board[to] = p;
        this.zobristKey ^= PieceSquare[p][from] ^ PieceSquare[p][to];
    }

    computeZobrist() {
        let key = 0n;
        for (let sq = 0; sq < SQUARE_NB; sq++) {
            const p = this.board[sq];
            if (p !== NO_PIECE) {
                key ^= PieceSquare[p][sq];
            }
        }
        if (this.activeColor === BLACK) {
            key ^= Side;
        }
        key ^= Castling[this.castlingRights];
        if (this.epSquare !== -1) {
            key ^= EnPassant[squareFile(this.epSquare)];
        }
        return key;
    }

    setStartingPosition() {
        this.setFen(STARTING_FEN);
    }

    setFen(fen) {
        this.clear();
        const parts = fen.trim().split(/\s+/);
        if (parts.length < 4) return false;

        const piecesStr = parts[0];
        const colorStr = parts[1];
        const castlingStr = parts[2];
        const epStr = parts[3];
        const halfmove = parts[4] ? parseInt(parts[4], 10) : 0;
        const fullmove = parts[5] ? parseInt(parts[5], 10) : 1;

        let rank = 7;
        let file = 0;

        for (let i = 0; i < piecesStr.length; i++) {
            const c = piecesStr[i];
            if (c === '/') {
                rank--;
                file = 0;
            } else if (c >= '1' && c <= '8') {
                file += parseInt(c, 10);
            } else {
                let p = NO_PIECE;
                switch (c) {
                    case 'P': p = W_PAWN; break;
                    case 'N': p = W_KNIGHT; break;
                    case 'B': p = W_BISHOP; break;
                    case 'R': p = W_ROOK; break;
                    case 'Q': p = W_QUEEN; break;
                    case 'K': p = W_KING; break;
                    case 'p': p = B_PAWN; break;
                    case 'n': p = B_KNIGHT; break;
                    case 'b': p = B_BISHOP; break;
                    case 'r': p = B_ROOK; break;
                    case 'q': p = B_QUEEN; break;
                    case 'k': p = B_KING; break;
                    default: return false;
                }
                if (file >= 8 || rank < 0) return false;
                const sq = makeSquare(file, rank);
                this.putPiece(sq, p);
                file++;
            }
        }

        this.activeColor = (colorStr === 'w' || colorStr === 'W') ? WHITE : BLACK;

        this.castlingRights = NO_CASTLING;
        if (castlingStr !== '-') {
            for (let i = 0; i < castlingStr.length; i++) {
                const c = castlingStr[i];
                if (c === 'K') this.castlingRights |= WHITE_OO;
                else if (c === 'Q') this.castlingRights |= WHITE_OOO;
                else if (c === 'k') this.castlingRights |= BLACK_OO;
                else if (c === 'q') this.castlingRights |= BLACK_OOO;
            }
        }

        this.epSquare = (epStr !== '-') ? stringToSquare(epStr) : -1;
        this.halfmoveClock = halfmove;
        this.fullmoveNumber = fullmove > 0 ? fullmove : 1;
        this.zobristKey = this.computeZobrist();

        this.keyHistory.push(this.zobristKey);
        return true;
    }

    getFen() {
        let fen = "";
        for (let r = 7; r >= 0; r--) {
            let emptyCount = 0;
            for (let f = 0; f < 8; f++) {
                const sq = makeSquare(f, r);
                const p = this.board[sq];
                if (p === NO_PIECE) {
                    emptyCount++;
                } else {
                    if (emptyCount > 0) {
                        fen += emptyCount;
                        emptyCount = 0;
                    }
                    const pieceChars = "PNBRQKpnbrqk";
                    fen += pieceChars[p];
                }
            }
            if (emptyCount > 0) {
                fen += emptyCount;
            }
            if (r > 0) fen += '/';
        }

        fen += ' ' + (this.activeColor === WHITE ? 'w' : 'b');

        fen += ' ';
        if (this.castlingRights === NO_CASTLING) {
            fen += '-';
        } else {
            if (this.castlingRights & WHITE_OO) fen += 'K';
            if (this.castlingRights & WHITE_OOO) fen += 'Q';
            if (this.castlingRights & BLACK_OO) fen += 'k';
            if (this.castlingRights & BLACK_OOO) fen += 'q';
        }

        fen += ' ' + squareToString(this.epSquare);
        fen += ' ' + this.halfmoveClock;
        fen += ' ' + this.fullmoveNumber;

        return fen;
    }

    pieces(c, pt) {
        if (pt === undefined) return this.colors[c];
        return this.pieceBb[makePiece(c, pt)];
    }

    allPieces() {
        return this.colors[WHITE] | this.colors[BLACK];
    }

    kingSquare(c) {
        return lsb(this.pieceBb[makePiece(c, KING)]);
    }

    isSquareAttacked(sq, byColor) {
        const oppColor = byColor === WHITE ? BLACK : WHITE;
        // Pawn attacks
        if ((PawnAttacks[oppColor][sq] & this.pieces(byColor, PAWN)) !== 0n) return true;
        // Knight attacks
        if ((KnightAttacks[sq] & this.pieces(byColor, KNIGHT)) !== 0n) return true;
        // King attacks
        if ((KingAttacks[sq] & this.pieces(byColor, KING)) !== 0n) return true;
        // Bishop / Queen
        const occ = this.allPieces();
        const diag = bishopAttacks(sq, occ);
        if ((diag & (this.pieces(byColor, BISHOP) | this.pieces(byColor, QUEEN))) !== 0n) return true;
        // Rook / Queen
        const straight = rookAttacks(sq, occ);
        if ((straight & (this.pieces(byColor, ROOK) | this.pieces(byColor, QUEEN))) !== 0n) return true;

        return false;
    }

    inCheck(c) {
        const color = (c !== undefined) ? c : this.activeColor;
        const oppColor = color === WHITE ? BLACK : WHITE;
        return this.isSquareAttacked(this.kingSquare(color), oppColor);
    }

    makeMove(m) {
        const state = {
            castlingRights: this.castlingRights,
            epSquare: this.epSquare,
            halfmoveClock: this.halfmoveClock,
            fullmoveNumber: this.fullmoveNumber,
            capturedPiece: this.board[m.to],
            zobristKey: this.zobristKey
        };
        this.history.push(state);

        const from = m.from;
        const to = m.to;
        const pt = m.piece;
        const promo = m.promotion;
        const flag = m.flag;

        const us = this.activeColor;
        const them = us === WHITE ? BLACK : WHITE;
        const movedPiece = this.board[from];
        const captured = this.board[to];

        this.halfmoveClock++;

        if (this.epSquare !== -1) {
            this.zobristKey ^= EnPassant[squareFile(this.epSquare)];
            this.epSquare = -1;
        }

        this.zobristKey ^= Castling[this.castlingRights];

        if (captured !== NO_PIECE) {
            this.removePiece(to);
            this.halfmoveClock = 0;
        }

        if (pt === PAWN) {
            this.halfmoveClock = 0;
            if (Math.abs(to - from) === 16) {
                this.epSquare = (from + to) >> 1;
                this.zobristKey ^= EnPassant[squareFile(this.epSquare)];
            }
        }

        this.movePiece(from, to);

        if (flag === FLAG_EN_PASSANT) {
            const capSq = (us === WHITE) ? (to - 8) : (to + 8);
            state.capturedPiece = this.board[capSq];
            this.removePiece(capSq);
        } else if (flag === FLAG_PROMOTION) {
            this.removePiece(to);
            this.putPiece(to, makePiece(us, promo));
        } else if (flag === FLAG_CASTLE) {
            if (to === 6) this.movePiece(7, 5); // G1 (H1->F1)
            else if (to === 2) this.movePiece(0, 3); // C1 (A1->D1)
            else if (to === 62) this.movePiece(63, 61); // G8 (H8->F8)
            else if (to === 58) this.movePiece(56, 59); // C8 (A8->D8)
        }

        // Castling updates
        if (movedPiece === W_KING) this.castlingRights &= ~WHITE_CASTLING;
        else if (movedPiece === B_KING) this.castlingRights &= ~BLACK_CASTLING;
        else if (from === 0) this.castlingRights &= ~WHITE_OOO;
        else if (from === 7) this.castlingRights &= ~WHITE_OO;
        else if (from === 56) this.castlingRights &= ~BLACK_OOO;
        else if (from === 63) this.castlingRights &= ~BLACK_OO;

        if (to === 0) this.castlingRights &= ~WHITE_OOO;
        else if (to === 7) this.castlingRights &= ~WHITE_OO;
        else if (to === 56) this.castlingRights &= ~BLACK_OOO;
        else if (to === 63) this.castlingRights &= ~BLACK_OO;

        this.zobristKey ^= Castling[this.castlingRights];

        this.activeColor = them;
        this.zobristKey ^= Side;

        if (us === BLACK) {
            this.fullmoveNumber++;
        }

        this.keyHistory.push(this.zobristKey);

        if (this.inCheck(us)) {
            this.unmakeMove(m);
            return false;
        }

        return true;
    }

    unmakeMove(m) {
        const from = m.from;
        const to = m.to;
        const flag = m.flag;

        this.activeColor = this.activeColor === WHITE ? BLACK : WHITE;
        const us = this.activeColor;

        this.keyHistory.pop();
        const prevState = this.history.pop();

        if (flag === FLAG_PROMOTION) {
            this.removePiece(to);
            this.putPiece(from, makePiece(us, PAWN));
        } else {
            this.movePiece(to, from);
        }

        if (prevState.capturedPiece !== NO_PIECE) {
            if (flag === FLAG_EN_PASSANT) {
                const capSq = (us === WHITE) ? (to - 8) : (to + 8);
                this.putPiece(capSq, prevState.capturedPiece);
            } else {
                this.putPiece(to, prevState.capturedPiece);
            }
        }

        if (flag === FLAG_CASTLE) {
            if (to === 6) this.movePiece(5, 7);
            else if (to === 2) this.movePiece(3, 0);
            else if (to === 62) this.movePiece(61, 63);
            else if (to === 58) this.movePiece(59, 56);
        }

        this.castlingRights = prevState.castlingRights;
        this.epSquare = prevState.epSquare;
        this.halfmoveClock = prevState.halfmoveClock;
        this.fullmoveNumber = prevState.fullmoveNumber;
        this.zobristKey = prevState.zobristKey;
    }

    makeNullMove() {
        const state = {
            castlingRights: this.castlingRights,
            epSquare: this.epSquare,
            halfmoveClock: this.halfmoveClock,
            fullmoveNumber: this.fullmoveNumber,
            capturedPiece: NO_PIECE,
            zobristKey: this.zobristKey
        };
        this.history.push(state);

        if (this.epSquare !== -1) {
            this.zobristKey ^= EnPassant[squareFile(this.epSquare)];
            this.epSquare = -1;
        }

        this.activeColor = this.activeColor === WHITE ? BLACK : WHITE;
        this.zobristKey ^= Side;
        this.halfmoveClock++;

        this.keyHistory.push(this.zobristKey);
    }

    unmakeNullMove() {
        this.keyHistory.pop();
        this.activeColor = this.activeColor === WHITE ? BLACK : WHITE;
        const prevState = this.history.pop();
        this.castlingRights = prevState.castlingRights;
        this.epSquare = prevState.epSquare;
        this.halfmoveClock = prevState.halfmoveClock;
        this.fullmoveNumber = prevState.fullmoveNumber;
        this.zobristKey = prevState.zobristKey;
    }

    isThreefoldRepetition() {
        let count = 0;
        const currentKey = this.zobristKey;
        for (let i = this.keyHistory.length - 1; i >= 0; i -= 2) {
            if (this.keyHistory[i] === currentKey) {
                count++;
                if (count >= 3) return true;
            }
        }
        return false;
    }

    isInsufficientMaterial() {
        if (this.pieceBb[W_PAWN] || this.pieceBb[B_PAWN] ||
            this.pieceBb[W_ROOK] || this.pieceBb[B_ROOK] ||
            this.pieceBb[W_QUEEN] || this.pieceBb[B_QUEEN]) {
            return false;
        }

        const wKnights = popcount(this.pieceBb[W_KNIGHT]);
        const bKnights = popcount(this.pieceBb[B_KNIGHT]);
        const wBishops = popcount(this.pieceBb[W_BISHOP]);
        const bBishops = popcount(this.pieceBb[B_BISHOP]);

        if (!wKnights && !bKnights && !wBishops && !bBishops) return true;

        const wMinors = wKnights + wBishops;
        const bMinors = bKnights + bBishops;
        if (wMinors === 1 && bMinors === 0) return true;
        if (wMinors === 0 && bMinors === 1) return true;

        if (wKnights === 0 && bKnights === 0 && wBishops === 1 && bBishops === 1) {
            const wBSq = lsb(this.pieceBb[W_BISHOP]);
            const bBSq = lsb(this.pieceBb[B_BISHOP]);
            const wLight = (squareFile(wBSq) + squareRank(wBSq)) % 2 !== 0;
            const bLight = (squareFile(bBSq) + squareRank(bBSq)) % 2 !== 0;
            if (wLight === bLight) return true;
        }

        return false;
    }

    getGamePhase() {
        let phase = 0;
        phase += popcount(this.pieceBb[1] | this.pieceBb[7]) * 1; // Knights
        phase += popcount(this.pieceBb[2] | this.pieceBb[8]) * 1; // Bishops
        phase += popcount(this.pieceBb[3] | this.pieceBb[9]) * 2; // Rooks
        phase += popcount(this.pieceBb[4] | this.pieceBb[10]) * 4; // Queens
        return phase;
    }

    isFiftyMoveDraw() {
        return this.halfmoveClock >= 100;
    }

    isDraw() {
        return this.isFiftyMoveDraw() || this.isThreefoldRepetition() || this.isInsufficientMaterial();
    }
}
