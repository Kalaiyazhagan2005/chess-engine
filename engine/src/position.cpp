#include "position.h"
#include <iostream>
#include <sstream>
#include <cctype>

namespace chess {

static const std::string STARTING_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

Position::Position() {
    bb::initBitboards();
    zobrist::initZobrist();
    clear();
    setStartingPosition();
}

void Position::clear() {
    for (int i = 0; i < PIECE_NB; ++i) pieceBb[i] = 0;
    colors[WHITE] = 0;
    colors[BLACK] = 0;
    for (int i = 0; i < SQUARE_NB; ++i) board[i] = NO_PIECE;

    activeColor = WHITE;
    currentState.castlingRights = NO_CASTLING;
    currentState.epSquare = SQ_NONE;
    currentState.halfmoveClock = 0;
    currentState.fullmoveNumber = 1;
    currentState.capturedPiece = NO_PIECE;
    currentState.zobristKey = 0;

    history.clear();
    keyHistory.clear();
}

void Position::putPiece(Square sq, Piece p) {
    pieceBb[p] |= bb::squareBb(sq);
    colors[pieceColor(p)] |= bb::squareBb(sq);
    board[sq] = p;
    currentState.zobristKey ^= zobrist::PieceSquare[p][sq];
}

void Position::removePiece(Square sq) {
    Piece p = board[sq];
    if (p == NO_PIECE) return;
    pieceBb[p] &= ~bb::squareBb(sq);
    colors[pieceColor(p)] &= ~bb::squareBb(sq);
    board[sq] = NO_PIECE;
    currentState.zobristKey ^= zobrist::PieceSquare[p][sq];
}

void Position::movePiece(Square from, Square to) {
    Piece p = board[from];
    Bitboard fromTo = bb::squareBb(from) | bb::squareBb(to);
    pieceBb[p] ^= fromTo;
    colors[pieceColor(p)] ^= fromTo;
    board[from] = NO_PIECE;
    board[to] = p;
    currentState.zobristKey ^= zobrist::PieceSquare[p][from] ^ zobrist::PieceSquare[p][to];
}

uint64_t Position::computeZobrist() const {
    uint64_t key = 0;
    for (int sq = 0; sq < SQUARE_NB; ++sq) {
        Piece p = board[sq];
        if (p != NO_PIECE) {
            key ^= zobrist::PieceSquare[p][sq];
        }
    }
    if (activeColor == BLACK) {
        key ^= zobrist::Side;
    }
    key ^= zobrist::Castling[currentState.castlingRights];
    if (currentState.epSquare != SQ_NONE) {
        key ^= zobrist::EnPassant[squareFile(currentState.epSquare)];
    }
    return key;
}

void Position::setStartingPosition() {
    setFen(STARTING_FEN);
}

bool Position::setFen(const std::string& fen) {
    clear();
    std::istringstream ss(fen);
    std::string piecesStr, colorStr, castlingStr, epStr;
    int halfmove = 0, fullmove = 1;

    if (!(ss >> piecesStr >> colorStr >> castlingStr >> epStr)) {
        return false;
    }
    ss >> halfmove >> fullmove;

    // 1. Pieces
    int rank = 7;
    int file = 0;
    for (char c : piecesStr) {
        if (c == '/') {
            rank--;
            file = 0;
        } else if (std::isdigit(c)) {
            file += c - '0';
        } else {
            Piece p = NO_PIECE;
            switch (c) {
                case 'P': p = W_PAWN; break;
                case 'N': p = W_KNIGHT; break;
                case 'B': p = W_BISHOP; break;
                case 'R': p = W_ROOK; break;
                case 'Q': p = W_QUEEN; break;
                case 'K': p = W_KING; break;
                case 'p': p = B_PAWN; break;
                case 'n': p = B_KNIGHT; break;
                case 'b': p = B_BISHOP; break;
                case 'r': p = B_ROOK; break;
                case 'q': p = B_QUEEN; break;
                case 'k': p = B_KING; break;
                default: return false;
            }
            if (file >= 8 || rank < 0) return false;
            Square sq = makeSquare(file, rank);
            putPiece(sq, p);
            file++;
        }
    }

    // 2. Active Color
    activeColor = (colorStr == "w" || colorStr == "W") ? WHITE : BLACK;

    // 3. Castling
    currentState.castlingRights = NO_CASTLING;
    if (castlingStr != "-") {
        for (char c : castlingStr) {
            if (c == 'K') currentState.castlingRights |= WHITE_OO;
            else if (c == 'Q') currentState.castlingRights |= WHITE_OOO;
            else if (c == 'k') currentState.castlingRights |= BLACK_OO;
            else if (c == 'q') currentState.castlingRights |= BLACK_OOO;
        }
    }

    // 4. En Passant
    if (epStr != "-") {
        currentState.epSquare = stringToSquare(epStr);
    } else {
        currentState.epSquare = SQ_NONE;
    }

    // 5. Clocks
    currentState.halfmoveClock = static_cast<uint8_t>(halfmove);
    currentState.fullmoveNumber = static_cast<uint16_t>(fullmove > 0 ? fullmove : 1);
    currentState.capturedPiece = NO_PIECE;
    currentState.zobristKey = computeZobrist();

    keyHistory.push_back(currentState.zobristKey);
    return true;
}

std::string Position::getFen() const {
    std::ostringstream ss;
    // Pieces
    for (int r = 7; r >= 0; --r) {
        int emptyCount = 0;
        for (int f = 0; f < 8; ++f) {
            Square sq = makeSquare(f, r);
            Piece p = board[sq];
            if (p == NO_PIECE) {
                emptyCount++;
            } else {
                if (emptyCount > 0) {
                    ss << emptyCount;
                    emptyCount = 0;
                }
                const char pieceChars[] = "PNBRQKpnbrqk";
                ss << pieceChars[p];
            }
        }
        if (emptyCount > 0) {
            ss << emptyCount;
        }
        if (r > 0) ss << '/';
    }

    // Active color
    ss << ' ' << (activeColor == WHITE ? 'w' : 'b');

    // Castling
    ss << ' ';
    if (currentState.castlingRights == NO_CASTLING) {
        ss << '-';
    } else {
        if (currentState.castlingRights & WHITE_OO) ss << 'K';
        if (currentState.castlingRights & WHITE_OOO) ss << 'Q';
        if (currentState.castlingRights & BLACK_OO) ss << 'k';
        if (currentState.castlingRights & BLACK_OOO) ss << 'q';
    }

    // En passant
    ss << ' ' << squareToString(currentState.epSquare);

    // Clocks
    ss << ' ' << static_cast<int>(currentState.halfmoveClock);
    ss << ' ' << static_cast<int>(currentState.fullmoveNumber);

    return ss.str();
}

bool Position::isSquareAttacked(Square sq, Color byColor) const {
    // Pawn attacks
    if (bb::PawnAttacks[~byColor][sq] & pieces(byColor, PAWN)) return true;
    // Knight attacks
    if (bb::KnightAttacks[sq] & pieces(byColor, KNIGHT)) return true;
    // King attacks
    if (bb::KingAttacks[sq] & pieces(byColor, KING)) return true;
    // Bishop / Queen
    Bitboard occ = allPieces();
    Bitboard diag = bb::bishopAttacks(sq, occ);
    if (diag & (pieces(byColor, BISHOP) | pieces(byColor, QUEEN))) return true;
    // Rook / Queen
    Bitboard straight = bb::rookAttacks(sq, occ);
    if (straight & (pieces(byColor, ROOK) | pieces(byColor, QUEEN))) return true;

    return false;
}

bool Position::makeMove(const Move& m) {
    history.push_back(currentState);

    Square from = m.from();
    Square to = m.to();
    PieceType pt = m.piece();
    PieceType promo = m.promotion();
    MoveFlag flag = m.flag();

    Color us = activeColor;
    Color them = ~us;
    Piece movedPiece = board[from];
    Piece captured = board[to];

    currentState.capturedPiece = captured;
    currentState.halfmoveClock++;

    // Remove en passant key from current hash if present
    if (currentState.epSquare != SQ_NONE) {
        currentState.zobristKey ^= zobrist::EnPassant[squareFile(currentState.epSquare)];
        currentState.epSquare = SQ_NONE;
    }

    // Remove old castling key
    currentState.zobristKey ^= zobrist::Castling[currentState.castlingRights];

    // Handle captures
    if (captured != NO_PIECE) {
        removePiece(to);
        currentState.halfmoveClock = 0;
    }

    // Handle pawn move
    if (pt == PAWN) {
        currentState.halfmoveClock = 0;
        // Double push -> set en passant
        if (std::abs(to - from) == 16) {
            currentState.epSquare = static_cast<Square>((from + to) / 2);
            currentState.zobristKey ^= zobrist::EnPassant[squareFile(currentState.epSquare)];
        }
    }

    // Move the piece
    movePiece(from, to);

    // En Passant capture execution
    if (flag == FLAG_EN_PASSANT) {
        Square capSq = (us == WHITE) ? static_cast<Square>(to - 8) : static_cast<Square>(to + 8);
        currentState.capturedPiece = board[capSq];
        removePiece(capSq);
    }
    // Promotion
    else if (flag == FLAG_PROMOTION) {
        removePiece(to);
        putPiece(to, makePiece(us, promo));
    }
    // Castling rook move
    else if (flag == FLAG_CASTLE) {
        if (to == G1) { movePiece(H1, F1); }
        else if (to == C1) { movePiece(A1, D1); }
        else if (to == G8) { movePiece(H8, F8); }
        else if (to == C8) { movePiece(A8, D8); }
    }

    // Update castling rights if King or Rook moved
    if (movedPiece == W_KING) currentState.castlingRights &= ~WHITE_CASTLING;
    else if (movedPiece == B_KING) currentState.castlingRights &= ~BLACK_CASTLING;
    else if (from == A1) currentState.castlingRights &= ~WHITE_OOO;
    else if (from == H1) currentState.castlingRights &= ~WHITE_OO;
    else if (from == A8) currentState.castlingRights &= ~BLACK_OOO;
    else if (from == H8) currentState.castlingRights &= ~BLACK_OO;

    // Update castling rights if Rook captured
    if (to == A1) currentState.castlingRights &= ~WHITE_OOO;
    else if (to == H1) currentState.castlingRights &= ~WHITE_OO;
    else if (to == A8) currentState.castlingRights &= ~BLACK_OOO;
    else if (to == H8) currentState.castlingRights &= ~BLACK_OO;

    // Re-apply castling hash
    currentState.zobristKey ^= zobrist::Castling[currentState.castlingRights];

    // Toggle active color
    activeColor = them;
    currentState.zobristKey ^= zobrist::Side;

    if (us == BLACK) {
        currentState.fullmoveNumber++;
    }

    keyHistory.push_back(currentState.zobristKey);

    // Verify move legality (cannot leave king in check)
    if (inCheck(us)) {
        unmakeMove(m);
        return false;
    }

    return true;
}

void Position::unmakeMove(const Move& m) {
    Square from = m.from();
    Square to = m.to();
    MoveFlag flag = m.flag();

    activeColor = ~activeColor;
    Color us = activeColor;

    keyHistory.pop_back();

    // Revert promotion / move
    if (flag == FLAG_PROMOTION) {
        removePiece(to);
        putPiece(from, makePiece(us, PAWN));
    } else {
        movePiece(to, from);
    }

    // Revert capture
    if (currentState.capturedPiece != NO_PIECE) {
        if (flag == FLAG_EN_PASSANT) {
            Square capSq = (us == WHITE) ? static_cast<Square>(to - 8) : static_cast<Square>(to + 8);
            putPiece(capSq, currentState.capturedPiece);
        } else {
            putPiece(to, currentState.capturedPiece);
        }
    }

    // Revert castling rook move
    if (flag == FLAG_CASTLE) {
        if (to == G1) { movePiece(F1, H1); }
        else if (to == C1) { movePiece(D1, A1); }
        else if (to == G8) { movePiece(F8, H8); }
        else if (to == C8) { movePiece(D8, A8); }
    }

    currentState = history.back();
    history.pop_back();
}

void Position::makeNullMove() {
    history.push_back(currentState);

    if (currentState.epSquare != SQ_NONE) {
        currentState.zobristKey ^= zobrist::EnPassant[squareFile(currentState.epSquare)];
        currentState.epSquare = SQ_NONE;
    }

    activeColor = ~activeColor;
    currentState.zobristKey ^= zobrist::Side;
    currentState.halfmoveClock++;

    keyHistory.push_back(currentState.zobristKey);
}

void Position::unmakeNullMove() {
    keyHistory.pop_back();
    activeColor = ~activeColor;
    currentState = history.back();
    history.pop_back();
}

bool Position::isThreefoldRepetition() const {
    int count = 0;
    uint64_t currentKey = currentState.zobristKey;
    for (int i = static_cast<int>(keyHistory.size()) - 1; i >= 0; i -= 2) {
        if (keyHistory[i] == currentKey) {
            count++;
            if (count >= 3) return true;
        }
    }
    return false;
}

bool Position::isInsufficientMaterial() const {
    // If pawns, queens, or rooks exist, not insufficient
    if (pieces(PAWN) || pieces(ROOK) || pieces(QUEEN)) return false;

    int wKnights = bb::popcount(pieces(WHITE, KNIGHT));
    int bKnights = bb::popcount(pieces(BLACK, KNIGHT));
    int wBishops = bb::popcount(pieces(WHITE, BISHOP));
    int bBishops = bb::popcount(pieces(BLACK, BISHOP));

    // King vs King
    if (!wKnights && !bKnights && !wBishops && !bBishops) return true;

    // King + minor vs King
    int wMinors = wKnights + wBishops;
    int bMinors = bKnights + bBishops;
    if (wMinors == 1 && bMinors == 0) return true;
    if (wMinors == 0 && bMinors == 1) return true;

    // King + Bishop vs King + Bishop with same color square bishops
    if (wKnights == 0 && bKnights == 0 && wBishops == 1 && bBishops == 1) {
        Square wBSq = bb::lsb(pieces(WHITE, BISHOP));
        Square bBSq = bb::lsb(pieces(BLACK, BISHOP));
        bool wLight = (squareFile(wBSq) + squareRank(wBSq)) % 2 != 0;
        bool bLight = (squareFile(bBSq) + squareRank(bBSq)) % 2 != 0;
        if (wLight == bLight) return true;
    }

    return false;
}

void Position::print() const {
    const char pieceChars[] = "PNBRQKpnbrqk.";
    std::cout << "\n  +---+---+---+---+---+---+---+---+\n";
    for (int r = 7; r >= 0; --r) {
        std::cout << (r + 1) << " | ";
        for (int f = 0; f < 8; ++f) {
            Square sq = makeSquare(f, r);
            Piece p = board[sq];
            std::cout << pieceChars[p == NO_PIECE ? 12 : p] << " | ";
        }
        std::cout << "\n  +---+---+---+---+---+---+---+---+\n";
    }
    std::cout << "    a   b   c   d   e   f   g   h\n\n";
    std::cout << "FEN: " << getFen() << "\n";
    std::cout << "Side to move: " << (activeColor == WHITE ? "White" : "Black") << "\n";
}

} // namespace chess
