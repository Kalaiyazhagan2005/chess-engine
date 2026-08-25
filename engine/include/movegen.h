#pragma once

#include "types.h"
#include "position.h"
#include <vector>

namespace chess {

class MoveGen {
public:
    enum GenType {
        ALL_MOVES,
        CAPTURES_ONLY,
        QUIETS_ONLY
    };

    static void generatePseudoLegalMoves(const Position& pos, std::vector<Move>& moves, GenType type = ALL_MOVES);
    static void generateLegalMoves(Position& pos, std::vector<Move>& moves, GenType type = ALL_MOVES);
    static void generateCaptures(Position& pos, std::vector<Move>& moves);

    static uint64_t perft(Position& pos, int depth);
    static void divide(Position& pos, int depth);
};

} // namespace chess
