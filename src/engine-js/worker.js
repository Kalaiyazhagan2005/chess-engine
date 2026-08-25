import { Position } from './position.js';
import { Searcher } from './search.js';
import { moveToUci, stringToSquare, QUEEN, ROOK, BISHOP, KNIGHT, NO_PIECE_TYPE } from './types.js';
import { MoveGen } from './movegen.js';

const pos = new Position();
const searcher = new Searcher();

function parseUciMove(position, moveStr) {
    if (!moveStr || moveStr.length < 4) return null;
    const from = stringToSquare(moveStr.substring(0, 2));
    const to = stringToSquare(moveStr.substring(2, 4));

    let promo = NO_PIECE_TYPE;
    if (moveStr.length === 5) {
        switch (moveStr[4]) {
            case 'q': promo = QUEEN; break;
            case 'r': promo = ROOK; break;
            case 'b': promo = BISHOP; break;
            case 'n': promo = KNIGHT; break;
        }
    }

    const legals = [];
    MoveGen.generateLegalMoves(position, legals);

    for (const m of legals) {
        if (m.from === from && m.to === to) {
            if (m.promotion !== NO_PIECE_TYPE) {
                if (m.promotion === promo) return m;
            } else {
                return m;
            }
        }
    }
    return null;
}

self.onmessage = function(e) {
    const { type, payload } = e.data;

    if (type === 'setPosition') {
        const { fen, moves } = payload;
        if (fen) {
            pos.setFen(fen);
        } else {
            pos.setStartingPosition();
        }
        if (moves && moves.length > 0) {
            for (const moveStr of moves) {
                const m = parseUciMove(pos, moveStr);
                if (m) pos.makeMove(m);
            }
        }
    } else if (type === 'go') {
        const limits = payload || { depth: 6 };
        const bestMove = searcher.search(pos, limits, (info) => {
            self.postMessage({
                type: 'info',
                payload: {
                    depth: info.depth,
                    score: info.score,
                    nodes: info.nodes,
                    timeMs: info.timeMs,
                    nps: info.nps,
                    pv: info.pvLine.map(m => moveToUci(m)).join(' ')
                }
            });
        });

        self.postMessage({
            type: 'bestmove',
            payload: {
                move: moveToUci(bestMove),
                fen: pos.getFen()
            }
        });
    } else if (type === 'stop') {
        searcher.stop();
    } else if (type === 'newgame') {
        searcher.clearHistory();
        pos.setStartingPosition();
    }
};
