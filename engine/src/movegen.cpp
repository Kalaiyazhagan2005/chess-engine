#include "movegen.h"
#include <iostream>
#include <iomanip>

namespace chess {

void MoveGen::generatePseudoLegalMoves(const Position& pos, std::vector<Move>& moves, GenType type) {
    Color us = pos.sideToMove();
    Color them = ~us;

    Bitboard usPieces = pos.pieces(us);
    Bitboard themPieces = pos.pieces(them);
    Bitboard occupied = usPieces | themPieces;
    Bitboard empty = ~occupied;

    bool genCaptures = (type == ALL_MOVES || type == CAPTURES_ONLY);
    bool genQuiets = (type == ALL_MOVES || type == QUIETS_ONLY);

    // ==========================================
    // 1. PAWN MOVES
    // ==========================================
    Bitboard pawns = pos.pieces(us, PAWN);
    while (pawns) {
        Square from = bb::popLsb(pawns);
        int r = squareRank(from);
        int f = squareFile(from);

        if (us == WHITE) {
            // Single Push
            Square to = static_cast<Square>(from + 8);
            if (!(bb::squareBb(to) & occupied)) {
                if (r == 6) { // Promotion rank
                    if (genCaptures || genQuiets) {
                        moves.emplace_back(from, to, PAWN, NO_PIECE_TYPE, QUEEN, FLAG_PROMOTION);
                        moves.emplace_back(from, to, PAWN, NO_PIECE_TYPE, KNIGHT, FLAG_PROMOTION);
                        moves.emplace_back(from, to, PAWN, NO_PIECE_TYPE, ROOK, FLAG_PROMOTION);
                        moves.emplace_back(from, to, PAWN, NO_PIECE_TYPE, BISHOP, FLAG_PROMOTION);
                    }
                } else if (genQuiets) {
                    moves.emplace_back(from, to, PAWN);
                    // Double Push
                    if (r == 1) {
                        Square doubleTo = static_cast<Square>(from + 16);
                        if (!(bb::squareBb(doubleTo) & occupied)) {
                            moves.emplace_back(from, doubleTo, PAWN);
                        }
                    }
                }
            }

            // Normal Captures
            if (genCaptures) {
                Bitboard attacks = bb::PawnAttacks[WHITE][from] & themPieces;
                while (attacks) {
                    Square capTo = bb::popLsb(attacks);
                    PieceType capPt = pieceType(pos.pieceAt(capTo));
                    if (r == 6) {
                        moves.emplace_back(from, capTo, PAWN, capPt, QUEEN, FLAG_PROMOTION);
                        moves.emplace_back(from, capTo, PAWN, capPt, KNIGHT, FLAG_PROMOTION);
                        moves.emplace_back(from, capTo, PAWN, capPt, ROOK, FLAG_PROMOTION);
                        moves.emplace_back(from, capTo, PAWN, capPt, BISHOP, FLAG_PROMOTION);
                    } else {
                        moves.emplace_back(from, capTo, PAWN, capPt);
                    }
                }

                // En Passant
                Square ep = pos.epSquare();
                if (ep != SQ_NONE && (bb::PawnAttacks[WHITE][from] & bb::squareBb(ep))) {
                    moves.emplace_back(from, ep, PAWN, PAWN, NO_PIECE_TYPE, FLAG_EN_PASSANT);
                }
            }
        } else { // BLACK
            // Single Push
            Square to = static_cast<Square>(from - 8);
            if (!(bb::squareBb(to) & occupied)) {
                if (r == 1) { // Promotion rank
                    if (genCaptures || genQuiets) {
                        moves.emplace_back(from, to, PAWN, NO_PIECE_TYPE, QUEEN, FLAG_PROMOTION);
                        moves.emplace_back(from, to, PAWN, NO_PIECE_TYPE, KNIGHT, FLAG_PROMOTION);
                        moves.emplace_back(from, to, PAWN, NO_PIECE_TYPE, ROOK, FLAG_PROMOTION);
                        moves.emplace_back(from, to, PAWN, NO_PIECE_TYPE, BISHOP, FLAG_PROMOTION);
                    }
                } else if (genQuiets) {
                    moves.emplace_back(from, to, PAWN);
                    // Double Push
                    if (r == 6) {
                        Square doubleTo = static_cast<Square>(from - 16);
                        if (!(bb::squareBb(doubleTo) & occupied)) {
                            moves.emplace_back(from, doubleTo, PAWN);
                        }
                    }
                }
            }

            // Normal Captures
            if (genCaptures) {
                Bitboard attacks = bb::PawnAttacks[BLACK][from] & themPieces;
                while (attacks) {
                    Square capTo = bb::popLsb(attacks);
                    PieceType capPt = pieceType(pos.pieceAt(capTo));
                    if (r == 1) {
                        moves.emplace_back(from, capTo, PAWN, capPt, QUEEN, FLAG_PROMOTION);
                        moves.emplace_back(from, capTo, PAWN, capPt, KNIGHT, FLAG_PROMOTION);
                        moves.emplace_back(from, capTo, PAWN, capPt, ROOK, FLAG_PROMOTION);
                        moves.emplace_back(from, capTo, PAWN, capPt, BISHOP, FLAG_PROMOTION);
                    } else {
                        moves.emplace_back(from, capTo, PAWN, capPt);
                    }
                }

                // En Passant
                Square ep = pos.epSquare();
                if (ep != SQ_NONE && (bb::PawnAttacks[BLACK][from] & bb::squareBb(ep))) {
                    moves.emplace_back(from, ep, PAWN, PAWN, NO_PIECE_TYPE, FLAG_EN_PASSANT);
                }
            }
        }
    }

    // ==========================================
    // 2. KNIGHT MOVES
    // ==========================================
    Bitboard knights = pos.pieces(us, KNIGHT);
    while (knights) {
        Square from = bb::popLsb(knights);
        Bitboard targets = bb::KnightAttacks[from] & ~usPieces;
        if (!genQuiets) targets &= themPieces;
        if (!genCaptures) targets &= empty;

        while (targets) {
            Square to = bb::popLsb(targets);
            Piece targetPiece = pos.pieceAt(to);
            PieceType capPt = (targetPiece != NO_PIECE) ? pieceType(targetPiece) : NO_PIECE_TYPE;
            moves.emplace_back(from, to, KNIGHT, capPt);
        }
    }

    // ==========================================
    // 3. BISHOP MOVES
    // ==========================================
    Bitboard bishops = pos.pieces(us, BISHOP);
    while (bishops) {
        Square from = bb::popLsb(bishops);
        Bitboard targets = bb::bishopAttacks(from, occupied) & ~usPieces;
        if (!genQuiets) targets &= themPieces;
        if (!genCaptures) targets &= empty;

        while (targets) {
            Square to = bb::popLsb(targets);
            Piece targetPiece = pos.pieceAt(to);
            PieceType capPt = (targetPiece != NO_PIECE) ? pieceType(targetPiece) : NO_PIECE_TYPE;
            moves.emplace_back(from, to, BISHOP, capPt);
        }
    }

    // ==========================================
    // 4. ROOK MOVES
    // ==========================================
    Bitboard rooks = pos.pieces(us, ROOK);
    while (rooks) {
        Square from = bb::popLsb(rooks);
        Bitboard targets = bb::rookAttacks(from, occupied) & ~usPieces;
        if (!genQuiets) targets &= themPieces;
        if (!genCaptures) targets &= empty;

        while (targets) {
            Square to = bb::popLsb(targets);
            Piece targetPiece = pos.pieceAt(to);
            PieceType capPt = (targetPiece != NO_PIECE) ? pieceType(targetPiece) : NO_PIECE_TYPE;
            moves.emplace_back(from, to, ROOK, capPt);
        }
    }

    // ==========================================
    // 5. QUEEN MOVES
    // ==========================================
    Bitboard queens = pos.pieces(us, QUEEN);
    while (queens) {
        Square from = bb::popLsb(queens);
        Bitboard targets = bb::queenAttacks(from, occupied) & ~usPieces;
        if (!genQuiets) targets &= themPieces;
        if (!genCaptures) targets &= empty;

        while (targets) {
            Square to = bb::popLsb(targets);
            Piece targetPiece = pos.pieceAt(to);
            PieceType capPt = (targetPiece != NO_PIECE) ? pieceType(targetPiece) : NO_PIECE_TYPE;
            moves.emplace_back(from, to, QUEEN, capPt);
        }
    }

    // ==========================================
    // 6. KING MOVES & CASTLING
    // ==========================================
    Square kingSq = pos.kingSquare(us);
    Bitboard kingTargets = bb::KingAttacks[kingSq] & ~usPieces;
    if (!genQuiets) kingTargets &= themPieces;
    if (!genCaptures) kingTargets &= empty;

    while (kingTargets) {
        Square to = bb::popLsb(kingTargets);
        Piece targetPiece = pos.pieceAt(to);
        PieceType capPt = (targetPiece != NO_PIECE) ? pieceType(targetPiece) : NO_PIECE_TYPE;
        moves.emplace_back(kingSq, to, KING, capPt);
    }

    // Castling (quiets only or all)
    if (genQuiets && !pos.inCheck()) {
        uint8_t cr = pos.castlingRights();
        if (us == WHITE) {
            // Kingside (O-O)
            if ((cr & WHITE_OO) &&
                !(occupied & (bb::squareBb(F1) | bb::squareBb(G1))) &&
                !pos.isSquareAttacked(F1, BLACK) &&
                !pos.isSquareAttacked(G1, BLACK)) {
                moves.emplace_back(E1, G1, KING, NO_PIECE_TYPE, NO_PIECE_TYPE, FLAG_CASTLE);
            }
            // Queenside (O-O-O)
            if ((cr & WHITE_OOO) &&
                !(occupied & (bb::squareBb(D1) | bb::squareBb(C1) | bb::squareBb(B1))) &&
                !pos.isSquareAttacked(D1, BLACK) &&
                !pos.isSquareAttacked(C1, BLACK)) {
                moves.emplace_back(E1, C1, KING, NO_PIECE_TYPE, NO_PIECE_TYPE, FLAG_CASTLE);
            }
        } else { // BLACK
            // Kingside (O-O)
            if ((cr & BLACK_OO) &&
                !(occupied & (bb::squareBb(F8) | bb::squareBb(G8))) &&
                !pos.isSquareAttacked(F8, WHITE) &&
                !pos.isSquareAttacked(G8, WHITE)) {
                moves.emplace_back(E8, G8, KING, NO_PIECE_TYPE, NO_PIECE_TYPE, FLAG_CASTLE);
            }
            // Queenside (O-O-O)
            if ((cr & BLACK_OOO) &&
                !(occupied & (bb::squareBb(D8) | bb::squareBb(C8) | bb::squareBb(B8))) &&
                !pos.isSquareAttacked(D8, WHITE) &&
                !pos.isSquareAttacked(C8, WHITE)) {
                moves.emplace_back(E8, C8, KING, NO_PIECE_TYPE, NO_PIECE_TYPE, FLAG_CASTLE);
            }
        }
    }
}

void MoveGen::generateLegalMoves(Position& pos, std::vector<Move>& moves, GenType type) {
    std::vector<Move> pseudoMoves;
    pseudoMoves.reserve(64);
    generatePseudoLegalMoves(pos, pseudoMoves, type);

    moves.clear();
    moves.reserve(pseudoMoves.size());

    for (const auto& m : pseudoMoves) {
        if (pos.makeMove(m)) {
            moves.push_back(m);
            pos.unmakeMove(m);
        }
    }
}

void MoveGen::generateCaptures(Position& pos, std::vector<Move>& moves) {
    generateLegalMoves(pos, moves, CAPTURES_ONLY);
}

uint64_t MoveGen::perft(Position& pos, int depth) {
    if (depth == 0) return 1ULL;

    std::vector<Move> moves;
    generateLegalMoves(pos, moves);

    if (depth == 1) return moves.size();

    uint64_t nodes = 0;
    for (const auto& m : moves) {
        pos.makeMove(m);
        nodes += perft(pos, depth - 1);
        pos.unmakeMove(m);
    }
    return nodes;
}

void MoveGen::divide(Position& pos, int depth) {
    std::vector<Move> moves;
    generateLegalMoves(pos, moves);

    uint64_t totalNodes = 0;
    for (const auto& m : moves) {
        pos.makeMove(m);
        uint64_t nodes = (depth > 1) ? perft(pos, depth - 1) : 1;
        pos.unmakeMove(m);

        std::cout << moveToUci(m) << ": " << nodes << "\n";
        totalNodes += nodes;
    }
    std::cout << "\nTotal nodes: " << totalNodes << "\n";
}

} // namespace chess
