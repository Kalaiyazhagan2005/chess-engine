import {
    WHITE, BLACK, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING,
    FLAG_CASTLE, FLAG_PROMOTION, FLAG_EN_PASSANT,
    squareToString, squareFile, squareRank, pieceType
} from '../engine-js/types.js';
import { MoveGen } from '../engine-js/movegen.js';

export function moveToSan(posBefore, move, posAfter) {
    if (move.flag === FLAG_CASTLE) {
        if (move.to === 6 || move.to === 62) return "O-O";
        if (move.to === 2 || move.to === 58) return "O-O-O";
    }

    const pt = move.piece;
    const from = move.from;
    const to = move.to;
    const isCapture = move.captured !== 7 || move.flag === FLAG_EN_PASSANT;
    const toSqStr = squareToString(to);
    const pieceChars = ["", "N", "B", "R", "Q", "K"];

    let san = "";

    if (pt === PAWN) {
        if (isCapture) {
            san += String.fromCharCode('a'.charCodeAt(0) + squareFile(from)) + "x" + toSqStr;
        } else {
            san += toSqStr;
        }
        if (move.flag === FLAG_PROMOTION) {
            san += "=" + pieceChars[move.promotion];
        }
    } else {
        san += pieceChars[pt];

        // Disambiguation check
        const legals = [];
        MoveGen.generateLegalMoves(posBefore, legals);
        const candidates = legals.filter(m => m.piece === pt && m.to === to && m.from !== from);

        if (candidates.length > 0) {
            const sameFile = candidates.some(m => squareFile(m.from) === squareFile(from));
            const sameRank = candidates.some(m => squareRank(m.from) === squareRank(from));

            if (!sameFile) {
                san += String.fromCharCode('a'.charCodeAt(0) + squareFile(from));
            } else if (!sameRank) {
                san += String.fromCharCode('1'.charCodeAt(0) + squareRank(from));
            } else {
                san += squareToString(from);
            }
        }

        if (isCapture) {
            san += "x";
        }
        san += toSqStr;
    }

    // Check & Checkmate suffixes
    if (posAfter) {
        const legalsAfter = [];
        MoveGen.generateLegalMoves(posAfter, legalsAfter);
        if (posAfter.inCheck()) {
            if (legalsAfter.length === 0) {
                san += "#";
            } else {
                san += "+";
            }
        }
    }

    return san;
}

export function exportPgn(gameHistory, headers = {}) {
    const defaultHeaders = {
        Event: "Casual Game",
        Site: "Sovereign Chess",
        Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
        Round: "1",
        White: "Player 1",
        Black: "Sovereign Engine",
        Result: "*"
    };

    const finalHeaders = { ...defaultHeaders, ...headers };
    let pgn = "";

    for (const [key, val] of Object.entries(finalHeaders)) {
        pgn += `[${key} "${val}"]\n`;
    }
    pgn += "\n";

    let line = "";
    for (let i = 0; i < gameHistory.length; i++) {
        const item = gameHistory[i];
        const moveNum = Math.floor(i / 2) + 1;

        let moveText = "";
        if (i % 2 === 0) {
            moveText += `${moveNum}. ${item.san} `;
        } else {
            moveText += `${item.san} `;
        }

        if (line.length + moveText.length > 78) {
            pgn += line.trim() + "\n";
            line = moveText;
        } else {
            line += moveText;
        }
    }

    if (line.trim().length > 0) {
        pgn += line.trim() + ` ${finalHeaders.Result}\n`;
    } else {
        pgn += `${finalHeaders.Result}\n`;
    }

    return pgn;
}
