# Roadmap

## What exists now

A playable UI prototype on 13 sample puzzles (see the README):

- the home, puzzle list, play, win and settings screens, in English and Hindi;
- a wooden board and shelf drawn on Canvas 2D, with placing, turning,
  flipping, sliding through free squares, pegged pieces in slide puzzles, a
  move counter, stars and sounds;
- the puzzle file format and its consistency checks (`tukda check`);
- a standard-library HTTP server with a JSON API;
- 29 Rust tests and a 22-check real-pointer UI check in headless Chrome.

There is no puzzle engine yet. The game only tests whether a piece fits where
it is dropped and whether the board is full. The Hint button is disabled,
there is no stuck warning, slide targets are stored in the files, and there is
no generator.

## Next phase: the puzzle engine, proved correct and fast

One 8-hour session. A Rust engine with no outside crates that answers every
question the game will ask. It is checked against published numbers, a
separate Python reference (standard library only) and a second solver. The
game screens are not changed in this phase.

- **Geometry and enumeration:** canonical forms and Redelmeier enumeration of
  polyominoes. Counts must equal OEIS A001168 up to size 16, and A000105 and
  A000988 up to size 12.
- **Two exact-cover solvers that share no search code:** Dancing Links and a
  bitboard solver for boards up to 256 cells. Both must find the classic
  pentomino tilings: 6x10 2,339, 5x12 1,010, 4x15 368, 3x20 2, and 8x8 minus
  the centre 2x2 65. They must agree on 100,000 random boards, and match the
  Python reference exactly on 10,000 small ones.
- **Live answers:** "can this position still be finished", with reasons a child
  can see, and hints that keep the child's own pieces. On 1,000,000 positions:
  0 false "stuck" answers, 0 hints leading to a dead end, and 99 percent of
  answers under 16 ms.
- **Slide engine:** where a pushed piece stops, and the fewest moves for slide
  puzzles (A*). These must agree with a breadth-first reference on 10,000 small
  puzzles, and every move must be replayed and checked.
- **Generator:** 10,000 seeded puzzles in 10 levels, each with exactly one
  solution, and a difficulty score from the search that rises with the level.
- **Parallel search:** identical results with 1, 2 and 4 threads.

Everything runs offline. The published counts are already in the repository,
with their sources: [testdata/published-counts.txt](../testdata/published-counts.txt).
