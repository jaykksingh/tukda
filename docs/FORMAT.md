# Puzzle file format

One puzzle per `.txt` file in `puzzles/`. Lines starting with `#` are
comments.

```
id = slide-04
mode = slide          # tray, picture or slide
level = 5             # 1 to 10
title = Busy tray
title_hi = भरी ट्रे
par = 5               # slide puzzles only: the target number of moves

solution
AAAAB
CCDDB
CEEDB
CCEFF
end

start                 # slide puzzles only
-AAAA
-DD-B
EED-B
-EFFB
end
```

## The solution grid

- `.` is outside the board. Any letter or digit is a board cell, labelled by
  the piece that fills it in one known solution.
- The pieces are read from this grid. Each letter must form one connected
  shape of 1 to 6 cells.
- A tray must be a full rectangle. A picture can have any outline, including
  holes, such as the door of the house.

## The start grid (slide puzzles)

- The same size as the solution grid, with `.` in the same places.
- `-` is an empty board cell. A letter places that piece on the board at the
  start. It must have the same shape and the same turn as in the solution,
  because pegged pieces slide but never turn.
- Pieces that are not in the start grid wait on the shelf. A slide puzzle needs
  at least one piece on the board and one on the shelf.

## What `tukda check` checks

The file is well formed: known fields only, a valid id, mode and level, both
titles, `par` only for slide puzzles, rectangular grids, connected pieces,
matching start pieces, no overlaps, and no id used twice.

It does **not** check that the solution is the only one, that a slide puzzle's
`par` is the true fewest number of moves, or how hard a puzzle is. Those need
the puzzle engine (see ROADMAP.md).

## What the game receives

`GET /api/puzzles/{id}` gives the board as rows of `#` and `.`, and the
pieces. A shelf piece comes in its canonical turn, so the file's solution is
not sent to the player. A pegged piece comes with its start position. Each
piece also has a name (for example `T`, `L5`, `domino`) and a paint colour
chosen by its shape. `GET /api/puzzles/{id}/answer` gives the solution stored
in the file; the game uses it only for demo positions (`#/play/{id}?demo=N`).
