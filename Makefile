CXX = g++
CXXFLAGS = -std=c++20 -O3 -Iengine/include

SRCS = engine/src/bitboard.cpp \
       engine/src/zobrist.cpp \
       engine/src/position.cpp \
       engine/src/movegen.cpp \
       engine/src/evaluate.cpp \
       engine/src/search.cpp \
       engine/src/uci.cpp \
       engine/src/main.cpp

OBJS = $(SRCS:.cpp=.o)
TARGET = sovereign_engine.exe

all: $(TARGET)

$(TARGET): $(OBJS)
	$(CXX) $(CXXFLAGS) $(OBJS) -o $(TARGET)

%.o: %.cpp
	$(CXX) $(CXXFLAGS) -c $< -o $@

clean:
	rm -f $(OBJS) $(TARGET)
