# Regra de Projeto: Obsidian Daily Logging Workflow (Prumo - Escolar)

**Gatilho:** Ao final de TODA interação/mensagem do usuário sobre o projeto `sistema-escolar` (Prumo Escolar).

**Ação Obrigatória:**
Registre a interação no Obsidian usando as ferramentas do servidor MCP `obsidian` (`vault_read`, `vault_write`, `vault_append`), seguindo estritamente o `GEMINI.md` da raiz do Obsidian Vault.

1. **Caminho fixo e único:** `01 - Projetos programação/Prumo - escolar/Notas diárias/Logs/DD-MM-YYYY.md` (fuso `America/Sao_Paulo`).
2. **Se não existir:** crie com `vault_write` contendo `# Log de Interações: DD-MM-YYYY\n\n` e inicie em `1. Interação`.
3. **Se já existir:** leia o último número `N. Interação` e faça `vault_append` com `N + 1`:

```markdown
N. Interação
- **Usuário**: [Resumo condensado e direto do que o usuário solicitou/perguntou]
- **Agente**: [Resumo condensado das ações executadas e respostas fornecidas]
```

4. Execute silenciosamente antes de encerrar o turno, sem perguntar.
