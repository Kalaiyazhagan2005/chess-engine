#include "search.h"
#include "movegen.h"
#include "evaluate.h"
#include <algorithm>
#include <iostream>
#include <cstring>

namespace chess {

// MVV-LVA Values: PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING
static constexpr int VICTIM_SCORES[6] = { 100, 300, 300, 500, 900, 10000 };

TranspositionTable::TranspositionTable(size_t mb) {
    resize(mb);
}

void TranspositionTable::resize(size_t mb) {
    numEntries = (mb * 1024 * 1024) / sizeof(TTEntry);
    table.resize(numEntries);
    clear();
}

void TranspositionTable::clear() {
    std::fill(table.begin(), table.end(), TTEntry{0, 0, 0, 0, MOVE_NONE});
}

bool TranspositionTable::probe(uint64_t key, int depth, int alpha, int beta, int ply, int& score, Move& bestMove) {
    size_t idx = key % numEntries;
    const TTEntry& entry = table[idx];

    if (entry.key == key) {
        bestMove = entry.bestMove;

        if (entry.depth >= depth) {
            int storedScore = entry.score;
            // Adjust mate score for root distance
            if (storedScore > MATE_THRESHOLD) storedScore -= ply;
            else if (storedScore < -MATE_THRESHOLD) storedScore += ply;

            if (entry.flag == TT_EXACT) {
                score = storedScore;
                return true;
            }
            if (entry.flag == TT_LOWERBOUND && storedScore >= beta) {
                score = storedScore;
                return true;
            }
            if (entry.flag == TT_UPPERBOUND && storedScore <= alpha) {
                score = storedScore;
                return true;
            }
        }
    }
    return false;
}

void TranspositionTable::store(uint64_t key, int depth, int score, TTFlag flag, Move bestMove, int ply) {
    size_t idx = key % numEntries;

    // Adjust mate score
    if (score > MATE_THRESHOLD) score += ply;
    else if (score < -MATE_THRESHOLD) score -= ply;

    // Overwrite if deeper or same key or slot is empty
    if (table[idx].key == 0 || table[idx].key == key || depth >= table[idx].depth) {
        table[idx].key = key;
        table[idx].depth = static_cast<int8_t>(depth);
        table[idx].score = static_cast<int16_t>(score);
        table[idx].flag = flag;
        if (!bestMove.isNull()) {
            table[idx].bestMove = bestMove;
        }
    }
}

Searcher::Searcher() : tt(32), isStopped(false), nodeCount(0) {
    clearHistory();
}

void Searcher::setTTSize(size_t mb) {
    tt.resize(mb);
}

void Searcher::clearHistory() {
    tt.clear();
    std::memset(killerMoves, 0, sizeof(killerMoves));
    std::memset(historyTable, 0, sizeof(historyTable));
}

void Searcher::stop() {
    isStopped = true;
}

int Searcher::scoreMove(const Position& pos, const Move& m, Move ttMove, int ply) {
    // 1. TT best move
    if (m == ttMove) return 2000000;

    // 2. MVV-LVA Captures
    if (m.isCapture()) {
        PieceType victim = m.captured();
        PieceType attacker = m.piece();
        if (victim != NO_PIECE_TYPE) {
            return 1000000 + (VICTIM_SCORES[victim] * 10) - VICTIM_SCORES[attacker];
        }
        return 1000000;
    }

    // 3. Killer Moves
    if (ply < 64) {
        if (m == killerMoves[ply][0]) return 900000;
        if (m == killerMoves[ply][1]) return 800000;
    }

    // 4. History Heuristic
    Color c = pos.sideToMove();
    return historyTable[c][m.from()][m.to()];
}

void Searcher::orderMoves(Position& pos, std::vector<Move>& moves, Move ttMove, int ply) {
    std::vector<int> scores(moves.size());
    for (size_t i = 0; i < moves.size(); ++i) {
        scores[i] = scoreMove(pos, moves[i], ttMove, ply);
    }

    // Sort moves descending by score
    for (size_t i = 0; i < moves.size(); ++i) {
        size_t bestIdx = i;
        for (size_t j = i + 1; j < moves.size(); ++j) {
            if (scores[j] > scores[bestIdx]) {
                bestIdx = j;
            }
        }
        if (bestIdx != i) {
            std::swap(moves[i], moves[bestIdx]);
            std::swap(scores[i], scores[bestIdx]);
        }
    }
}

int Searcher::quiescence(Position& pos, int alpha, int beta, int ply) {
    if ((nodeCount & 2047) == 0) {
        if (allocatedTimeMs > 0) {
            auto elapsed = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - startTime).count();
            if (elapsed >= allocatedTimeMs) {
                isStopped = true;
            }
        }
    }

    if (isStopped) return 0;
    nodeCount++;

    if (ply >= 63) return Evaluator::evaluate(pos);

    int standPat = Evaluator::evaluate(pos);
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;

    std::vector<Move> captures;
    MoveGen::generateCaptures(pos, captures);
    orderMoves(pos, captures, MOVE_NONE, ply);

    for (const auto& m : captures) {
        // Delta pruning: if capture cannot raise alpha, skip
        if (standPat + VICTIM_SCORES[m.captured()] + 200 < alpha && !m.isPromotion()) {
            continue;
        }

        pos.makeMove(m);
        int score = -quiescence(pos, -beta, -alpha, ply + 1);
        pos.unmakeMove(m);

        if (isStopped) return 0;

        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
    }

    return alpha;
}

int Searcher::alphaBeta(Position& pos, int depth, int alpha, int beta, int ply, bool isNullAllowed) {
    if ((nodeCount & 2047) == 0) {
        if (allocatedTimeMs > 0) {
            auto elapsed = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - startTime).count();
            if (elapsed >= allocatedTimeMs) {
                isStopped = true;
            }
        }
    }

    if (isStopped) return 0;

    pvLength[ply] = ply;

    // Draw detections
    if (ply > 0) {
        if (pos.isDraw()) return 0;
    }

    bool inCheck = pos.inCheck();

    // Check & Passed Pawn endgame extensions
    if (inCheck) {
        depth++;
    } else if (pos.getGamePhase() < 8 && ply < 6) {
        // Endgame passed pawn promotion race extension
        Bitboard advancedPawns = (pos.pieces(WHITE, PAWN) & (bb::RANK_6_BB | bb::RANK_7_BB)) |
                                 (pos.pieces(BLACK, PAWN) & (bb::RANK_2_BB | bb::RANK_3_BB));
        if (advancedPawns) {
            depth++;
        }
    }

    // Leaf node -> Quiescence search
    if (depth <= 0) {
        return quiescence(pos, alpha, beta, ply);
    }

    nodeCount++;

    int origAlpha = alpha;
    uint64_t key = pos.zobristKey();
    Move ttMove = MOVE_NONE;
    int ttScore = 0;

    if (ply > 0 && tt.probe(key, depth, alpha, beta, ply, ttScore, ttMove)) {
        return ttScore;
    }

    // Null Move Pruning
    if (isNullAllowed && !inCheck && depth >= 3 && ply > 0) {
        Bitboard majorMinor = pos.pieces(pos.sideToMove(), KNIGHT) |
                              pos.pieces(pos.sideToMove(), BISHOP) |
                              pos.pieces(pos.sideToMove(), ROOK) |
                              pos.pieces(pos.sideToMove(), QUEEN);
        if (majorMinor != 0) { // Not pawn-only endgame
            int R = (depth > 6) ? 3 : 2;
            pos.makeNullMove();
            int nullScore = -alphaBeta(pos, depth - 1 - R, -beta, -beta + 1, ply + 1, false);
            pos.unmakeNullMove();

            if (isStopped) return 0;
            if (nullScore >= beta) return beta;
        }
    }

    std::vector<Move> moves;
    MoveGen::generateLegalMoves(pos, moves);

    if (moves.empty()) {
        if (inCheck) {
            return -MATE_SCORE + ply; // Checkmate
        }
        return 0; // Stalemate
    }

    orderMoves(pos, moves, ttMove, ply);

    Move bestMove = MOVE_NONE;
    int bestScore = -INF;
    int movesSearched = 0;

    for (const auto& m : moves) {
        pos.makeMove(m);
        movesSearched++;

        int score = 0;

        // Late Move Reductions (LMR)
        if (movesSearched > 4 && depth >= 3 && !inCheck && !m.isCapture() && !m.isPromotion()) {
            score = -alphaBeta(pos, depth - 2, -alpha - 1, -alpha, ply + 1, true);
            if (score > alpha) {
                // Re-search at full depth
                score = -alphaBeta(pos, depth - 1, -beta, -alpha, ply + 1, true);
            }
        } else {
            score = -alphaBeta(pos, depth - 1, -beta, -alpha, ply + 1, true);
        }

        pos.unmakeMove(m);

        if (isStopped) return 0;

        if (score > bestScore) {
            bestScore = score;
            bestMove = m;

            if (score > alpha) {
                alpha = score;

                // Update PV table
                pvTable[ply][ply] = m;
                for (int nextPly = ply + 1; nextPly < pvLength[ply + 1]; ++nextPly) {
                    pvTable[ply][nextPly] = pvTable[ply + 1][nextPly];
                }
                pvLength[ply] = pvLength[ply + 1];

                if (alpha >= beta) {
                    // Beta Cutoff
                    if (!m.isCapture()) {
                        killerMoves[ply][1] = killerMoves[ply][0];
                        killerMoves[ply][0] = m;

                        Color c = pos.sideToMove();
                        historyTable[c][m.from()][m.to()] += depth * depth;
                    }
                    break;
                }
            }
        }
    }

    TTFlag flag = TT_EXACT;
    if (bestScore <= origAlpha) flag = TT_UPPERBOUND;
    else if (bestScore >= beta) flag = TT_LOWERBOUND;

    tt.store(key, depth, bestScore, flag, bestMove, ply);

    return bestScore;
}

Move Searcher::search(Position& pos, const SearchLimits& limits, std::function<void(const SearchInfo&)> infoCallback) {
    isStopped = false;
    nodeCount = 0;
    startTime = std::chrono::steady_clock::now();

    // Time allocation
    allocatedTimeMs = -1;
    if (limits.timeMs > 0) {
        allocatedTimeMs = limits.timeMs;
    } else if (limits.wtime > 0 || limits.btime > 0) {
        int myTime = (pos.sideToMove() == WHITE) ? limits.wtime : limits.btime;
        int myInc = (pos.sideToMove() == WHITE) ? limits.winc : limits.binc;
        allocatedTimeMs = (myTime / 25) + (myInc / 2);
        if (allocatedTimeMs > myTime - 50) {
            allocatedTimeMs = std::max(10, myTime - 50);
        }
    }

    Move bestMove = MOVE_NONE;
    int maxDepth = limits.depth;

    // If depth is set to auto/adaptive or default high, scale dynamically by game phase
    if (maxDepth >= 64 || maxDepth <= 0) {
        int phase = pos.getGamePhase();
        if (phase >= 20 || pos.fullmoveNumber() <= 10) {
            maxDepth = 10; // Opening: breadth-heavy
        } else if (phase >= 8) {
            maxDepth = 12; // Middlegame
        } else {
            maxDepth = 16; // Endgame: depth-heavy
        }
    } else {
        maxDepth = std::min(maxDepth, 64);
    }

    for (int depth = 1; depth <= maxDepth; ++depth) {
        int score = alphaBeta(pos, depth, -INF, INF, 0, true);

        if (isStopped && depth > 1) {
            break;
        }

        if (pvLength[0] > 0) {
            bestMove = pvTable[0][0];
        }

        auto elapsed = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - startTime).count();
        int timeMs = static_cast<int>(elapsed);
        int nps = (timeMs > 0) ? static_cast<int>((nodeCount * 1000) / timeMs) : 0;

        std::vector<Move> pv;
        for (int i = 0; i < pvLength[0]; ++i) {
            pv.push_back(pvTable[0][i]);
        }

        if (infoCallback) {
            SearchInfo info;
            info.depth = depth;
            info.score = score;
            info.nodes = nodeCount;
            info.timeMs = timeMs;
            info.nps = nps;
            info.pvLine = pv;
            infoCallback(info);
        }

        // Mate found -> can stop early if desired
        if (score > MATE_THRESHOLD || score < -MATE_THRESHOLD) {
            break;
        }

        // If allocated time is more than half used, don't start next iteration
        if (allocatedTimeMs > 0 && elapsed > (allocatedTimeMs / 2)) {
            break;
        }
    }

    // Fallback if search was immediately stopped
    if (bestMove.isNull()) {
        std::vector<Move> legals;
        MoveGen::generateLegalMoves(pos, legals);
        if (!legals.empty()) {
            bestMove = legals[0];
        }
    }

    return bestMove;
}

} // namespace chess
