# ADR 001 — Initial persistence
Status: provisional. Store project aggregates as JSON through a repository port and Sequelize mapper. This simplifies initial graph persistence but limits relational querying and concurrent editing. Evolve to normalized tables and versioned migrations before multi-user use.
