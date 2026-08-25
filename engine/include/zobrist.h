#pragma once

#include "types.h"

namespace chess {
namespace zobrist {

extern uint64_t PieceSquare[PIECE_NB][SQUARE_NB];
extern uint64_t Side;
extern uint64_t Castling[16];
extern uint64_t EnPassant[8];

void initZobrist();

} // namespace zobrist
} // namespace chess
