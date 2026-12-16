//! Tukda puzzle model: pieces, boards and the puzzle file format.
//!
//! This crate only describes puzzles and checks that a puzzle file is well
//! formed. It does not search for solutions: there is no solver here yet.

pub mod json;
pub mod puzzle;
pub mod shape;

pub use puzzle::{load_dir, Mode, Piece, Puzzle, PuzzleError};
pub use shape::{Cell, Shape};
