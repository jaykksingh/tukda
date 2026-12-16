//! Cells and piece shapes: normalising, the 8 turns and flips, and names.

/// A grid cell: x to the right, y down.
pub type Cell = (i32, i32);

/// A piece shape: a set of cells moved so that its smallest x and y are 0,
/// kept sorted by (y, x).
#[derive(Clone, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct Shape {
    cells: Vec<Cell>,
}

impl Shape {
    /// Builds a normalised shape. Duplicate cells are removed.
    pub fn new(cells: &[Cell]) -> Shape {
        let mx = cells.iter().map(|c| c.0).min().unwrap_or(0);
        let my = cells.iter().map(|c| c.1).min().unwrap_or(0);
        let mut v: Vec<Cell> = cells.iter().map(|&(x, y)| (x - mx, y - my)).collect();
        v.sort_by_key(|&(x, y)| (y, x));
        v.dedup();
        Shape { cells: v }
    }

    pub fn cells(&self) -> &[Cell] {
        &self.cells
    }

    pub fn len(&self) -> usize {
        self.cells.len()
    }

    pub fn is_empty(&self) -> bool {
        self.cells.is_empty()
    }

    /// Width and height of the bounding box.
    pub fn size(&self) -> (i32, i32) {
        let w = self.cells.iter().map(|c| c.0).max().map_or(0, |m| m + 1);
        let h = self.cells.iter().map(|c| c.1).max().map_or(0, |m| m + 1);
        (w, h)
    }

    /// Quarter turn clockwise.
    pub fn rotate(&self) -> Shape {
        let v: Vec<Cell> = self.cells.iter().map(|&(x, y)| (-y, x)).collect();
        Shape::new(&v)
    }

    /// Mirror left to right.
    pub fn flip(&self) -> Shape {
        let v: Vec<Cell> = self.cells.iter().map(|&(x, y)| (-x, y)).collect();
        Shape::new(&v)
    }

    /// All distinct orientations under turns and flips (1 to 8 of them).
    pub fn orientations(&self) -> Vec<Shape> {
        let mut out = Vec::with_capacity(8);
        let mut s = self.clone();
        for _ in 0..4 {
            out.push(s.clone());
            out.push(s.flip());
            s = s.rotate();
        }
        out.sort();
        out.dedup();
        out
    }

    /// One representative for all turns and flips of this shape.
    pub fn canonical(&self) -> Shape {
        self.orientations()
            .into_iter()
            .next()
            .unwrap_or_else(|| self.clone())
    }

    /// True if every cell can be reached from the first through edge
    /// neighbours.
    pub fn is_connected(&self) -> bool {
        let Some(&start) = self.cells.first() else {
            return false;
        };
        let mut seen = vec![start];
        let mut stack = vec![start];
        while let Some((x, y)) = stack.pop() {
            for n in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)] {
                if self.cells.contains(&n) && !seen.contains(&n) {
                    seen.push(n);
                    stack.push(n);
                }
            }
        }
        seen.len() == self.cells.len()
    }

    /// The common name of this shape, if it is in the named set.
    pub fn name(&self) -> Option<&'static str> {
        let c = self.canonical();
        NAMED
            .iter()
            .find(|(_, cells)| Shape::new(cells).canonical() == c)
            .map(|(n, _)| *n)
    }
}

/// Named pieces: monomino to pentominoes, as children's block sets have them.
/// Pentomino letters follow the usual convention, with a "5" suffix where
/// they would clash with a tetromino letter.
pub const NAMED: &[(&str, &[Cell])] = &[
    ("dot", &[(0, 0)]),
    ("domino", &[(0, 0), (1, 0)]),
    ("I3", &[(0, 0), (1, 0), (2, 0)]),
    ("V3", &[(0, 0), (0, 1), (1, 1)]),
    ("I", &[(0, 0), (1, 0), (2, 0), (3, 0)]),
    ("O", &[(0, 0), (1, 0), (0, 1), (1, 1)]),
    ("T", &[(0, 0), (1, 0), (2, 0), (1, 1)]),
    ("L", &[(0, 0), (0, 1), (0, 2), (1, 2)]),
    ("S", &[(1, 0), (2, 0), (0, 1), (1, 1)]),
    ("F5", &[(1, 0), (2, 0), (0, 1), (1, 1), (1, 2)]),
    ("I5", &[(0, 0), (1, 0), (2, 0), (3, 0), (4, 0)]),
    ("L5", &[(0, 0), (0, 1), (0, 2), (0, 3), (1, 3)]),
    ("N5", &[(1, 0), (1, 1), (0, 2), (1, 2), (0, 3)]),
    ("P5", &[(0, 0), (1, 0), (0, 1), (1, 1), (0, 2)]),
    ("T5", &[(0, 0), (1, 0), (2, 0), (1, 1), (1, 2)]),
    ("U5", &[(0, 0), (2, 0), (0, 1), (1, 1), (2, 1)]),
    ("V5", &[(0, 0), (0, 1), (0, 2), (1, 2), (2, 2)]),
    ("W5", &[(0, 0), (0, 1), (1, 1), (1, 2), (2, 2)]),
    ("X5", &[(1, 0), (0, 1), (1, 1), (2, 1), (1, 2)]),
    ("Y5", &[(1, 0), (0, 1), (1, 1), (1, 2), (1, 3)]),
    ("Z5", &[(0, 0), (1, 0), (1, 1), (1, 2), (2, 2)]),
];

/// Painted-wood colour for a piece, chosen by its shape so that the same
/// shape always has the same colour, as in the wooden sets.
pub fn colour_for(shape: &Shape) -> &'static str {
    match shape.name() {
        Some("dot") => "#f2ead8",
        Some("domino") => "#f6f1e7",
        Some("I3") => "#f08a2c",
        Some("V3") => "#ec6fa8",
        Some("I") => "#3b8fd8",
        Some("O") => "#41a457",
        Some("T") => "#f3c22f",
        Some("L") => "#8d5cc4",
        Some("S") => "#e2473b",
        Some("F5" | "W5") => "#d9443a",
        Some("I5" | "Y5") => "#2e9fa0",
        Some("L5" | "Z5") => "#7b55b8",
        Some("N5" | "U5") => "#ef8a33",
        Some("P5") => "#3f9e55",
        Some("T5" | "X5") => "#eab52a",
        Some("V5") => "#e46a9f",
        _ => "#b98a5a",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalises_and_sorts() {
        let s = Shape::new(&[(5, 3), (4, 3), (4, 2), (4, 3)]);
        assert_eq!(s.cells(), &[(0, 0), (0, 1), (1, 1)]);
        assert_eq!(s.size(), (2, 2));
    }

    #[test]
    fn four_turns_and_two_flips_return_home() {
        let l = Shape::new(NAMED[7].1);
        assert_eq!(l.rotate().rotate().rotate().rotate(), l);
        assert_eq!(l.flip().flip(), l);
        assert_ne!(l.rotate(), l);
    }

    #[test]
    fn orientation_counts() {
        let count = |n: &str| {
            let cells = NAMED.iter().find(|(k, _)| *k == n).unwrap().1;
            Shape::new(cells).orientations().len()
        };
        assert_eq!(count("dot"), 1);
        assert_eq!(count("domino"), 2);
        assert_eq!(count("O"), 1);
        assert_eq!(count("I"), 2);
        assert_eq!(count("T"), 4);
        assert_eq!(count("S"), 4);
        assert_eq!(count("L"), 8);
        assert_eq!(count("X5"), 1);
        assert_eq!(count("F5"), 8);
    }

    #[test]
    fn named_shapes_are_distinct_and_connected() {
        let mut seen = Vec::new();
        for (name, cells) in NAMED {
            let s = Shape::new(cells);
            assert!(s.is_connected(), "{name}");
            assert_eq!(s.name(), Some(*name));
            let c = s.canonical();
            assert!(!seen.contains(&c), "{name} repeats an earlier shape");
            seen.push(c);
        }
        // 1 + 1 + 2 + 5 + 12 free polyominoes of sizes 1 to 5.
        assert_eq!(seen.len(), 21);
    }

    #[test]
    fn names_survive_turns_and_flips() {
        for (name, cells) in NAMED {
            for o in Shape::new(cells).orientations() {
                assert_eq!(o.name(), Some(*name));
            }
        }
    }

    #[test]
    fn detects_disconnected_shapes() {
        assert!(!Shape::new(&[(0, 0), (2, 0)]).is_connected());
        assert!(!Shape::new(&[(0, 0), (1, 1)]).is_connected());
    }
}
