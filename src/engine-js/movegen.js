import {
    WHITE, BLACK, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, NO_PIECE_TYPE, NO_PIECE,
    makeSquare, squareFile, squareRank, pieceType, createMove,
    FLAG_NORMAL, FLAG_PROMOTION, FLAG_EN_PASSANT, FLAG_CASTLE,
    WHITE_OO, WHITE_OOO, BLACK_OO, BLACK_OOO
} from './types.js';

import {
    squareBb, popLsb, PawnAttacks, KnightAttacks, KingAttacks,
    bishopAttacks, rookAttacks, queenAttacks
} from './bitboard.js';

export class MoveGen {
    static generatePseudoLegalMoves(pos, moves, capturesOnly = false) {
        const us = pos.activeColor;
        const them = us === WHITE ? BLACK : WHITE;

        const usPieces = pos.colors[us];
        const themPieces = pos.colors[them];
        const occupied = usPieces | themPieces;
        const empty = ~occupied;

        // Pawns
        let pawns = pos.pieces(us, PAWN);
        const pObj = { b: pawns };

        while (pObj.b > 0n) {
            const from = popLsb(pObj);
            const r = squareRank(from);

            if (us === WHITE) {
                // Push
                const to = from + 8;
                if ((squareBb(to) & occupied) === 0n) {
                    if (r === 6) {
                        moves.push(createMove(from, to, PAWN, NO_PIECE_TYPE, QUEEN, FLAG_PROMOTION));
                        moves.push(createMove(from, to, PAWN, NO_PIECE_TYPE, KNIGHT, FLAG_PROMOTION));
                        moves.push(createMove(from, to, PAWN, NO_PIECE_TYPE, ROOK, FLAG_PROMOTION));
                        moves.push(createMove(from, to, PAWN, NO_PIECE_TYPE, BISHOP, FLAG_PROMOTION));
                    } else if (!capturesOnly) {
                        moves.push(createMove(from, to, PAWN));
                        if (r === 1) {
                            const doubleTo = from + 16;
                            if ((squareBb(doubleTo) & occupied) === 0n) {
                                moves.push(createMove(from, doubleTo, PAWN));
                            }
                        }
                    }
                }

                // Captures
                let attacks = PawnAttacks[WHITE][from] & themPieces;
                const aObj = { b: attacks };
                while (aObj.b > 0n) {
                    const capTo = popLsb(aObj);
                    const capPt = pieceType(pos.board[capTo]);
                    if (r === 6) {
                        moves.push(createMove(from, capTo, PAWN, capPt, QUEEN, FLAG_PROMOTION));
                        moves.push(createMove(from, capTo, PAWN, capPt, KNIGHT, FLAG_PROMOTION));
                        moves.push(createMove(from, capTo, PAWN, capPt, ROOK, FLAG_PROMOTION));
                        moves.push(createMove(from, capTo, PAWN, capPt, BISHOP, FLAG_PROMOTION));
                    } else {
                        moves.push(createMove(from, capTo, PAWN, capPt));
                    }
                }

                // En Passant
                const ep = pos.epSquare;
                if (ep !== -1 && (PawnAttacks[WHITE][from] & squareBb(ep)) !== 0n) {
                    moves.push(createMove(from, ep, PAWN, PAWN, NO_PIECE_TYPE, FLAG_EN_PASSANT));
                }
            } else { // BLACK
                // Push
                const to = from - 8;
                if ((squareBb(to) & occupied) === 0n) {
                    if (r === 1) {
                        moves.push(createMove(from, to, PAWN, NO_PIECE_TYPE, QUEEN, FLAG_PROMOTION));
                        moves.push(createMove(from, to, PAWN, NO_PIECE_TYPE, KNIGHT, FLAG_PROMOTION));
                        moves.push(createMove(from, to, PAWN, NO_PIECE_TYPE, ROOK, FLAG_PROMOTION));
                        moves.push(createMove(from, to, PAWN, NO_PIECE_TYPE, BISHOP, FLAG_PROMOTION));
                    } else if (!capturesOnly) {
                        moves.push(createMove(from, to, PAWN));
                        if (r === 6) {
                            const doubleTo = from - 16;
                            if ((squareBb(doubleTo) & occupied) === 0n) {
                                moves.push(createMove(from, doubleTo, PAWN));
                            }
                        }
                    }
                }

                // Captures
                let attacks = PawnAttacks[BLACK][from] & themPieces;
                const aObj = { b: attacks };
                while (aObj.b > 0n) {
                    const capTo = popLsb(aObj);
                    const capPt = pieceType(pos.board[capTo]);
                    if (r === 1) {
                        moves.push(createMove(from, capTo, PAWN, capPt, QUEEN, FLAG_PROMOTION));
                        moves.push(createMove(from, capTo, PAWN, capPt, KNIGHT, FLAG_PROMOTION));
                        moves.push(createMove(from, capTo, PAWN, capPt, ROOK, FLAG_PROMOTION));
                        moves.push(createMove(from, capTo, PAWN, capPt, BISHOP, FLAG_PROMOTION));
                    } else {
                        moves.push(createMove(from, capTo, PAWN, capPt));
                    }
                }

                // En Passant
                const ep = pos.epSquare;
                if (ep !== -1 && (PawnAttacks[BLACK][from] & squareBb(ep)) !== 0n) {
                    moves.push(createMove(from, ep, PAWN, PAWN, NO_PIECE_TYPE, FLAG_EN_PASSANT));
                }
            }
        }

        // Knights
        let knights = pos.pieces(us, KNIGHT);
        const kObj = { b: knights };
        while (kObj.b > 0n) {
            const from = popLsb(kObj);
            let targets = KnightAttacks[from] & ~usPieces;
            if (capturesOnly) targets &= themPieces;

            const tObj = { b: targets };
            while (tObj.b > 0n) {
                const to = popLsb(tObj);
                const targetPiece = pos.board[to];
                const capPt = targetPiece !== NO_PIECE ? pieceType(targetPiece) : NO_PIECE_TYPE;
                moves.push(createMove(from, to, KNIGHT, capPt));
            }
        }

        // Bishops
        let bishops = pos.pieces(us, BISHOP);
        const bObj = { b: bishops };
        while (bObj.b > 0n) {
            const from = popLsb(bObj);
            let targets = bishopAttacks(from, occupied) & ~usPieces;
            if (capturesOnly) targets &= themPieces;

            const tObj = { b: targets };
            while (tObj.b > 0n) {
                const to = popLsb(tObj);
                const targetPiece = pos.board[to];
                const capPt = targetPiece !== NO_PIECE ? pieceType(targetPiece) : NO_PIECE_TYPE;
                moves.push(createMove(from, to, BISHOP, capPt));
            }
        }

        // Rooks
        let rooks = pos.pieces(us, ROOK);
        const rObj = { b: rooks };
        while (rObj.b > 0n) {
            const from = popLsb(rObj);
            let targets = rookAttacks(from, occupied) & ~usPieces;
            if (capturesOnly) targets &= themPieces;

            const tObj = { b: targets };
            while (tObj.b > 0n) {
                const to = popLsb(tObj);
                const targetPiece = pos.board[to];
                const capPt = targetPiece !== NO_PIECE ? pieceType(targetPiece) : NO_PIECE_TYPE;
                moves.push(createMove(from, to, ROOK, capPt));
            }
        }

        // Queens
        let queens = pos.pieces(us, QUEEN);
        const qObj = { b: queens };
        while (qObj.b > 0n) {
            const from = popLsb(qObj);
            let targets = queenAttacks(from, occupied) & ~usPieces;
            if (capturesOnly) targets &= themPieces;

            const tObj = { b: targets };
            while (tObj.b > 0n) {
                const to = popLsb(tObj);
                const targetPiece = pos.board[to];
                const capPt = targetPiece !== NO_PIECE ? pieceType(targetPiece) : NO_PIECE_TYPE;
                moves.push(createMove(from, to, QUEEN, capPt));
            }
        }

        // King
        const kingSq = pos.kingSquare(us);
        let kingTargets = KingAttacks[kingSq] & ~usPieces;
        if (capturesOnly) kingTargets &= themPieces;

        const ktObj = { b: kingTargets };
        while (ktObj.b > 0n) {
            const to = popLsb(ktObj);
            const targetPiece = pos.board[to];
            const capPt = targetPiece !== NO_PIECE ? pieceType(targetPiece) : NO_PIECE_TYPE;
            moves.push(createMove(kingSq, to, KING, capPt));
        }

        // Castling
        if (!capturesOnly && !pos.inCheck()) {
            const cr = pos.castlingRights;
            if (us === WHITE) {
                // OO (E1->G1)
                if ((cr & WHITE_OO) &&
                    ((occupied & (squareBb(5) | squareBb(6))) === 0n) &&
                    !pos.isSquareAttacked(5, BLACK) &&
                    !pos.isSquareAttacked(6, BLACK)) {
                    moves.push(createMove(4, 6, KING, NO_PIECE_TYPE, NO_PIECE_TYPE, FLAG_CASTLE));
                }
                // OOO (E1->C1)
                if ((cr & WHITE_OOO) &&
                    ((occupied & (squareBb(3) | squareBb(2) | squareBb(1))) === 0n) &&
                    !pos.isSquareAttacked(3, BLACK) &&
                    !pos.isSquareAttacked(2, BLACK)) {
                    moves.push(createMove(4, 2, KING, NO_PIECE_TYPE, NO_PIECE_TYPE, FLAG_CASTLE));
                }
            } else { // BLACK
                // OO (E8->G8)
                if ((cr & BLACK_OO) &&
                    ((occupied & (squareBb(61) | squareBb(62))) === 0n) &&
                    !pos.isSquareAttacked(61, WHITE) &&
                    !pos.isSquareAttacked(62, WHITE)) {
                    moves.push(createMove(60, 62, KING, NO_PIECE_TYPE, NO_PIECE_TYPE, FLAG_CASTLE));
                }
                // OOO (E8->C8)
                if ((cr & BLACK_OOO) &&
                    ((occupied & (squareBb(59) | squareBb(58) | squareBb(57))) === 0n) &&
                    !pos.isSquareAttacked(59, WHITE) &&
                    !pos.isSquareAttacked(58, WHITE)) {
                    moves.push(createMove(60, 58, KING, NO_PIECE_TYPE, NO_PIECE_TYPE, FLAG_CASTLE));
                }
            }
        }
    }

    static generateLegalMoves(pos, moves, capturesOnly = false) {
        const pseudo = [];
        this.generatePseudoLegalMoves(pos, pseudo, capturesOnly);

        moves.length = 0;
        for (let i = 0; i < pseudo.length; i++) {
            const m = pseudo[i];
            if (pos.makeMove(m)) {
                moves.push(m);
                pos.unmakeMove(m);
            }
        }
    }

    static generateCaptures(pos, moves) {
        this.generateLegalMoves(pos, moves, true);
    }
}
