#include "bitboard.h"

namespace chess {
namespace bb {

Bitboard RayAttacks[8][64] = {};
Bitboard KnightAttacks[64] = {};
Bitboard KingAttacks[64] = {};
Bitboard PawnAttacks[2][64] = {};
Bitboard BetweenSquares[64][64] = {};
Bitboard LineSquares[64][64] = {};

static bool isInitialized = false;

void initBitboards() {
    if (isInitialized) return;
    isInitialized = true;

    // Ray offsets:
    // 0: N (+8), 1: S (-8), 2: E (+1), 3: W (-1)
    // 4: NE (+9), 5: NW (+7), 6: SE (-7), 7: SW (-9)
    const int dirFile[8] = {0, 0, 1, -1, 1, -1, 1, -1};
    const int dirRank[8] = {1, -1, 0, 0, 1, 1, -1, -1};

    for (int sq = 0; sq < 64; ++sq) {
        int f = squareFile(static_cast<Square>(sq));
        int r = squareRank(static_cast<Square>(sq));

        // Rays
        for (int d = 0; d < 8; ++d) {
            Bitboard ray = 0;
            int curF = f + dirFile[d];
            int curR = r + dirRank[d];
            while (curF >= 0 && curF < 8 && curR >= 0 && curR < 8) {
                ray |= squareBb(makeSquare(curF, curR));
                curF += dirFile[d];
                curR += dirRank[d];
            }
            RayAttacks[d][sq] = ray;
        }

        // Knight attacks
        Bitboard knight = 0;
        const int knightDf[8] = {1, 2, 2, 1, -1, -2, -2, -1};
        const int knightDr[8] = {2, 1, -1, -2, -2, -1, 1, 2};
        for (int i = 0; i < 8; ++i) {
            int curF = f + knightDf[i];
            int curR = r + knightDr[i];
            if (curF >= 0 && curF < 8 && curR >= 0 && curR < 8) {
                knight |= squareBb(makeSquare(curF, curR));
            }
        }
        KnightAttacks[sq] = knight;

        // King attacks
        Bitboard king = 0;
        const int kingDf[8] = {0, 1, 1, 1, 0, -1, -1, -1};
        const int kingDr[8] = {1, 1, 0, -1, -1, -1, 0, 1};
        for (int i = 0; i < 8; ++i) {
            int curF = f + kingDf[i];
            int curR = r + kingDr[i];
            if (curF >= 0 && curF < 8 && curR >= 0 && curR < 8) {
                king |= squareBb(makeSquare(curF, curR));
            }
        }
        KingAttacks[sq] = king;

        // Pawn attacks (White: +7 NW, +9 NE; Black: -9 SW, -7 SE)
        Bitboard wPawn = 0;
        if (f > 0 && r < 7) wPawn |= squareBb(makeSquare(f - 1, r + 1));
        if (f < 7 && r < 7) wPawn |= squareBb(makeSquare(f + 1, r + 1));
        PawnAttacks[WHITE][sq] = wPawn;

        Bitboard bPawn = 0;
        if (f > 0 && r > 0) bPawn |= squareBb(makeSquare(f - 1, r - 1));
        if (f < 7 && r > 0) bPawn |= squareBb(makeSquare(f + 1, r - 1));
        PawnAttacks[BLACK][sq] = bPawn;
    }

    // Between squares and line squares
    for (int sq1 = 0; sq1 < 64; ++sq1) {
        for (int sq2 = 0; sq2 < 64; ++sq2) {
            BetweenSquares[sq1][sq2] = 0;
            LineSquares[sq1][sq2] = 0;

            if (sq1 == sq2) continue;

            Square s1 = static_cast<Square>(sq1);
            Square s2 = static_cast<Square>(sq2);

            Bitboard b1 = squareBb(s1);
            Bitboard b2 = squareBb(s2);

            // Check if on same rook line
            if (rookAttacks(s1, 0) & b2) {
                LineSquares[sq1][sq2] = (rookAttacks(s1, 0) & rookAttacks(s2, 0)) | b1 | b2;
                BetweenSquares[sq1][sq2] = (rookAttacks(s1, b2) & rookAttacks(s2, b1));
            }
            // Check if on same bishop line
            else if (bishopAttacks(s1, 0) & b2) {
                LineSquares[sq1][sq2] = (bishopAttacks(s1, 0) & bishopAttacks(s2, 0)) | b1 | b2;
                BetweenSquares[sq1][sq2] = (bishopAttacks(s1, b2) & bishopAttacks(s2, b1));
            }
        }
    }
}

} // namespace bb
} // namespace chess
