use tauri::{WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_sql::{Builder as SqlBuilder, Migration, MigrationKind};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Local SQLite schema, kept in the repo under db/migrations/sqlite/ and
    // embedded at compile time. tauri-plugin-sql applies these on first load.
    let migrations = vec![
        Migration {
            version: 1,
            description: "create_initial_tables",
            sql: include_str!("../../db/migrations/sqlite/001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "pyq_counts",
            sql: include_str!("../../db/migrations/sqlite/002_pyq_counts.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "chapter_sort_order",
            sql: include_str!("../../db/migrations/sqlite/003_sort_order.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 4,
            description: "errors_correct_method_image",
            sql: include_str!("../../db/migrations/sqlite/004_errors_image.sql"),
            kind: MigrationKind::Up,
        },
    ];

    // Production: serve the built frontend from `http://localhost:<port>` instead
    // of the `tauri://localhost` custom scheme. Neon Auth only trusts http(s)
    // origins and rejects the `tauri://` scheme with "Invalid origin", so the
    // custom-protocol origin can never sign in on Linux/macOS desktop. The
    // localhost plugin serves the same assets from an http origin that Neon Auth
    // accepts; the `default` capability grants IPC to it via its `remote.urls`
    // wildcard (`http://localhost:*`). A random free port avoids collisions.
    // Dev: keep loading the Vite dev server (WebviewUrl::App resolves to devUrl).
    let port = portpicker::pick_unused_port().expect("failed to find unused port");

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_http::init())
        .plugin(
            SqlBuilder::default()
                .add_migrations("sqlite:rubystudy.db", migrations)
                .build(),
        )
        .plugin(tauri_plugin_localhost::Builder::new(port).build())
        .setup(move |app| {
            // `tauri dev` -> Vite dev server (hot reload, exactly as before).
            #[cfg(dev)]
            let url = WebviewUrl::App(std::path::PathBuf::from("/"));

            // `tauri build` -> built assets served by the localhost plugin.
            #[cfg(not(dev))]
            let url =
                WebviewUrl::External(format!("http://localhost:{}", port).parse().unwrap());

            WebviewWindowBuilder::new(app, "main".to_string(), url)
                .title("ruby-study")
                .inner_size(800.0, 600.0)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}