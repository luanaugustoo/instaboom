# INSTABOOM iPhone

Gerador de vídeos em lote para o Safari do iPhone. Os vídeos são processados no próprio aparelho e não são enviados a nenhum servidor.

Ao mudar qualquer arquivo, troque `VERSAO` em `sw.js`.

## Legendas e transcrição
- `legendas/base.py` tem os textos (10 assuntos, faixa e chamadas). `cd legendas && python3 gerar.py` refaz `legendas.js` e o `Legendas.java` do Android.
- `ouvinte.js` transcreve a fala no aparelho (Whisper base, em `ouvir/`). Fonte em `legendas/ouvinte.src.js`, montada com `build.mjs` (esbuild + @huggingface/transformers 4.3.2).
