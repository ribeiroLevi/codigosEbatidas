# Samples

Cada **pasta** é um som, e cada **arquivo** dentro dela é uma variação:

```
samples/
  kick/
    kick1.wav   →  s("kick:1")
    kick2.wav   →  s("kick:2")
    kick3.wav   →  s("kick:3")
  snare/ ...
```

## Adicionar um som

1. Coloque o arquivo (`.wav`, `.mp3`, `.ogg`, `.flac` ou `.m4a`) na pasta do som.
   Para um som novo, crie uma pasta. O nome da pasta é o nome usado no código: `samples/clap/` vira `s("clap")`.
2. Pronto. O app encontra o arquivo sozinho (com `npm run dev` rodando, basta recarregar a página).

Dicas:

- Os arquivos são ordenados pelo nome (`kick2` antes de `kick10`). O primeiro é o `:1`.
- No strudel.cc a contagem começa em 0 (lá o primeiro é o `:0`).
- Use nomes sem espaços nem acentos, por exemplo `808-bosco.wav`.
- Arquivos grandes (mais de 5 MB) deixam o carregamento lento na sala. Prefira trechos curtos.

## Usar no strudel.cc

O `strudel.json` na raiz do repositório é gerado automaticamente a partir desta pasta
(no `npm run dev` / `npm run build`). Com ele publicado no GitHub, no strudel.cc basta:

```js
samples('github:ribeiroLevi/codigosEbatidas')
```
