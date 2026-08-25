export const WHITE = 0;
export const BLACK = 1;
export const NO_COLOR = 3;

export const PAWN = 0;
export const KNIGHT = 1;
export const BISHOP = 2;
export const ROOK = 3;
export const QUEEN = 4;
export const KING = 5;
export const NO_PIECE_TYPE = 7;

export const W_PAWN = 0, W_KNIGHT = 1, W_BISHOP = 2, W_ROOK = 3, W_QUEEN = 4, W_KING = 5;
export const B_PAWN = 6, B_KNIGHT = 7, B_BISHOP = 8, B_ROOK = 9, B_QUEEN = 10, B_KING = 11;
export const NO_PIECE = 12;
export const PIECE_NB = 12;
export const SQUARE_NB = 64;

export const FLAG_NORMAL = 0;
export const FLAG_PROMOTION = 1;
export const FLAG_EN_PASSANT = 2;
export const FLAG_CASTLE = 3;

export const NO_CASTLING = 0;
export const WHITE_OO = 1;
export const WHITE_OOO = 2;
export const BLACK_OO = 4;
export const BLACK_OOO = 8;
export const WHITE_CASTLING = WHITE_OO | WHITE_OOO;
export const BLACK_CASTLING = BLACK_OO | BLACK_OOO;
export const ALL_CASTLING = WHITE_CASTLING | BLACK_CASTLING;

export function makePiece(color, pieceType) {
    return (color * 6) + pieceType;
}

export function pieceType(p) {
    return p % 6;
}

export function pieceColor(p) {
    return Math.floor(p / 6);
}

export function makeSquare(file, rank) {
    return (rank << 3) | file;
}

export function squareFile(sq) {
    return sq & 7;
}

export function squareRank(sq) {
    return sq >> 3;
}

export function squareToString(sq) {
    if (sq < 0 || sq > 63) return "-";
    const fileChar = String.fromCharCode('a'.charCodeAt(0) + squareFile(sq));
    const rankChar = String.fromCharCode('1'.charCodeAt(0) + squareRank(sq));
    return fileChar + rankChar;
}

export function stringToSquare(str) {
    if (!str || str.length < 2) return -1;
    const file = str.charCodeAt(0) - 'a'.charCodeAt(0);
    const rank = str.charCodeAt(1) - '1'.charCodeAt(0);
    if (file < 0 || file > 7 || rank < 0 || rank > 7) return -1;
    return makeSquare(file, rank);
}

export function createMove(from, to, pt, captured = NO_PIECE_TYPE, promo = NO_PIECE_TYPE, flag = FLAG_NORMAL) {
    return {
        from,
        to,
        piece: pt,
        captured,
        promotion: promo,
        flag
    };
}

export function moveToUci(m) {
    if (!m) return "0000";
    let s = squareToString(m.from) + squareToString(m.to);
    if (m.flag === FLAG_PROMOTION) {
        if (m.promotion === QUEEN) s += 'q';
        else if (m.promotion === ROOK) s += 'r';
        else if (m.promotion === BISHOP) s += 'b';
        else if (m.promotion === KNIGHT) s += 'n';
    }
    return s;
}

export const INF = 1000000;
export const MATE_SCORE = 30000;
export const MATE_THRESHOLD = 29000;
