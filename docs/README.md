# Clippy Portable Web

Versione autonoma per browser, senza Tauri, Python, installazione o servizio di inferenza remoto. Usa ClippyJS 0.1.0 dal CDN jsDelivr; richiede una connessione Internet al caricamento.

## GitHub Pages

In Settings → Pages, scegliere Deploy from a branch, branch `main`, cartella `/docs`, quindi Save.

Demo prevista: https://darkvisor5.github.io/Clippy-Portable/

La versione desktop resta separata. Il browser non può mostrare Clippy sopra altre applicazioni. ClippyJS è MIT; il personaggio e le risorse originali appartengono a Microsoft. Vedi anche THIRD_PARTY.md nella root del repository.

## Chat locale

La chat rapida gestisce presentazioni, richieste sul profilo, saluti, alcune risposte brevi e operazioni aritmetiche semplici. Rimane disponibile durante il caricamento del modello. Se il CDN delle animazioni non risponde, si può continuare a scrivere.

Il pulsante di attivazione avvia facoltativamente Qwen2.5-0.5B-Instruct in un Web Worker, con Transformers.js 3.7.2, WASM a un thread e pesi Q8. Il primo utilizzo richiede il download dei pesi da Hugging Face. La disponibilità in cache alle visite successive dipende dal browser. Il nome del modello e il formato dei pesi sono gli stessi della versione 0.4.1.

- Per il profilo vengono salvati in localStorage solo il nome e fino a dieci preferenze, con la chiave esistente clippy.memory.v1. Le modifiche valgono per il profilo del browser in uso. Su un dispositivo condiviso chiunque usi quel profilo può vedere i dati.
- Per correggere i dati si può scrivere “Chiamami Ada”, “Non mi piace più il calcio”, “Dimentica il mio nome” o “Dimentica i miei gusti”. Il pulsante “Cancella memoria” o il messaggio “Dimentica tutto” azzerano profilo e dialogo.
- Il contesto dura fino al ricaricamento. Conserva fino a otto scambi in memoria e ne seleziona fino a tre per richiesta. Le preferenze passate esplicitamente al modello sono limitate alle più pertinenti. Nelle richieste brevi il dialogo rapido può anche riprendere una frase recente, o calcolare quanti oggetti restano dopo una singola aggiunta o sottrazione. Per alcuni consigli la chat suggerisce al modello un inizio di frase, che può poi completare liberamente. Una risposta scartata può essere rigenerata una volta, entro il tempo massimo complessivo di 90 secondi.
- La personalità e gli esempi di tono si modificano in personality.json. Le risposte rapide seguono le regole in hybrid.js. Il controllo finale limita ripetizioni, scambi di ruolo e frammenti, ma non garantisce la correttezza semantica.

## Verifica

Dalla radice del progetto, con Node.js 22 o successivo, eseguire `node --test tests/dialogue.test.mjs`. La suite non scarica dipendenze o pesi e simula l’interfaccia del generatore. Per valutare la qualità delle risposte libere occorre provare la pagina nel browser con l’AI attiva.

[Confronto linguistico facoltativo](./tests/languages.html). Esegue nove generazioni con lo stesso worker, senza regole di dialogo rapido, filtri finali o cronologia personale. Il confronto a contesto fisso serve a verificare cosa cambia variando le istruzioni e la lingua. La pagina di chat non carica questo test.
