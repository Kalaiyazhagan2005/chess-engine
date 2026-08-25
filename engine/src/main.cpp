#include "uci.h"
#include <iostream>

int main(int argc, char* argv[]) {
    chess::UCI uci;

    if (argc > 1) {
        std::string fullCmd = "";
        for (int i = 1; i < argc; ++i) {
            if (i > 1) fullCmd += " ";
            fullCmd += argv[i];
        }
        uci.handleCommand(fullCmd);
        return 0;
    }

    std::cout << "======================================================\n";
    std::cout << " Sovereign C++ Chess Engine v1.0.0\n";
    std::cout << " Universal Chess Interface (UCI) Protocol\n";
    std::cout << " Type 'help' for commands, 'uci' for protocol, or 'd' for board.\n";
    std::cout << "======================================================\n" << std::flush;

    uci.loop();
    return 0;
}
