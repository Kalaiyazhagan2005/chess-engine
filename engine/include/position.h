#pragma once

#include "types.h"
#include "bitboard.h"
#include "zobrist.h"
#include <vector>
#include <string>

namespace chess {

struct PositionState {
    uint8_t castlingRights;
    Square epSquare;
    uint8_t halfmoveClock;
    uint16_t fullmoveNumber;
    Piece capturedPiece;
    uint64_t zobristKey;
};

class Position {
public:
    Position();

    void clear();
    void setStartingPosition();
    bool setFen(const std::string& fen);
    std::string getFen() const;

    // Bitboard queries
    Bitboard pieces(Color c) const { return colors[c]; }
    Bitboard pieces(Color c, PieceType pt) const { return pieceBb[makePiece(c, pt)]; }
    Bitboard pieces(Piece p) const { return pieceBb[p]; }
    Bitboard pieces(PieceType pt) const { return pieceBb[makePiece(WHITE, pt)] | pieceBb[makePiece(BLACK, pt)]; }
    Bitboard allPieces() const { return colors[WHITE] | colors[BLACK]; }
    Piece pieceAt(Square sq) const { return board[sq]; }
    Square kingSquare(Color c) const { return bb::lsb(pieceBb[makePiece(c, KING)]); }

    Color sideToMove() const { return activeColor; }
    uint8_t castlingRights() const { return currentState.castlingRights; }
    Square epSquare() const { return currentState.epSquare; }
    uint8_t halfmoveClock() const { return currentState.halfmoveClock; }
    uint16_t fullmoveNumber() const { return currentState.fullmoveNumber; }
    uint64_t zobristKey() const { return currentState.zobristKey; }

    bool isSquareAttacked(Square sq, Color byColor) const;
    bool inCheck() const { return isSquareAttacked(kingSquare(activeColor), ~activeColor); }
    bool inCheck(Color c) const { return isSquareAttacked(kingSquare(c), ~c); }

    // Move execution
    bool makeMove(const Move& m);
    void unmakeMove(const Move& m);
    void makeNullMove();
    void unmakeNullMove();

    // Game phase (0 = pure endgame, 24 = opening)
    int getGamePhase() const {
        int phase = 0;
        phase += bb::popcount(pieces(KNIGHT)) * 1;
        phase += bb::popcount(pieces(BISHOP)) * 1;
        phase += bb::popcount(pieces(ROOK)) * 2;
        phase += bb::popcount(pieces(QUEEN)) * 4;
        return phase;
    }

    // Draw conditions
    bool isThreefoldRepetition() const;
    bool isFiftyMoveDraw() const { return currentState.halfmoveClock >= 100; }
    bool isInsufficientMaterial() const;
    bool isDraw() const { return isFiftyMoveDraw() || isThreefoldRepetition() || isInsufficientMaterial(); }

    void print() const;

private:
    void putPiece(Square sq, Piece p);
    void removePiece(Square sq);
    void movePiece(Square from, Square to);
    uint64_t computeZobrist() const;

    Bitboard pieceBb[PIECE_NB];
    Bitboard colors[COLOR_NB];
    Piece board[SQUARE_NB];

    Color activeColor;
    PositionState currentState;
    std::vector<PositionState> history;
    std::vector<uint64_t> keyHistory;
};

} // namespace chess
