use std::env;
use std::path::PathBuf;

fn main() {
  let manifest = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
  let root = manifest
    .join("..")
    .canonicalize()
    .expect("racine du dépôt introuvable");
  let node_modules = root.join("node_modules");
  println!("cargo:rustc-env=RG_PROJECT_ROOT={}", root.display());
  println!("cargo:rustc-env=RG_NODE_MODULES={}", node_modules.display());
  println!("cargo:rerun-if-changed=../package.json");
  tauri_build::build()
}
