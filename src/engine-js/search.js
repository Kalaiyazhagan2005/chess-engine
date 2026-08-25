import {
    INF, MATE_SCORE, MATE_THRESHOLD, NO_PIECE_TYPE,
    moveToUci, WHITE, KNIGHT, BISHOP, ROOK, QUEEN
} from './types.js';
import { MoveGen } from './movegen.js';
import { Evaluator } from './evaluate.js';

const TT_EXACT = 0;
const TT_LOWERBOUND = 1;
const TT_UPPERBOUND = 2;

const VICTIM_SCORES = [100, 300, 300, 500, 900, 10000];

export class Searcher {
    constructor() {
        this.tt = new Map();
        this.killerMoves = Array.from({ length: 64 }, () => [null, null]);
        this.historyTable = Array.from({ length: 2 }, () =>
            Array.from({ length: 64 }, () => new Array(64).fill(0))
        );
        this.pvTable = Array.from({ length: 64 }, () => new Array(64).fill(null));
        this.pvLength = new Array(64).fill(0);
        this.nodeCount = 0;
        this.isStopped = false;
        this.startTime = 0;
        this.allocatedTimeMs = -1;
    }

    clearHistory() {
        this.tt.clear();
        for (let i = 0; i < 64; i++) {
            this.killerMoves[i] = [null, null];
            this.pvLength[i] = 0;
        }
        for (let c = 0; c < 2; c++) {
            for (let from = 0; from < 64; from++) {
                this.historyTable[c][from].fill(0);
            }
        }
    }

    scoreMove(pos, m, ttMove, ply) {
        if (ttMove && m.from === ttMove.from && m.to === ttMove.to && m.promotion === ttMove.promotion) {
            return 2000000;
        }

        if (m.captured !== NO_PIECE_TYPE) {
            return 1000000 + (VICTIM_SCORES[m.captured] * 10) - VICTIM_SCORES[m.piece];
        }

        if (ply < 64) {
            const k1 = this.killerMoves[ply][0];
            const k2 = this.killerMoves[ply][1];
            if (k1 && m.from === k1.from && m.to === k1.to) return 900000;
            if (k2 && m.from === k2.from && m.to === k2.to) return 800000;
        }

        const c = pos.activeColor;
        return this.historyTable[c][m.from][m.to];
    }

    orderMoves(pos, moves, ttMove, ply) {
        const scores = moves.map(m => this.scoreMove(pos, m, ttMove, ply));
        for (let i = 0; i < moves.length; i++) {
            let bestIdx = i;
            for (let j = i + 1; j < moves.length; j++) {
                if (scores[j] > scores[bestIdx]) {
                    bestIdx = j;
                }
            }
            if (bestIdx !== i) {
                const tempM = moves[i];
                moves[i] = moves[bestIdx];
                moves[bestIdx] = tempM;

                const tempS = scores[i];
                scores[i] = scores[bestIdx];
                scores[bestIdx] = tempS;
            }
        }
    }

    quiescence(pos, alpha, beta, ply) {
        if ((this.nodeCount & 2047) === 0) {
            if (this.allocatedTimeMs > 0 && (Date.now() - this.startTime) >= this.allocatedTimeMs) {
                this.isStopped = true;
            }
        }

        if (this.isStopped) return 0;
        this.nodeCount++;

        if (ply >= 63) return Evaluator.evaluate(pos);

        const standPat = Evaluator.evaluate(pos);
        if (standPat >= beta) return beta;
        if (standPat > alpha) alpha = standPat;

        const captures = [];
        MoveGen.generateCaptures(pos, captures);
        this.orderMoves(pos, captures, null, ply);

        for (let i = 0; i < captures.length; i++) {
            const m = captures[i];
            if (standPat + VICTIM_SCORES[m.captured] + 200 < alpha && m.promotion === NO_PIECE_TYPE) {
                continue;
            }

            pos.makeMove(m);
            const score = -this.quiescence(pos, -beta, -alpha, ply + 1);
            pos.unmakeMove(m);

            if (this.isStopped) return 0;

            if (score >= beta) return beta;
            if (score > alpha) alpha = score;
        }

        return alpha;
    }

    alphaBeta(pos, depth, alpha, beta, ply, isNullAllowed) {
        if ((this.nodeCount & 2047) === 0) {
            if (this.allocatedTimeMs > 0 && (Date.now() - this.startTime) >= this.allocatedTimeMs) {
                this.isStopped = true;
            }
        }

        if (this.isStopped) return 0;
        this.pvLength[ply] = ply;

        if (ply > 0 && pos.isDraw()) return 0;

        const inCheck = pos.inCheck();
        if (inCheck) {
            depth++;
        } else if (pos.getGamePhase() < 8 && ply < 6) {
            const advancedPawns = (pos.pieceBb[0] & 0x0000FFFF00000000n) | (pos.pieceBb[6] & 0x00000000FFFF0000n);
            if (advancedPawns !== 0n) depth++;
        }

        if (depth <= 0) {
            return this.quiescence(pos, alpha, beta, ply);
        }

        this.nodeCount++;

        const origAlpha = alpha;
        const key = pos.zobristKey;
        let ttMove = null;

        const ttEntry = this.tt.get(key);
        if (ply > 0 && ttEntry) {
            ttMove = ttEntry.bestMove;
            if (ttEntry.depth >= depth) {
                let storedScore = ttEntry.score;
                if (storedScore > MATE_THRESHOLD) storedScore -= ply;
                else if (storedScore < -MATE_THRESHOLD) storedScore += ply;

                if (ttEntry.flag === TT_EXACT) return storedScore;
                if (ttEntry.flag === TT_LOWERBOUND && storedScore >= beta) return storedScore;
                if (ttEntry.flag === TT_UPPERBOUND && storedScore <= alpha) return storedScore;
            }
        }

        // Null Move Pruning
        if (isNullAllowed && !inCheck && depth >= 3 && ply > 0) {
            const majorMinor = pos.pieces(pos.activeColor, KNIGHT) |
                               pos.pieces(pos.activeColor, BISHOP) |
                               pos.pieces(pos.activeColor, ROOK) |
                               pos.pieces(pos.activeColor, QUEEN);
            if (majorMinor !== 0n) {
                const R = (depth > 6) ? 3 : 2;
                pos.makeNullMove();
                const nullScore = -this.alphaBeta(pos, depth - 1 - R, -beta, -beta + 1, ply + 1, false);
                pos.unmakeNullMove();

                if (this.isStopped) return 0;
                if (nullScore >= beta) return beta;
            }
        }

        const moves = [];
        MoveGen.generateLegalMoves(pos, moves);

        if (moves.length === 0) {
            if (inCheck) return -MATE_SCORE + ply;
            return 0;
        }

        this.orderMoves(pos, moves, ttMove, ply);

        let bestMove = null;
        let bestScore = -INF;
        let movesSearched = 0;

        for (let i = 0; i < moves.length; i++) {
            const m = moves[i];
            pos.makeMove(m);
            movesSearched++;

            let score = 0;

            if (movesSearched > 4 && depth >= 3 && !inCheck && m.captured === NO_PIECE_TYPE && m.promotion === NO_PIECE_TYPE) {
                score = -this.alphaBeta(pos, depth - 2, -alpha - 1, -alpha, ply + 1, true);
                if (score > alpha) {
                    score = -this.alphaBeta(pos, depth - 1, -beta, -alpha, ply + 1, true);
                }
            } else {
                score = -this.alphaBeta(pos, depth - 1, -beta, -alpha, ply + 1, true);
            }

            pos.unmakeMove(m);

            if (this.isStopped) return 0;

            if (score > bestScore) {
                bestScore = score;
                bestMove = m;

                if (score > alpha) {
                    alpha = score;

                    this.pvTable[ply][ply] = m;
                    for (let nextPly = ply + 1; nextPly < this.pvLength[ply + 1]; nextPly++) {
                        this.pvTable[ply][nextPly] = this.pvTable[ply + 1][nextPly];
                    }
                    this.pvLength[ply] = this.pvLength[ply + 1];

                    if (alpha >= beta) {
                        if (m.captured === NO_PIECE_TYPE) {
                            this.killerMoves[ply][1] = this.killerMoves[ply][0];
                            this.killerMoves[ply][0] = m;

                            const c = pos.activeColor;
                            this.historyTable[c][m.from][m.to] += depth * depth;
                        }
                        break;
                    }
                }
            }
        }

        let flag = TT_EXACT;
        if (bestScore <= origAlpha) flag = TT_UPPERBOUND;
        else if (bestScore >= beta) flag = TT_LOWERBOUND;

        let adjustedScore = bestScore;
        if (adjustedScore > MATE_THRESHOLD) adjustedScore += ply;
        else if (adjustedScore < -MATE_THRESHOLD) adjustedScore -= ply;

        if (this.tt.size > 200000) this.tt.clear();
        this.tt.set(key, {
            depth,
            score: adjustedScore,
            flag,
            bestMove
        });

        return bestScore;
    }

    search(pos, limits, infoCallback) {
        this.isStopped = false;
        this.nodeCount = 0;
        this.startTime = Date.now();

        this.allocatedTimeMs = -1;
        if (limits.timeMs > 0) {
            this.allocatedTimeMs = limits.timeMs;
        } else if (limits.wtime > 0 || limits.btime > 0) {
            const myTime = pos.activeColor === WHITE ? limits.wtime : limits.btime;
            const myInc = pos.activeColor === WHITE ? (limits.winc || 0) : (limits.binc || 0);
            this.allocatedTimeMs = Math.floor(myTime / 25) + Math.floor(myInc / 2);
            if (this.allocatedTimeMs > myTime - 50) {
                this.allocatedTimeMs = Math.max(10, myTime - 50);
            }
        }

        let bestMove = null;
        let maxDepth = limits.depth || 64;

        if (maxDepth >= 64 || maxDepth <= 0) {
            const phase = pos.getGamePhase();
            if (phase >= 20 || pos.fullmoveNumber <= 10) {
                maxDepth = 10;
            } else if (phase >= 8) {
                maxDepth = 12;
            } else {
                maxDepth = 16;
            }
        } else {
            maxDepth = Math.min(maxDepth, 64);
        }

        for (let depth = 1; depth <= maxDepth; depth++) {
            const score = this.alphaBeta(pos, depth, -INF, INF, 0, true);

            if (this.isStopped && depth > 1) {
                break;
            }

            if (this.pvLength[0] > 0) {
                bestMove = this.pvTable[0][0];
            }

            const elapsed = Date.now() - this.startTime;
            const nps = elapsed > 0 ? Math.floor((this.nodeCount * 1000) / elapsed) : 0;

            const pv = [];
            for (let i = 0; i < this.pvLength[0]; i++) {
                if (this.pvTable[0][i]) pv.push(this.pvTable[0][i]);
            }

            if (infoCallback) {
                infoCallback({
                    depth,
                    score,
                    nodes: this.nodeCount,
                    timeMs: elapsed,
                    nps,
                    pvLine: pv
                });
            }

            if (score > MATE_THRESHOLD || score < -MATE_THRESHOLD) {
                break;
            }

            if (this.allocatedTimeMs > 0 && elapsed > (this.allocatedTimeMs / 2)) {
                break;
            }
        }

        if (!bestMove) {
            const legals = [];
            MoveGen.generateLegalMoves(pos, legals);
            if (legals.length > 0) bestMove = legals[0];
        }

        return bestMove;
    }

    stop() {
        this.isStopped = true;
    }
}
