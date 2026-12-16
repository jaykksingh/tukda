# Tukda

**Tukda** (टुकड़ा, "piece") is a wooden block puzzle game for children aged
4 to 10. There is a wooden board with a sunken tray, and a shelf of painted
wooden pieces of different shapes: bars, L and T shapes, zigzags, squares,
small blocks and five-square pieces. The child fits every piece into the board
until no gap is left, as with the wooden block toys many children play with.

- **Trays:** fill the whole rectangular tray.
- **Pictures:** fill a picture outline: a house, a boat, a rocket, a fish, a
  tree.
- **Slide puzzles:** the board starts nearly full with pegged pieces that
  cannot be lifted out. Push them around to make room for the pieces on the
  shelf, in as few moves as you can.

![Home](docs/screenshots/home.png)

## Status

**A playable UI prototype on sample puzzles.** The game screens are built and
run in the browser against a small local Rust server. The puzzle engine is not
built yet. That engine answers whether a board can be filled, whether a
position can still be finished, what a good hint is, and how many moves a
slide puzzle needs. See [docs/ROADMAP.md](docs/ROADMAP.md).

What works today:

- **Home, puzzle lists, play, win and settings screens**, in English and Hindi.
- **The wooden board and shelf**, drawn on a Canvas 2D with procedural wood
  grain, bevels and shadows. No image files are used.
- **Placing:** drag a piece from the shelf. It snaps into the board only where
  it fits, otherwise it goes back to the shelf.
- **Turning and flipping:** tap a piece, or use the Turn and Flip buttons. A
  piece on the board turns only if the turned piece fits there.
- **Sliding:** push a piece on the board. It moves one square at a time
  through free squares and stops against the wall or another piece, like wood
  in a tray. Pull a free piece off the board to put it back on the shelf.
- **Slide puzzles:** pegged pieces (with a dot) can only slide. A move counter
  and a target number of moves, with stars on the win screen.
- **Sounds** (a wooden "tok" when a piece lands, a knock when it hits a wall)
  made with Web Audio. No sound files are used.
- **13 sample puzzles** in a small text format ([docs/FORMAT.md](docs/FORMAT.md)):
  4 trays, 5 pictures and 4 slide puzzles.
- **A JSON API** for the puzzles, served by a standard-library HTTP server
  bound to `127.0.0.1`.

What is not there yet: the Hint button is shown but disabled. The game does
not warn when a position can no longer be finished. The slide targets are
stored in the puzzle files, not computed. There is no puzzle generator. All of
these need the engine.

## Run (offline)

Needs only a Rust toolchain (1.75 or later). There are no outside crates and
no npm packages, and the browser client has no build step.

```sh
cargo run --release --bin tukda -- serve
# Tukda running at http://127.0.0.1:8090/ (13 puzzles)
```

Open http://127.0.0.1:8090/ in a browser. Options: `--port N`, `--web DIR`,
`--puzzles DIR`.

```sh
cargo run --release --bin tukda -- check   # check every puzzle file
```

## Tests

```sh
cargo test                                  # 29 Rust tests
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
```

The UI check drives the real game in headless Chrome with real pointer events,
through the Chrome DevTools Protocol. It needs Node 22 or later (with built-in
WebSocket) and Chrome or Chromium; no npm packages are used. Start the server,
then:

```sh
node tools/ui-check.mjs --port 8090 [--shots out/shots]
```

It checks placing, dropping on a taken spot, turning and flipping, sliding
until a wall or a piece stops it, pegged pieces, pulling a piece off the board,
the move counter, the win screen and stars, finishing a picture by hand, and
the Hindi titles (22 checks).

## Layout

```
crates/tk-model    pieces and shapes (8 turns and flips, names, colours),
                   the puzzle file format and its checks, JSON output
crates/tk-server   the `tukda` command: local HTTP server and puzzle check
web/               browser client: plain HTML, CSS and JavaScript modules
puzzles/           sample puzzle files
tools/ui-check.mjs real-pointer UI check in headless Chrome
testdata/          published polyomino and pentomino counts (with sources)
                   that the planned engine must match
docs/              design, file format, roadmap, screenshots
```

## Screenshots

| | |
|---|---|
| ![Picture puzzle](docs/screenshots/play-picture.png) | ![Slide puzzle](docs/screenshots/play-slide.png) |
| ![Win](docs/screenshots/win.png) | ![Hindi](docs/screenshots/play-hindi.png) |

Portrait (tablet): [play-tray-portrait.png](docs/screenshots/play-tray-portrait.png).
Puzzle list: [levels-slide.png](docs/screenshots/levels-slide.png).

## Licence

MIT. Copyright (c) 2026 Jay Kishore Singh. All puzzles, shapes, colours,
drawings and sounds are made by the code and files in this repository.
