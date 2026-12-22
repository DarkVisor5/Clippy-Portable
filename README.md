# Clippy Portable 📎

**v0.1.1 — Inutilità artificiale**

Una piccola graffetta animata che vive sul desktop Windows e fornisce consigli rigorosamente non richiesti.

## Scaricare e usare

1. Apri **Actions** → **Build Clippy Portable (Windows)**.
2. Apri l'ultima esecuzione con spunta verde.
3. In fondo alla pagina scarica l'artifact **Clippy-Portable-Windows-x64**.
4. Estrai lo ZIP e avvia **Clippy.exe**.

**Nessuna installazione di Python, Node.js, Rust o .NET necessaria per l'utente.** Windows deve però avere il **Microsoft Edge WebView2 Runtime** (normalmente già presente su Windows 10/11; non garantito).

## Cosa fa

- Mostra Clippy con animazioni e fumetti originali tramite `clippyjs@0.1.0`.
- Rimane sopra le altre finestre, con sfondo trasparente.
- Pronuncia battute casuali ogni 25–70 secondi.
- Pulsante **⠿** per trascinare la finestra; **⋯** o clic destro per aprire il menu.
- Menu: stupidaggine, animazione, silenzio/riprendi, esci.

**Limiti v0.1:** la trasparenza non rende cliccabili le finestre dietro l'intero riquadro; nessun riconoscimento delle finestre aperte; nessuna AI generativa; nessun avvio automatico.

## Compilazione (solo sviluppatori)

Richiede Windows, Node.js, Rust MSVC e Visual Studio C++ Build Tools / Windows SDK.

```powershell
npm install
npm run tauri -- icon src-tauri/icon.svg
npm run tauri -- build --no-bundle
```

L'eseguibile è in `src-tauri/target/release/clippy-portable.exe`.

La compilazione automatica su GitHub Actions prepara il file già pronto senza richiedere alcun ambiente di sviluppo sul PC finale.

## Crediti e diritti

Frontend: [pithings/clippy](https://github.com/pithings/clippy) (Clippy.js) via npm. Applicazione desktop: [Tauri](https://tauri.app/). Il codice Clippy.js è MIT; **Clippy, gli altri personaggi e le risorse originali appartengono a Microsoft**. Vedi [THIRD_PARTY.md](THIRD_PARTY.md). Prima di distribuire pubblicamente l'eseguibile, verificare gli eventuali diritti necessari sui personaggi e sulle risorse.
