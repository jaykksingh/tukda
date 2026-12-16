# Design

## Who it is for

Children aged 4 to 10, on a tablet or a laptop, with a parent nearby. The
youngest cannot read, so every action has a picture and the board explains
itself: a piece snaps in where it fits and goes back to the shelf where it
does not. Words are in English and Hindi, for older children and parents.

## The board and the pieces

- The **board** is light wood with a sunken, darker tray. The tray's top and
  left walls cast a shadow inside, as in a real wooden tray.
- The **shelf** sits beside the board in landscape and below it in portrait.
  It holds the pieces that are not on the board, laid out in rows that reflow
  as pieces come and go.
- The **pieces** are painted wood. Each shape always has the same paint colour
  (for example: bars blue, squares green, T yellow, L purple, zigzag red), as
  in the wooden sets. Neighbouring pieces of the same shape get slightly
  different shades.
- A **pegged** piece in a slide puzzle has a round wooden peg drawn on it. It
  can slide but never leaves the board and never turns.

## Actions

| Action | Shelf piece | Free piece on the board | Pegged piece |
|---|---|---|---|
| Drag | carry; drop snaps into the board if it fits, otherwise back to the shelf | slide through free squares, stopping at walls and pieces | slide only |
| Pull off the board | – | lifted, back to the shelf | stays |
| Tap / Turn button | turn a quarter | turn in place if it fits, else a small shake | shake |
| Flip button | mirror | mirror in place if it fits | shake |
| To shelf button | – | back to the shelf | shake |

Keyboard: R turns, F flips, Backspace sends to the shelf, Escape deselects.

Sliding works one square at a time toward the finger, always through free
squares, so a piece never jumps over or through another. A knock sounds when
it is stopped. In slide puzzles, each push that moves a piece is one move.

## Screens

1. **Home:** title blocks, the three modes as large cards, settings.
2. **Puzzle list:** board outline thumbnails, level, stars.
3. **Play:** board, shelf, Turn, Flip, To shelf, Hint (disabled until the
   engine exists), the move counter and target for slide puzzles, restart.
4. **Win:** "Shabash!", stars (always 3 for trays and pictures; for slide
   puzzles 3 at or under the target, 2 up to twice the target, else 1),
   confetti, next puzzle.
5. **Settings:** sound on or off, English or Hindi, clear stars.

## Planned, needing the engine

- **Hint:** one piece and where it goes, starting from the pieces the child has
  already placed.
- **Stuck warning:** when the remaining pieces can no longer fill the remaining
  gaps, say so at once and show why (a gap too small for any piece left, or a
  colour count that cannot balance).
- **Make your own:** draw a shape, pick pieces, and learn at once whether it
  can be filled.
- **Generated levels** with exactly one solution and a measured difficulty,
  and slide targets computed as the true fewest moves.
