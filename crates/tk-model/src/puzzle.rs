//! Puzzle files: parsing, the well-formedness checks, and JSON for the API.
//!
//! A puzzle file holds `key = value` lines and one or two grids (see
//! docs/FORMAT.md). The `solution` grid draws the board with every cell
//! labelled by the piece that fills it in one known solution; the pieces are
//! read from it. A slide puzzle also has a `start` grid with the pieces that
//! begin on the board.
//!
//! The checks here only make sure the file is consistent. Whether a puzzle
//! has other solutions, how hard it is, or the fewest slides that solve it
//! are not computed in this crate.

use std::collections::BTreeMap;
use std::fmt;
use std::path::Path;

use crate::json::{arr, string, Obj};
use crate::shape::{colour_for, Cell, Shape};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Mode {
    /// Fill a rectangular tray.
    Tray,
    /// Fill a picture outline.
    Picture,
    /// Slide the pieces in the board to make room for the shelf pieces.
    Slide,
}

impl Mode {
    pub fn as_str(self) -> &'static str {
        match self {
            Mode::Tray => "tray",
            Mode::Picture => "picture",
            Mode::Slide => "slide",
        }
    }

    pub fn parse(s: &str) -> Option<Mode> {
        match s {
            "tray" => Some(Mode::Tray),
            "picture" => Some(Mode::Picture),
            "slide" => Some(Mode::Slide),
            _ => None,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Piece {
    /// The letter used for this piece in the grids.
    pub key: char,
    /// Cells of the piece where the solution grid places it (board
    /// coordinates).
    pub solution_cells: Vec<Cell>,
    /// For a slide puzzle: the cells where the piece starts, if it starts on
    /// the board. Pieces that start on the board cannot be lifted off it.
    pub start_cells: Option<Vec<Cell>>,
}

impl Piece {
    pub fn shape(&self) -> Shape {
        Shape::new(&self.solution_cells)
    }

    pub fn fixed(&self) -> bool {
        self.start_cells.is_some()
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Puzzle {
    pub id: String,
    pub mode: Mode,
    pub level: u32,
    pub title: String,
    pub title_hi: String,
    /// Target number of moves for a slide puzzle; 0 for other modes.
    pub par: u32,
    pub width: i32,
    pub height: i32,
    /// `board[y][x]` is true for cells the pieces must fill.
    pub board: Vec<Vec<bool>>,
    /// Pieces sorted by key.
    pub pieces: Vec<Piece>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PuzzleError {
    pub line: usize,
    pub message: String,
}

impl fmt::Display for PuzzleError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        if self.line > 0 {
            write!(f, "line {}: {}", self.line, self.message)
        } else {
            write!(f, "{}", self.message)
        }
    }
}

fn err<T>(line: usize, message: impl Into<String>) -> Result<T, PuzzleError> {
    Err(PuzzleError {
        line,
        message: message.into(),
    })
}

/// Reads a grid block until `end`; returns its rows and the next line index.
fn read_grid(
    lines: &[&str],
    mut i: usize,
    name: &str,
) -> Result<(Vec<String>, usize), PuzzleError> {
    let mut rows = Vec::new();
    loop {
        let Some(raw) = lines.get(i) else {
            return err(i, format!("{name} grid has no closing `end`"));
        };
        let row = raw.trim();
        i += 1;
        if row == "end" {
            break;
        }
        if row.is_empty() {
            return err(i, format!("blank line inside the {name} grid"));
        }
        rows.push(row.to_string());
    }
    if rows.is_empty() {
        return err(i, format!("{name} grid is empty"));
    }
    let w = rows[0].chars().count();
    if rows.iter().any(|r| r.chars().count() != w) {
        return err(i, format!("{name} grid rows differ in length"));
    }
    Ok((rows, i))
}

impl Puzzle {
    /// Parses and checks one puzzle file.
    pub fn parse(text: &str) -> Result<Puzzle, PuzzleError> {
        let lines: Vec<&str> = text.lines().collect();
        let mut fields: BTreeMap<String, (String, usize)> = BTreeMap::new();
        let mut solution = None;
        let mut start = None;
        let mut i = 0;
        while i < lines.len() {
            let line = lines[i].trim();
            i += 1;
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            match line {
                "solution" | "start" => {
                    let (rows, next) = read_grid(&lines, i, line)?;
                    let slot = if line == "solution" {
                        &mut solution
                    } else {
                        &mut start
                    };
                    if slot.is_some() {
                        return err(i, format!("second {line} grid"));
                    }
                    *slot = Some(rows);
                    i = next;
                }
                _ => {
                    let Some((k, v)) = line.split_once('=') else {
                        return err(i, format!("expected `key = value`, found {line:?}"));
                    };
                    let k = k.trim().to_string();
                    if fields
                        .insert(k.clone(), (v.trim().to_string(), i))
                        .is_some()
                    {
                        return err(i, format!("`{k}` given twice"));
                    }
                }
            }
        }

        let get = |k: &str| fields.get(k).map(|(v, _)| v.as_str());
        let line_of = |k: &str| fields.get(k).map_or(0, |(_, l)| *l);
        for k in fields.keys() {
            if !["id", "mode", "level", "title", "title_hi", "par"].contains(&k.as_str()) {
                return err(line_of(k), format!("unknown field `{k}`"));
            }
        }
        let Some(id) = get("id") else {
            return err(0, "missing `id`");
        };
        if id.is_empty()
            || !id
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        {
            return err(line_of("id"), "id must use a-z, 0-9 and '-'");
        }
        let mode = match get("mode").map(Mode::parse) {
            Some(Some(m)) => m,
            Some(None) => return err(line_of("mode"), "mode must be tray, picture or slide"),
            None => return err(0, "missing `mode`"),
        };
        let level = match get("level").map(str::parse::<u32>) {
            Some(Ok(l)) if (1..=10).contains(&l) => l,
            Some(_) => return err(line_of("level"), "level must be 1 to 10"),
            None => return err(0, "missing `level`"),
        };
        let title = get("title").unwrap_or("").to_string();
        let title_hi = get("title_hi").unwrap_or("").to_string();
        if title.is_empty() || title_hi.is_empty() {
            return err(0, "both `title` and `title_hi` are needed");
        }
        let par = match (mode, get("par")) {
            (Mode::Slide, Some(p)) => match p.parse::<u32>() {
                Ok(p) if p >= 1 => p,
                _ => {
                    return err(
                        line_of("par"),
                        "par must be a whole number of moves, 1 or more",
                    )
                }
            },
            (Mode::Slide, None) => return err(0, "a slide puzzle needs `par`"),
            (_, Some(_)) => return err(line_of("par"), "`par` is only for slide puzzles"),
            (_, None) => 0,
        };
        let Some(solution) = solution else {
            return err(0, "missing `solution` grid");
        };
        match (mode, &start) {
            (Mode::Slide, None) => return err(0, "a slide puzzle needs a `start` grid"),
            (Mode::Tray | Mode::Picture, Some(_)) => {
                return err(0, "only slide puzzles have a `start` grid")
            }
            _ => {}
        }

        let height = solution.len() as i32;
        let width = solution[0].chars().count() as i32;
        let mut board = vec![vec![false; width as usize]; height as usize];
        let mut by_key: BTreeMap<char, Vec<Cell>> = BTreeMap::new();
        for (y, row) in solution.iter().enumerate() {
            for (x, ch) in row.chars().enumerate() {
                match ch {
                    '.' => {}
                    c if c.is_ascii_alphanumeric() => {
                        board[y][x] = true;
                        by_key.entry(c).or_default().push((x as i32, y as i32));
                    }
                    c => {
                        return err(
                            0,
                            format!("solution grid: unexpected {c:?} (use '.' or a letter)"),
                        )
                    }
                }
            }
        }
        if by_key.is_empty() {
            return err(0, "the solution grid has no pieces");
        }
        if mode == Mode::Tray && board.iter().flatten().any(|b| !b) {
            return err(0, "a tray must be a full rectangle");
        }

        let mut start_by_key: BTreeMap<char, Vec<Cell>> = BTreeMap::new();
        if let Some(start) = &start {
            if start.len() as i32 != height || start[0].chars().count() as i32 != width {
                return err(0, "start and solution grids differ in size");
            }
            for (y, row) in start.iter().enumerate() {
                for (x, ch) in row.chars().enumerate() {
                    let on_board = board[y][x];
                    match ch {
                        '.' if !on_board => {}
                        '-' if on_board => {}
                        c if c.is_ascii_alphanumeric() && on_board => {
                            start_by_key
                                .entry(c)
                                .or_default()
                                .push((x as i32, y as i32));
                        }
                        _ => {
                            return err(
                                0,
                                format!(
                                    "start grid at ({x}, {y}): {ch:?} does not match the board"
                                ),
                            )
                        }
                    }
                }
            }
            if !start.iter().any(|r| r.contains('-')) {
                return err(0, "a slide puzzle must start with some empty cells");
            }
        }

        let mut pieces = Vec::new();
        for (key, cells) in by_key {
            let shape = Shape::new(&cells);
            if !shape.is_connected() {
                return err(0, format!("piece {key} is not one connected shape"));
            }
            if shape.len() > 6 {
                return err(
                    0,
                    format!("piece {key} has {} cells; at most 6", shape.len()),
                );
            }
            let start_cells = start_by_key.remove(&key);
            if let Some(sc) = &start_cells {
                if Shape::new(sc) != shape {
                    return err(
                        0,
                        format!("piece {key} has a different shape or turn in the start grid"),
                    );
                }
            }
            pieces.push(Piece {
                key,
                solution_cells: cells,
                start_cells,
            });
        }
        if let Some(k) = start_by_key.keys().next() {
            return err(
                0,
                format!("piece {k} is in the start grid but not in the solution"),
            );
        }
        if mode == Mode::Slide {
            if pieces.iter().all(|p| p.fixed()) {
                return err(0, "a slide puzzle needs at least one piece on the shelf");
            }
            if !pieces.iter().any(|p| p.fixed()) {
                return err(0, "a slide puzzle needs pieces on the board");
            }
        }

        Ok(Puzzle {
            id: id.to_string(),
            mode,
            level,
            title,
            title_hi,
            par,
            width,
            height,
            board,
            pieces,
        })
    }

    pub fn board_cells(&self) -> usize {
        self.board.iter().flatten().filter(|b| **b).count()
    }

    fn board_rows(&self) -> Vec<String> {
        self.board
            .iter()
            .map(|r| r.iter().map(|&b| if b { '#' } else { '.' }).collect())
            .collect()
    }

    /// Summary for the puzzle list.
    pub fn summary_json(&self) -> String {
        Obj::new()
            .str("id", &self.id)
            .str("mode", self.mode.as_str())
            .num("level", self.level as i64)
            .str("title", &self.title)
            .str("title_hi", &self.title_hi)
            .num("par", self.par as i64)
            .num("width", self.width as i64)
            .num("height", self.height as i64)
            .raw("board", &arr(self.board_rows().iter().map(|r| string(r))))
            .num("pieces", self.pieces.len() as i64)
            .end()
    }

    /// The puzzle as the game needs it. Shelf pieces are given in their
    /// canonical turn, so the file's solution is not handed to the player.
    pub fn play_json(&self) -> String {
        let cells_json = |cells: &[Cell]| arr(cells.iter().map(|(x, y)| format!("[{x},{y}]")));
        let pieces = self.pieces.iter().map(|p| {
            let shape = p.shape();
            let o = Obj::new()
                .str("key", &p.key.to_string())
                .str("name", shape.name().unwrap_or(""))
                .str("colour", colour_for(&shape))
                .bool("fixed", p.fixed());
            match &p.start_cells {
                Some(sc) => {
                    let s = Shape::new(sc);
                    let ox = sc.iter().map(|c| c.0).min().unwrap_or(0);
                    let oy = sc.iter().map(|c| c.1).min().unwrap_or(0);
                    o.raw("cells", &cells_json(s.cells()))
                        .raw("at", &format!("[{ox},{oy}]"))
                        .end()
                }
                None => o
                    .raw("cells", &cells_json(shape.canonical().cells()))
                    .raw("at", "null")
                    .end(),
            }
        });
        Obj::new()
            .str("id", &self.id)
            .str("mode", self.mode.as_str())
            .num("level", self.level as i64)
            .str("title", &self.title)
            .str("title_hi", &self.title_hi)
            .num("par", self.par as i64)
            .num("width", self.width as i64)
            .num("height", self.height as i64)
            .raw("board", &arr(self.board_rows().iter().map(|r| string(r))))
            .raw("pieces", &arr(pieces))
            .end()
    }
}

impl Puzzle {
    /// The solution stored in the file, in board coordinates. The game uses
    /// it only for demo positions (`?demo=N`, used for screenshots); it is
    /// one known solution, not the output of a solver.
    pub fn answer_json(&self) -> String {
        let pieces = self.pieces.iter().map(|p| {
            Obj::new()
                .str("key", &p.key.to_string())
                .raw(
                    "cells",
                    &arr(p.solution_cells.iter().map(|(x, y)| format!("[{x},{y}]"))),
                )
                .end()
        });
        Obj::new()
            .str("id", &self.id)
            .raw("pieces", &arr(pieces))
            .end()
    }
}

/// Loads every `*.txt` puzzle in a folder, sorted by mode, level and id.
/// Fails on the first bad file or on a repeated id.
pub fn load_dir(dir: &Path) -> Result<Vec<Puzzle>, String> {
    let entries = std::fs::read_dir(dir).map_err(|e| format!("{}: {e}", dir.display()))?;
    let mut paths: Vec<_> = entries
        .filter_map(|e| e.ok().map(|e| e.path()))
        .filter(|p| p.extension().is_some_and(|x| x == "txt"))
        .collect();
    paths.sort();
    let mut out: Vec<Puzzle> = Vec::new();
    for p in paths {
        let text = std::fs::read_to_string(&p).map_err(|e| format!("{}: {e}", p.display()))?;
        let puzzle = Puzzle::parse(&text).map_err(|e| format!("{}: {e}", p.display()))?;
        if out.iter().any(|q| q.id == puzzle.id) {
            return Err(format!("{}: id {} is used twice", p.display(), puzzle.id));
        }
        out.push(puzzle);
    }
    out.sort_by(|a, b| (a.mode, a.level, &a.id).cmp(&(b.mode, b.level, &b.id)));
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    const TRAY: &str = "# a test tray
id = t-1
mode = tray
level = 1
title = Test
title_hi = परीक्षा
solution
AABB
ACDB
ACDB
CCDD
end
";

    const SLIDE: &str = "id = s-1
mode = slide
level = 1
title = Push
title_hi = धक्का
par = 1
solution
AABB
CCCC
end
start
-AA-
CCCC
end
";

    #[test]
    fn parses_a_tray() {
        let p = Puzzle::parse(TRAY).unwrap();
        assert_eq!((p.width, p.height, p.board_cells()), (4, 4, 16));
        assert_eq!(p.pieces.len(), 4);
        assert!(p.pieces.iter().all(|pc| pc.shape().name() == Some("L")));
        assert!(p.pieces.iter().all(|pc| !pc.fixed()));
    }

    #[test]
    fn parses_a_slide_puzzle() {
        let p = Puzzle::parse(SLIDE).unwrap();
        assert_eq!(p.par, 1);
        let fixed: Vec<char> = p
            .pieces
            .iter()
            .filter(|x| x.fixed())
            .map(|x| x.key)
            .collect();
        assert_eq!(fixed, vec!['A', 'C']);
        let json = p.play_json();
        assert!(json.contains(r##""key":"A","name":"domino","colour":"#f6f1e7","fixed":true,"cells":[[0,0],[1,0]],"at":[1,0]"##), "{json}");
        assert!(json.contains(r##""key":"B","name":"domino","colour":"#f6f1e7","fixed":false,"cells":[[0,0],[0,1]],"at":null"##), "{json}");
    }

    #[test]
    fn shelf_pieces_do_not_reveal_their_turn() {
        let p = Puzzle::parse(TRAY).unwrap();
        let json = p.play_json();
        let canon = Shape::new(&[(0, 0), (0, 1), (0, 2), (1, 2)]).canonical();
        let cells: String = canon
            .cells()
            .iter()
            .map(|(x, y)| format!("[{x},{y}]"))
            .collect::<Vec<_>>()
            .join(",");
        assert_eq!(json.matches(&format!("\"cells\":[{cells}]")).count(), 4);
    }

    fn broken(from: &str, to: &str, base: &str) -> String {
        assert!(base.contains(from), "{from:?}");
        Puzzle::parse(&base.replacen(from, to, 1))
            .unwrap_err()
            .message
    }

    #[test]
    fn rejects_bad_files() {
        assert!(broken("id = t-1", "id = T 1", TRAY).contains("id"));
        assert!(broken("mode = tray", "mode = maze", TRAY).contains("mode"));
        assert!(broken("level = 1", "level = 11", TRAY).contains("level"));
        assert!(broken("title_hi = परीक्षा\n", "", TRAY).contains("title_hi"));
        assert!(broken("CCDD", "CDCD", TRAY).contains("connected"));
        assert!(broken("CCDD", "CCD.", TRAY).contains("full rectangle"));
        assert!(broken("CCDD", "CCDDD", TRAY).contains("length"));
        assert!(broken("CCDD\nend", "CCDD", TRAY).contains("end"));
        assert!(broken("level = 1", "level = 1\npar = 2", TRAY).contains("par"));
        assert!(broken("level = 1", "level = 1\ncolour = red", TRAY).contains("unknown"));
        assert!(broken("par = 1\n", "", SLIDE).contains("par"));
        assert!(broken("-AA-", "-A-A", SLIDE).contains("different shape"));
        assert!(
            broken("-AA-\nCCCC", "AA--\nCCCC\nend\nstart\nAA--\nCCCC", SLIDE).contains("second")
        );
        assert!(broken("-AA-", "AABB", SLIDE).contains("empty"));
        assert!(broken("-AA-", "-AAZ", SLIDE).contains("not in the solution"));
        assert!(broken("-AA-", "-AA.", SLIDE).contains("does not match"));
    }

    #[test]
    fn rejects_a_turned_start_piece() {
        let turned = "id = s-2
mode = slide
level = 1
title = x
title_hi = x
par = 1
solution
AA-
B--
B--
end
";
        // `-` is not a piece letter in a solution grid.
        assert!(Puzzle::parse(turned).is_err());
        let p = "id = s-2
mode = slide
level = 1
title = x
title_hi = x
par = 1
solution
AAB
CCB
end
start
A-B
A-B
end
";
        assert!(Puzzle::parse(p)
            .unwrap_err()
            .message
            .contains("different shape or turn"));
    }
}
