#include "uci.h"
#include "movegen.h"
#include "evaluate.h"
#include <iostream>
#include <vector>

namespace chess {

static Move parseUciMove(Position& pos, const std::string& moveStr) {
    if (moveStr.length() < 4) return MOVE_NONE;

    Square from = stringToSquare(moveStr.substr(0, 2));
    Square to = stringToSquare(moveStr.substr(2, 2));

    PieceType promo = NO_PIECE_TYPE;
    if (moveStr.length() == 5) {
        switch (moveStr[4]) {
            case 'q': promo = QUEEN; break;
            case 'r': promo = ROOK; break;
            case 'b': promo = BISHOP; break;
            case 'n': promo = KNIGHT; break;
            default: break;
        }
    }

    std::vector<Move> legalMoves;
    MoveGen::generateLegalMoves(pos, legalMoves);

    for (const auto& m : legalMoves) {
        if (m.from() == from && m.to() == to) {
            if (m.isPromotion()) {
                if (m.promotion() == promo) return m;
            } else {
                return m;
            }
        }
    }

    return MOVE_NONE;
}

UCI::UCI() {
    bb::initBitboards();
    zobrist::initZobrist();
    position.setStartingPosition();
}

void UCI::handlePosition(std::istringstream& ss) {
    std::string token;
    ss >> token;

    if (token == "startpos") {
        position.setStartingPosition();
        ss >> token; // Might be "moves"
    } else if (token == "fen") {
        std::string fenStr = "";
        while (ss >> token && token != "moves") {
            if (!fenStr.empty()) fenStr += " ";
            fenStr += token;
        }
        position.setFen(fenStr);
    }

    if (token == "moves") {
        std::string moveStr;
        while (ss >> moveStr) {
            Move m = parseUciMove(position, moveStr);
            if (!m.isNull()) {
                position.makeMove(m);
            }
        }
    }
}

void UCI::handleGo(std::istringstream& ss) {
    SearchLimits limits;
    std::string token;

    while (ss >> token) {
        if (token == "depth") {
            ss >> limits.depth;
        } else if (token == "movetime") {
            ss >> limits.timeMs;
        } else if (token == "wtime") {
            ss >> limits.wtime;
        } else if (token == "btime") {
            ss >> limits.btime;
        } else if (token == "winc") {
            ss >> limits.winc;
        } else if (token == "binc") {
            ss >> limits.binc;
        } else if (token == "infinite") {
            limits.infinite = true;
        } else if (token == "perft") {
            int depth = 1;
            ss >> depth;
            auto start = std::chrono::steady_clock::now();
            uint64_t nodes = MoveGen::perft(position, depth);
            auto elapsed = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - start).count();
            std::cout << "\nNodes searched: " << nodes << " in " << elapsed << " ms\n";
            return;
        }
    }

    Move best = searcher.search(position, limits, [](const SearchInfo& info) {
        std::cout << "info depth " << info.depth
                  << " score cp " << info.score
                  << " nodes " << info.nodes
                  << " nps " << info.nps
                  << " time " << info.timeMs
                  << " pv";
        for (const auto& m : info.pvLine) {
            std::cout << " " << moveToUci(m);
        }
        std::cout << "\n" << std::flush;
    });

    std::cout << "bestmove " << moveToUci(best) << "\n" << std::flush;
}

void UCI::handleSetOption(std::istringstream& ss) {
    std::string token, name, val;
    ss >> token; // "name"
    if (token == "name") {
        ss >> name;
        ss >> token; // "value"
        if (token == "value") {
            ss >> val;
            if (name == "Hash" || name == "hash") {
                try {
                    size_t mb = std::stoul(val);
                    searcher.setTTSize(mb);
                } catch (...) {}
            }
        }
    }
}

void UCI::handleCommand(const std::string& line) {
    std::istringstream ss(line);
    std::string cmd;
    if (!(ss >> cmd)) return;

    if (cmd == "uci") {
        std::cout << "id name Sovereign C++ Chess Engine\n";
        std::cout << "id author Sovereign\n";
        std::cout << "option name Hash type spin default 32 min 1 max 1024\n";
        std::cout << "uciok\n" << std::flush;
    } else if (cmd == "isready") {
        std::cout << "readyok\n" << std::flush;
    } else if (cmd == "ucinewgame") {
        searcher.clearHistory();
        position.setStartingPosition();
    } else if (cmd == "position") {
        handlePosition(ss);
    } else if (cmd == "go") {
        handleGo(ss);
    } else if (cmd == "stop") {
        searcher.stop();
    } else if (cmd == "setoption") {
        handleSetOption(ss);
    } else if (cmd == "eval") {
        int ev = Evaluator::evaluate(position);
        std::cout << "Evaluation: " << ev << " cp (" << (ev / 100.0) << " pawns)\n";
    } else if (cmd == "help") {
        std::cout << "\nAvailable Commands:\n"
                  << "  uci                  - Start UCI protocol handshake\n"
                  << "  isready              - Check engine readiness\n"
                  << "  ucinewgame           - Reset game history and transposition table\n"
                  << "  position startpos    - Set standard starting position\n"
                  << "  position fen <FEN>   - Set custom position via FEN string\n"
                  << "  go depth <D>         - Search current position to specified depth\n"
                  << "  go movetime <ms>     - Search position for specified milliseconds\n"
                  << "  go perft <D>         - Run perft move generation benchmark to depth D\n"
                  << "  eval                 - Print static evaluation breakdown\n"
                  << "  d                    - Display current ASCII board\n"
                  << "  quit                 - Exit engine\n\n" << std::flush;
    } else if (cmd == "d" || cmd == "print") {
        position.print();
    }
}

void UCI::loop() {
    std::string line;
    while (std::getline(std::cin, line)) {
        if (line == "quit") break;
        handleCommand(line);
    }
}

} // namespace chess
