#pragma once

#include "types.h"
#include "position.h"
#include "search.h"
#include <string>
#include <sstream>

namespace chess {

class UCI {
public:
    UCI();
    void loop();
    void handleCommand(const std::string& line);

private:
    void handlePosition(std::istringstream& ss);
    void handleGo(std::istringstream& ss);
    void handleSetOption(std::istringstream& ss);

    Position position;
    Searcher searcher;
};

} // namespace chess
