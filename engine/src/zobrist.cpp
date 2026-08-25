#include "zobrist.h"

namespace chess {
namespace zobrist {

uint64_t PieceSquare[PIECE_NB][SQUARE_NB] = {};
uint64_t Side = 0;
uint64_t Castling[16] = {};
uint64_t EnPassant[8] = {};

static bool isInitialized = false;

// 64-bit PRNG (SplitMix64)
static uint64_t splitmix64(uint64_t& state) {
    state += 0x9E3779B97F4A7C15ULL;
    uint64_t z = state;
    z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ULL;
    z = (z ^ (z >> 27)) * 0x94D049BB133111EBULL;
    return z ^ (z >> 31);
}

void initZobrist() {
    if (isInitialized) return;
    isInitialized = true;

    uint64_t seed = 0x1834927491028475ULL;

    for (int p = 0; p < PIECE_NB; ++p) {
        for (int sq = 0; sq < SQUARE_NB; ++sq) {
            PieceSquare[p][sq] = splitmix64(seed);
        }
    }

    Side = splitmix64(seed);

    for (int i = 0; i < 16; ++i) {
        Castling[i] = splitmix64(seed);
    }

    for (int f = 0; f < 8; ++f) {
        EnPassant[f] = splitmix64(seed);
    }
}

} // namespace zobrist
} // namespace chess
