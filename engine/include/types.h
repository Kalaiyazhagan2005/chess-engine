#pragma once

#include <cstdint>
#include <string>
#include <string_view>
#include <iostream>
#include <vector>
#include <array>
#include <sstream>

namespace chess {

using Bitboard = uint64_t;

enum Color : int {
    WHITE = 0,
    BLACK = 1,
    COLOR_NB = 2,
    NO_COLOR = 3
};

constexpr Color operator~(Color c) {
    return static_cast<Color>(c ^ 1);
}

enum PieceType : int {
    PAWN = 0,
    KNIGHT = 1,
    BISHOP = 2,
    ROOK = 3,
    QUEEN = 4,
    KING = 5,
    PIECE_TYPE_NB = 6,
    NO_PIECE_TYPE = 7
};

enum Piece : int {
    W_PAWN = 0, W_KNIGHT = 1, W_BISHOP = 2, W_ROOK = 3, W_QUEEN = 4, W_KING = 5,
    B_PAWN = 6, B_KNIGHT = 7, B_BISHOP = 8, B_ROOK = 9, B_QUEEN = 10, B_KING = 11,
    NO_PIECE = 12,
    PIECE_NB = 12
};

constexpr Piece makePiece(Color c, PieceType pt) {
    return static_cast<Piece>((c * 6) + pt);
}

constexpr PieceType pieceType(Piece p) {
    return static_cast<PieceType>(p % 6);
}

constexpr Color pieceColor(Piece p) {
    return static_cast<Color>(p / 6);
}

enum Square : int {
    A1, B1, C1, D1, E1, F1, G1, H1,
    A2, B2, C2, D2, E2, F2, G2, H2,
    A3, B3, C3, D3, E3, F3, G3, H3,
    A4, B4, C4, D4, E4, F4, G4, H4,
    A5, B5, C5, D5, E5, F5, G5, H5,
    A6, B6, C6, D6, E6, F6, G6, H6,
    A7, B7, C7, D7, E7, F7, G7, H7,
    A8, B8, C8, D8, E8, F8, G8, H8,
    SQ_NONE = 64,
    SQUARE_NB = 64
};

constexpr Square makeSquare(int file, int rank) {
    return static_cast<Square>((rank << 3) | file);
}

constexpr int squareFile(Square sq) {
    return sq & 7;
}

constexpr int squareRank(Square sq) {
    return sq >> 3;
}

enum CastlingRights : uint8_t {
    NO_CASTLING = 0,
    WHITE_OO = 1,
    WHITE_OOO = 2,
    BLACK_OO = 4,
    BLACK_OOO = 8,
    WHITE_CASTLING = WHITE_OO | WHITE_OOO,
    BLACK_CASTLING = BLACK_OO | BLACK_OOO,
    ALL_CASTLING = WHITE_CASTLING | BLACK_CASTLING
};

enum MoveFlag : uint8_t {
    FLAG_NORMAL = 0,
    FLAG_PROMOTION = 1,
    FLAG_EN_PASSANT = 2,
    FLAG_CASTLE = 3
};

// 32-bit packed Move
// Bits 0-5: From square (0-63)
// Bits 6-11: To square (0-63)
// Bits 12-15: Piece type (0-5)
// Bits 16-19: Captured piece type (0-5 or NO_PIECE_TYPE)
// Bits 20-23: Promotion piece type (0-5 or NO_PIECE_TYPE)
// Bits 24-27: MoveFlag (NORMAL, PROMOTION, EN_PASSANT, CASTLE)
class Move {
public:
    uint32_t data;

    constexpr Move() : data(0) {}
    constexpr explicit Move(uint32_t d) : data(d) {}

    constexpr Move(Square from, Square to, PieceType pt,
                   PieceType captured = NO_PIECE_TYPE,
                   PieceType promo = NO_PIECE_TYPE,
                   MoveFlag flag = FLAG_NORMAL)
        : data(from | (to << 6) | (pt << 12) | (captured << 16) | (promo << 20) | (flag << 24)) {}

    constexpr Square from() const { return static_cast<Square>(data & 0x3F); }
    constexpr Square to() const { return static_cast<Square>((data >> 6) & 0x3F); }
    constexpr PieceType piece() const { return static_cast<PieceType>((data >> 12) & 0x0F); }
    constexpr PieceType captured() const { return static_cast<PieceType>((data >> 16) & 0x0F); }
    constexpr PieceType promotion() const { return static_cast<PieceType>((data >> 20) & 0x0F); }
    constexpr MoveFlag flag() const { return static_cast<MoveFlag>((data >> 24) & 0x0F); }

    constexpr bool isNull() const { return data == 0; }
    constexpr bool isCapture() const { return captured() != NO_PIECE_TYPE; }
    constexpr bool isPromotion() const { return flag() == FLAG_PROMOTION; }
    constexpr bool isEnPassant() const { return flag() == FLAG_EN_PASSANT; }
    constexpr bool isCastle() const { return flag() == FLAG_CASTLE; }

    constexpr bool operator==(const Move& other) const { return (data & 0xFFFFFF) == (other.data & 0xFFFFFF); }
    constexpr bool operator!=(const Move& other) const { return (data & 0xFFFFFF) != (other.data & 0xFFFFFF); }
};

inline const Move MOVE_NONE = Move();

inline std::string squareToString(Square sq) {
    if (sq < A1 || sq > H8) return "-";
    std::string s;
    s += static_cast<char>('a' + squareFile(sq));
    s += static_cast<char>('1' + squareRank(sq));
    return s;
}

inline Square stringToSquare(std::string_view s) {
    if (s.size() < 2 || s[0] < 'a' || s[0] > 'h' || s[1] < '1' || s[1] > '8')
        return SQ_NONE;
    return makeSquare(s[0] - 'a', s[1] - '1');
}

inline std::string moveToUci(const Move& m) {
    if (m.isNull()) return "0000";
    std::string s = squareToString(m.from()) + squareToString(m.to());
    if (m.isPromotion()) {
        switch (m.promotion()) {
            case QUEEN: s += 'q'; break;
            case ROOK: s += 'r'; break;
            case BISHOP: s += 'b'; break;
            case KNIGHT: s += 'n'; break;
            default: break;
        }
    }
    return s;
}

constexpr int INF = 1000000;
constexpr int MATE_SCORE = 30000;
constexpr int MATE_THRESHOLD = 29000;

} // namespace chess
