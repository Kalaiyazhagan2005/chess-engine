#pragma once

#include "types.h"
#include "position.h"
#include <chrono>
#include <atomic>
#include <functional>

namespace chess {

enum TTFlag : uint8_t {
    TT_EXACT = 0,
    TT_LOWERBOUND = 1, // Beta cutoff
    TT_UPPERBOUND = 2  // All-node / alpha fail-low
};

struct TTEntry {
    uint64_t key;
    int16_t score;
    int8_t depth;
    uint8_t flag;
    Move bestMove;
};

class TranspositionTable {
public:
    TranspositionTable(size_t mb = 32);
    void clear();
    void resize(size_t mb);

    bool probe(uint64_t key, int depth, int alpha, int beta, int ply, int& score, Move& bestMove);
    void store(uint64_t key, int depth, int score, TTFlag flag, Move bestMove, int ply);

private:
    std::vector<TTEntry> table;
    size_t numEntries;
};

struct SearchLimits {
    int depth = 64;
    int timeMs = -1;
    int wtime = -1;
    int btime = -1;
    int winc = 0;
    int binc = 0;
    int nodes = -1;
    bool infinite = false;
};

struct SearchInfo {
    int depth = 0;
    int score = 0;
    uint64_t nodes = 0;
    int timeMs = 0;
    int nps = 0;
    std::vector<Move> pvLine;
};

class Searcher {
public:
    Searcher();

    void setTTSize(size_t mb);
    void clearHistory();
    Move search(Position& pos, const SearchLimits& limits, std::function<void(const SearchInfo&)> infoCallback = nullptr);
    void stop();

private:
    int alphaBeta(Position& pos, int depth, int alpha, int beta, int ply, bool isNullAllowed);
    int quiescence(Position& pos, int alpha, int beta, int ply);
    void orderMoves(Position& pos, std::vector<Move>& moves, Move ttMove, int ply);
    int scoreMove(const Position& pos, const Move& m, Move ttMove, int ply);

    TranspositionTable tt;
    std::atomic<bool> isStopped;
    std::chrono::time_point<std::chrono::steady_clock> startTime;
    int allocatedTimeMs;
    uint64_t nodeCount;

    Move killerMoves[64][2];
    int historyTable[COLOR_NB][64][64];
    Move pvTable[64][64];
    int pvLength[64];
};

} // namespace chess
