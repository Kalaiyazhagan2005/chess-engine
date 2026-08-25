#pragma once

#include "types.h"
#include "position.h"

namespace chess {

class Evaluator {
public:
    static int evaluate(const Position& pos);
};

} // namespace chess
