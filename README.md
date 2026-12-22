# Architecture Studio

Base experimental de editor arquitetural local, com React Flow e API Express/Sequelize/SQLite.

## Executar

Node.js 22 e npm. Na raiz:

```sh
npm install
npm run dev
```

Abra http://localhost:5173. API em http://127.0.0.1:3001/api/health. O banco `back/studio.sqlite` é criado automaticamente. `SQLITE_PATH` permite alterar o caminho. `npm run build` e `npm test` executam build e testes básicos.

## Fluxo
Crie um projeto, importe `examples/shipping.md`, edite nós e conexões, salve um snapshot, duplique para TO-BE e exporte Markdown ou Vault. Abra o ZIP descompactado como pasta no Obsidian. Faça backups JSON regularmente.

## Limitações desta versão
- Dependências não instaladas no ambiente de geração (cache npm indisponível); build, testes e execução não verificados.
- Diagramas UML, ERD, sequência, estados, DDD, C4 e hexagonal são categorias do editor genérico, não editores especializados. Membros são texto livre. Exportação Mermaid usa flowchart para todos.
- Importação Mermaid restrita a flowchart/graph simples; não interpreta sintaxes arbitrárias. Markdown nativo usa bloco architecture-json. Validação definitiva ocorre no backend.
- Persistência usa um agregado Project em JSON numa tabela SQL, não modelos relacionais individuais. Inicialização de schema é básica, sem histórico de migrations. DI manual; não há Tsyringe ou Unit of Work separado. PostgreSQL não testado e requer driver pg.
- Comparação textual de nós, sem diff visual ou de arestas; undo/redo não cobre movimentação. Componentes não têm catálogo compartilhado sincronizado. Pastas são rótulos. Validação de arquitetura básica, não configurável.
- Salvamento otimista sem controle de concorrência; não use múltiplas abas para editar o mesmo projeto. Exportação de imagem não verificada. Sem autenticação, destinado ao uso local.
- JSDoc e separação em classes são parciais; callbacks e lógica de UI ainda estão no componente principal. Sem testes E2E. Não é produto final nem implementação integral de DDD.
