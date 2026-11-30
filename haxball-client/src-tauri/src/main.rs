#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

/// Script de diagnóstico injetado no jogo (FPS, frame time, latência de entrada).
const DIAG_JS: &str = include_str!("../../inject/diagnostics.js");
const GAME_URL: &str = "https://www.haxball.com/play";

/// Abre o HaxBall oficial numa janela própria.
/// `uncapped`: remove o limite de taxa de quadros e o V-Sync do Chromium (WebView2).
#[tauri::command]
async fn open_game(app: tauri::AppHandle, uncapped: bool) -> Result<String, String> {
    if let Some(w) = app.get_webview_window("game") {
        let _ = w.set_focus();
        return Ok("A janela do jogo já está aberta. Para trocar o modo, feche o app e abra de novo.".into());
    }

    let url = GAME_URL.parse().map_err(|e| format!("URL inválida: {e}"))?;

    // Perfil de dados separado: (1) o WebView2 exige os mesmos argumentos para janelas
    // que dividem a pasta de dados; (2) mantém login/configurações do HaxBall salvos.
    let data_dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?
        .join("game-profile");

    #[allow(unused_mut)]
    let mut builder = WebviewWindowBuilder::new(&app, "game", WebviewUrl::External(url))
        .title("HaxBall")
        .inner_size(1280.0, 720.0)
        .data_directory(data_dir)
        .initialization_script_for_all_frames(DIAG_JS);

    #[cfg(windows)]
    {
        let mut args =
            String::from("--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection");
        if uncapped {
            args.push_str(" --disable-frame-rate-limit --disable-gpu-vsync");
        }
        builder = builder.additional_browser_args(&args);
    }
    #[cfg(not(windows))]
    let _ = uncapped;

    builder.build().map_err(|e| e.to_string())?;
    Ok(if uncapped {
        "Jogo aberto em modo sem limite de FPS / sem V-Sync.".into()
    } else {
        "Jogo aberto em modo padrão.".into()
    })
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![open_game])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o aplicativo");
}
