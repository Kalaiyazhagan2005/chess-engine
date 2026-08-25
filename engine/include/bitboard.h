#pragma once

#include "types.h"
#include <bit>

namespace chess {

namespace bb {

constexpr Bitboard FILE_A_BB = 0x0101010101010101ULL;
constexpr Bitboard FILE_B_BB = 0x0202020202020202ULL;
constexpr Bitboard FILE_C_BB = 0x0404040404040404ULL;
constexpr Bitboard FILE_D_BB = 0x0808080808080808ULL;
constexpr Bitboard FILE_E_BB = 0x1010101010101010ULL;
constexpr Bitboard FILE_F_BB = 0x2020202020202020ULL;
constexpr Bitboard FILE_G_BB = 0x4040404040404040ULL;
constexpr Bitboard FILE_H_BB = 0x8080808080808080ULL;

constexpr Bitboard RANK_1_BB = 0x00000000000000FFULL;
constexpr Bitboard RANK_2_BB = 0x000000000000FF00ULL;
constexpr Bitboard RANK_3_BB = 0x0000000000FF0000ULL;
constexpr Bitboard RANK_4_BB = 0x00000000FF000000ULL;
constexpr Bitboard RANK_5_BB = 0x000000FF00000000ULL;
constexpr Bitboard RANK_6_BB = 0x0000FF0000000000ULL;
constexpr Bitboard RANK_7_BB = 0x00FF000000000000ULL;
constexpr Bitboard RANK_8_BB = 0xFF00000000000000ULL;

constexpr Bitboard ALL_SQUARES = 0xFFFFFFFFFFFFFFFFULL;

constexpr Bitboard squareBb(Square sq) {
    return 1ULL << sq;
}

inline int popcount(Bitboard b) {
    return std::popcount(b);
}

inline Square lsb(Bitboard b) {
    return static_cast<Square>(std::countr_zero(b));
}

inline Square popLsb(Bitboard& b) {
    Square s = lsb(b);
    b &= b - 1;
    return s;
}

// Ray directions:
// 0: North (+8), 1: South (-8), 2: East (+1), 3: West (-1)
// 4: NorthEast (+9), 5: NorthWest (+7), 6: SouthEast (-7), 7: SouthWest (-9)
extern Bitboard RayAttacks[8][64];
extern Bitboard KnightAttacks[64];
extern Bitboard KingAttacks[64];
extern Bitboard PawnAttacks[2][64];
extern Bitboard BetweenSquares[64][64];
extern Bitboard LineSquares[64][64];

void initBitboards();

inline Bitboard bishopAttacks(Square sq, Bitboard occupied) {
    Bitboard attacks = 0;
    // NorthEast
    Bitboard ray = RayAttacks[4][sq];
    attacks |= ray;
    if (ray & occupied) {
        Square blocker = lsb(ray & occupied);
        attacks &= ~RayAttacks[4][blocker];
    }
    // NorthWest
    ray = RayAttacks[5][sq];
    attacks |= ray;
    if (ray & occupied) {
        Square blocker = lsb(ray & occupied);
        attacks &= ~RayAttacks[5][blocker];
    }
    // SouthEast
    ray = RayAttacks[6][sq];
    attacks |= ray;
    if (ray & occupied) {
        Square blocker = static_cast<Square>(63 - std::countl_zero(ray & occupied));
        attacks &= ~RayAttacks[6][blocker];
    }
    // SouthWest
    ray = RayAttacks[7][sq];
    attacks |= ray;
    if (ray & occupied) {
        Square blocker = static_cast<Square>(63 - std::countl_zero(ray & occupied));
        attacks &= ~RayAttacks[7][blocker];
    }
    return attacks;
}

inline Bitboard rookAttacks(Square sq, Bitboard occupied) {
    Bitboard attacks = 0;
    // North
    Bitboard ray = RayAttacks[0][sq];
    attacks |= ray;
    if (ray & occupied) {
        Square blocker = lsb(ray & occupied);
        attacks &= ~RayAttacks[0][blocker];
    }
    // South
    ray = RayAttacks[1][sq];
    attacks |= ray;
    if (ray & occupied) {
        Square blocker = static_cast<Square>(63 - std::countl_zero(ray & occupied));
        attacks &= ~RayAttacks[1][blocker];
    }
    // East
    ray = RayAttacks[2][sq];
    attacks |= ray;
    if (ray & occupied) {
        Square blocker = lsb(ray & occupied);
        attacks &= ~RayAttacks[2][blocker];
    }
    // West
    ray = RayAttacks[3][sq];
    attacks |= ray;
    if (ray & occupied) {
        Square blocker = static_cast<Square>(63 - std::countl_zero(ray & occupied));
        attacks &= ~RayAttacks[3][blocker];
    }
    return attacks;
}

inline Bitboard queenAttacks(Square sq, Bitboard occupied) {
    return bishopAttacks(sq, occupied) | rookAttacks(sq, occupied);
}

} // namespace bb

} // namespace chess
