use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use directories::UserDirs;
use serde::{Serialize, Deserialize};
use tauri::State;
use tokio::process::Command;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct FileNode {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub children: Option<Vec<FileNode>>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AppState {
    pub data_dir: PathBuf,
}

fn get_app_dir() -> PathBuf {
    let user_dirs = UserDirs::new().unwrap();
    let home_dir = user_dirs.home_dir();
    let app_dir = home_dir.join(".writing-companion");
    
    if !app_dir.exists() {
        fs::create_dir_all(&app_dir).unwrap();
    }
    
    let docs_dir = app_dir.join("documents");
    if !docs_dir.exists() {
        fs::create_dir_all(&docs_dir).unwrap();
    }
    
    let logs_dir = app_dir.join("logs");
    if !logs_dir.exists() {
        fs::create_dir_all(&logs_dir).unwrap();
    }
    
    app_dir
}

fn scan_directory(dir: &Path) -> Vec<FileNode> {
    let mut nodes = Vec::new();
    
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().into_owned();
            let is_dir = path.is_dir();
            
            let mut node = FileNode {
                name,
                path: path.to_string_lossy().into_owned(),
                is_dir,
                children: None,
            };
            
            if is_dir {
                node.children = Some(scan_directory(&path));
            } else if !name.ends_with(".md") {
                continue;
            }
            
            nodes.push(node);
        }
    }
    
    nodes.sort_by(|a, b| {
        if a.is_dir && !b.is_dir {
            return std::cmp::Ordering::Less;
        }
        if !a.is_dir && b.is_dir {
            return std::cmp::Ordering::Greater;
        }
        a.name.to_lowercase().cmp(&b.name.to_lowercase())
    });
    
    nodes
}

#[tauri::command]
fn get_file_tree(state: State<AppState>) -> Result<Vec<FileNode>, String> {
    let docs_dir = state.data_dir.join("documents");
    Ok(scan_directory(&docs_dir))
}

#[tauri::command]
fn read_file(path: &str) -> Result<String, String> {
    let mut file = File::open(path).map_err(|e| e.to_string())?;
    let mut content = String::new();
    file.read_to_string(&mut content).map_err(|e| e.to_string())?;
    Ok(content)
}

#[tauri::command]
fn write_file(path: &str, content: &str) -> Result<(), String> {
    let mut file = File::create(path).map_err(|e| e.to_string())?;
    file.write_all(content.as_bytes()).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn create_file(name: &str, state: State<AppState>) -> Result<String, String> {
    let docs_dir = state.data_dir.join("documents");
    let file_path = docs_dir.join(name);
    
    if file_path.exists() {
        return Err("文件已存在".to_string());
    }
    
    let mut file = File::create(&file_path).map_err(|e| e.to_string())?;
    file.write_all(b"").map_err(|e| e.to_string())?;
    
    Ok(file_path.to_string_lossy().into_owned())
}

#[tauri::command]
fn delete_file(path: &str) -> Result<(), String> {
    fs::remove_file(path).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn rename_file(old_path: &str, new_name: &str, state: State<AppState>) -> Result<String, String> {
    let docs_dir = state.data_dir.join("documents");
    let old_path_buf = PathBuf::from(old_path);
    let new_path = docs_dir.join(new_name);
    
    if new_path.exists() {
        return Err("文件已存在".to_string());
    }
    
    fs::rename(&old_path_buf, &new_path).map_err(|e| e.to_string())?;
    
    Ok(new_path.to_string_lossy().into_owned())
}

#[tauri::command]
async fn call_openclaw(prompt: &str) -> Result<String, String> {
    let output = Command::new("openclaw")
        .arg("generate")
        .arg("--prompt")
        .arg(prompt)
        .output()
        .await
        .map_err(|e| format!("调用 OpenClaw 失败: {}", e))?;
    
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("OpenClaw 错误: {}", stderr));
    }
    
    let stdout = String::from_utf8_lossy(&output.stdout);
    Ok(stdout.to_string())
}

#[tauri::command]
fn check_openclaw() -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    let output = std::process::Command::new("where")
        .arg("openclaw")
        .output();
    
    #[cfg(not(target_os = "windows"))]
    let output = std::process::Command::new("which")
        .arg("openclaw")
        .output();
    
    match output {
        Ok(o) => Ok(o.status.success()),
        Err(_) => Ok(false),
    }
}

#[tauri::command]
fn write_log(message: &str, state: State<AppState>) -> Result<(), String> {
    let logs_dir = state.data_dir.join("logs");
    let now = chrono::Local::now();
    let log_file = logs_dir.join(format!("{}.log", now.format("%Y-%m-%d")));
    
    let mut file = fs::OpenOptions::new()
        .append(true)
        .create(true)
        .open(&log_file)
        .map_err(|e| e.to_string())?;
    
    writeln!(file, "[{}] {}", now.format("%H:%M:%S"), message)
        .map_err(|e| e.to_string())?;
    
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app_dir = get_app_dir();
    let app_state = AppState {
        data_dir: app_dir.clone(),
    };
    
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![
            greet,
            get_file_tree,
            read_file,
            write_file,
            create_file,
            delete_file,
            rename_file,
            call_openclaw,
            check_openclaw,
            write_log
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}
