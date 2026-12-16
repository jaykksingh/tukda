//! Every sample puzzle in `puzzles/` is well formed.

use std::path::Path;

use tk_model::{load_dir, Mode};

fn puzzles() -> Vec<tk_model::Puzzle> {
    load_dir(&Path::new(env!("CARGO_MANIFEST_DIR")).join("../../puzzles")).unwrap()
}

#[test]
fn all_sample_puzzles_load() {
    let ps = puzzles();
    for m in [Mode::Tray, Mode::Picture, Mode::Slide] {
        assert!(ps.iter().filter(|p| p.mode == m).count() >= 4, "{m:?}");
    }
}

#[test]
fn pieces_cover_the_board_exactly_once() {
    for p in puzzles() {
        let mut seen = vec![vec![0u8; p.width as usize]; p.height as usize];
        for pc in &p.pieces {
            for &(x, y) in &pc.solution_cells {
                seen[y as usize][x as usize] += 1;
            }
        }
        for y in 0..p.height as usize {
            for x in 0..p.width as usize {
                let want = u8::from(p.board[y][x]);
                assert_eq!(seen[y][x], want, "{} at ({x}, {y})", p.id);
            }
        }
    }
}

#[test]
fn every_piece_is_a_named_block() {
    for p in puzzles() {
        for pc in &p.pieces {
            assert!(pc.shape().name().is_some(), "{} piece {}", p.id, pc.key);
        }
    }
}

#[test]
fn slide_starts_do_not_overlap() {
    for p in puzzles().into_iter().filter(|p| p.mode == Mode::Slide) {
        let mut seen = std::collections::HashSet::new();
        for pc in p.pieces.iter().filter(|pc| pc.fixed()) {
            for &c in pc.start_cells.as_ref().unwrap() {
                assert!(p.board[c.1 as usize][c.0 as usize], "{} {c:?}", p.id);
                assert!(seen.insert(c), "{} overlaps at {c:?}", p.id);
            }
        }
        let shelf: usize = p
            .pieces
            .iter()
            .filter(|pc| !pc.fixed())
            .map(|pc| pc.solution_cells.len())
            .sum();
        assert_eq!(seen.len() + shelf, p.board_cells(), "{}", p.id);
        assert!(p.par >= 1);
    }
}
