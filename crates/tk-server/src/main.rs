//! `tukda` command line: run the local game server, or check puzzle files.

use std::net::TcpListener;
use std::path::PathBuf;
use std::process::ExitCode;
use std::sync::Arc;

use tk_server::App;

const USAGE: &str = "Tukda - wooden block puzzles for children (UI prototype)

Usage:
  tukda serve [--port N] [--web DIR] [--puzzles DIR]
      Serve the game at http://127.0.0.1:N/ (default port 8090).
  tukda check [--puzzles DIR]
      Check every puzzle file and print a table of them.
  tukda help
";

struct Options {
    port: u16,
    web: Option<PathBuf>,
    puzzles: Option<PathBuf>,
}

fn parse(args: &[String]) -> Result<Options, String> {
    let mut o = Options {
        port: 8090,
        web: None,
        puzzles: None,
    };
    let mut it = args.iter();
    while let Some(a) = it.next() {
        let mut value = || it.next().ok_or_else(|| format!("{a} needs a value"));
        match a.as_str() {
            "--port" => {
                o.port = value()?
                    .parse()
                    .map_err(|_| "--port must be 0-65535".to_string())?
            }
            "--web" => o.web = Some(PathBuf::from(value()?)),
            "--puzzles" => o.puzzles = Some(PathBuf::from(value()?)),
            other => return Err(format!("unknown option {other}")),
        }
    }
    Ok(o)
}

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let Some(cmd) = args.first() else {
        eprint!("{USAGE}");
        return ExitCode::from(2);
    };
    if matches!(cmd.as_str(), "help" | "--help" | "-h") {
        print!("{USAGE}");
        return ExitCode::SUCCESS;
    }
    let opts = match parse(&args[1..]) {
        Ok(o) => o,
        Err(e) => {
            eprintln!("error: {e}\n\n{USAGE}");
            return ExitCode::from(2);
        }
    };
    let puzzle_dir = opts
        .puzzles
        .unwrap_or_else(|| tk_server::repo_dir("puzzles"));
    let puzzles = match tk_model::load_dir(&puzzle_dir) {
        Ok(p) => p,
        Err(e) => {
            eprintln!("error: {e}");
            return ExitCode::FAILURE;
        }
    };
    match cmd.as_str() {
        "check" => {
            println!(
                "{:<10} {:<8} {:>5} {:>6} {:>6} {:>4}  title",
                "id", "mode", "level", "size", "pieces", "par"
            );
            for p in &puzzles {
                println!(
                    "{:<10} {:<8} {:>5} {:>6} {:>6} {:>4}  {} / {}",
                    p.id,
                    p.mode.as_str(),
                    p.level,
                    format!("{}x{}", p.width, p.height),
                    p.pieces.len(),
                    if p.par > 0 {
                        p.par.to_string()
                    } else {
                        "-".into()
                    },
                    p.title,
                    p.title_hi
                );
            }
            println!("{} puzzle files are well formed.", puzzles.len());
            ExitCode::SUCCESS
        }
        "serve" => {
            let web = opts.web.unwrap_or_else(|| tk_server::repo_dir("web"));
            if !web.join("index.html").is_file() {
                eprintln!("error: no index.html in {}", web.display());
                return ExitCode::FAILURE;
            }
            let listener = match TcpListener::bind(("127.0.0.1", opts.port)) {
                Ok(l) => l,
                Err(e) => {
                    eprintln!("error: cannot listen on 127.0.0.1:{}: {e}", opts.port);
                    return ExitCode::FAILURE;
                }
            };
            let port = listener.local_addr().map(|a| a.port()).unwrap_or(opts.port);
            println!(
                "Tukda running at http://127.0.0.1:{port}/ ({} puzzles)",
                puzzles.len()
            );
            let app = Arc::new(App::new(puzzles, web));
            if let Err(e) = tk_server::run(listener, app) {
                eprintln!("error: {e}");
                return ExitCode::FAILURE;
            }
            ExitCode::SUCCESS
        }
        other => {
            eprintln!("error: unknown command {other}\n\n{USAGE}");
            ExitCode::from(2)
        }
    }
}
