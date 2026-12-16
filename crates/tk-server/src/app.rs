//! The JSON API router and static files.
//!
//! - `GET /api/puzzles`: summaries of all puzzles (optionally `?mode=`).
//! - `GET /api/puzzles/{id}`: one puzzle as the game needs it.
//! - `GET /api/puzzles/{id}/answer`: the solution stored in the file, used
//!   only to set up demo positions.
//! - `GET /api/health`: a liveness check.
//! - anything else: a file from the web folder.

use std::path::PathBuf;

use tk_model::json::{arr, Obj};
use tk_model::{Mode, Puzzle};

use crate::files;
use crate::http::{Request, Response};

#[derive(Debug)]
pub struct App {
    pub puzzles: Vec<Puzzle>,
    pub web_root: PathBuf,
}

impl App {
    pub fn new(puzzles: Vec<Puzzle>, web_root: PathBuf) -> App {
        App { puzzles, web_root }
    }

    pub fn handle(&self, req: &Request) -> Response {
        if req.method != "GET" && req.method != "HEAD" {
            let mut r = Response::error(405, "only GET and HEAD are supported");
            r.allow = Some("GET, HEAD");
            return r;
        }
        let path = req.path.as_str();
        if path == "/api/health" {
            let body = Obj::new()
                .str("status", "ok")
                .num("puzzles", self.puzzles.len() as i64)
                .end();
            return Response::json(200, body);
        }
        if path == "/api/puzzles" {
            let mode = match req.query_value("mode") {
                None => None,
                Some(m) => match Mode::parse(m) {
                    Some(m) => Some(m),
                    None => return Response::error(400, "mode must be tray, picture or slide"),
                },
            };
            let list = self
                .puzzles
                .iter()
                .filter(|p| mode.map_or(true, |m| p.mode == m))
                .map(Puzzle::summary_json);
            return Response::json(200, arr(list));
        }
        if let Some(rest) = path.strip_prefix("/api/puzzles/") {
            let (id, answer) = match rest.strip_suffix("/answer") {
                Some(id) => (id, true),
                None => (rest, false),
            };
            return match self.puzzles.iter().find(|p| p.id == id) {
                Some(p) if answer => Response::json(200, p.answer_json()),
                Some(p) => Response::json(200, p.play_json()),
                None => Response::error(404, "no such puzzle"),
            };
        }
        if path.starts_with("/api/") {
            return Response::error(404, "no such API route");
        }
        match files::resolve(&self.web_root, path) {
            Some(file) => match std::fs::read(&file) {
                Ok(body) => {
                    let ct = files::content_type(&file).unwrap_or("application/octet-stream");
                    Response::new(200, ct, body)
                }
                Err(_) => Response::error(500, "cannot read file"),
            },
            None => Response::error(404, "not found"),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::http::parse_request;

    fn app() -> App {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        let puzzles = tk_model::load_dir(&root.join("puzzles")).unwrap();
        App::new(puzzles, root.join("web"))
    }

    fn get(app: &App, target: &str) -> Response {
        let raw = format!("GET {target} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n");
        app.handle(&parse_request(raw.as_bytes()).unwrap())
    }

    fn body(r: &Response) -> String {
        String::from_utf8(r.body.clone()).unwrap()
    }

    #[test]
    fn lists_puzzles_by_mode() {
        let a = app();
        let all = get(&a, "/api/puzzles");
        assert_eq!(all.status, 200);
        let n_all = body(&all).matches("\"id\":").count();
        assert_eq!(n_all, a.puzzles.len());
        let mut sum = 0;
        for m in ["tray", "picture", "slide"] {
            let r = get(&a, &format!("/api/puzzles?mode={m}"));
            let b = body(&r);
            let n = b.matches("\"id\":").count();
            assert!(n >= 4, "{m}: {n}");
            assert_eq!(b.matches(&format!("\"mode\":\"{m}\"")).count(), n);
            sum += n;
        }
        assert_eq!(sum, n_all);
        assert_eq!(get(&a, "/api/puzzles?mode=maze").status, 400);
    }

    #[test]
    fn serves_one_puzzle() {
        let a = app();
        let r = get(&a, "/api/puzzles/tray-01");
        assert_eq!(r.status, 200);
        assert!(body(&r).starts_with("{\"id\":\"tray-01\""));
        assert_eq!(get(&a, "/api/puzzles/nope").status, 404);
        let ans = body(&get(&a, "/api/puzzles/tray-01/answer"));
        assert!(
            ans.starts_with("{\"id\":\"tray-01\",\"pieces\":[{\"key\":\"A\""),
            "{ans}"
        );
        assert_eq!(get(&a, "/api/puzzles/nope/answer").status, 404);
        assert_eq!(get(&a, "/api/nothing").status, 404);
    }

    #[test]
    fn serves_the_client() {
        let a = app();
        let r = get(&a, "/");
        assert_eq!(r.status, 200);
        assert!(r.content_type.starts_with("text/html"));
        assert_eq!(get(&a, "/js/game.js").status, 200);
        assert_eq!(get(&a, "/../Cargo.toml").status, 404);
    }

    #[test]
    fn refuses_other_methods() {
        let a = app();
        let req =
            parse_request(b"POST /api/puzzles HTTP/1.1\r\nContent-Length: 0\r\n\r\n").unwrap();
        let r = a.handle(&req);
        assert_eq!(r.status, 405);
        assert_eq!(r.allow, Some("GET, HEAD"));
    }
}
