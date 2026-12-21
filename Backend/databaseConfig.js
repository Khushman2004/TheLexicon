export function createDatabaseConfig(database = "TheLexicon") {
  const requestTimeout = Number(process.env.DB_REQUEST_TIMEOUT_MS ?? 30000);
  if (!Number.isSafeInteger(requestTimeout) || requestTimeout < 1) {
    throw new Error("DB_REQUEST_TIMEOUT_MS must be a positive integer.");
  }

  const { DB_SERVER: server, DB_USER: user, DB_PASSWORD: password } = process.env;
  if (user || password || process.env.NODE_ENV === "production") {
    const port = Number(process.env.DB_PORT ?? 1433);
    if (!server || !user || !password || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("Remote SQL requires DB_SERVER, DB_USER, DB_PASSWORD and a valid DB_PORT.");
    }
    return {
      server, user, password, port, requestTimeout,
      database: process.env.DB_NAME ?? database,
      options: { encrypt: true, trustServerCertificate: false },
    };
  }

  return {
    server: process.env.DB_SERVER ?? "localhost\\SQLEXPRESS",
    database: process.env.DB_NAME ?? database,
    requestTimeout,
    driver: process.env.DB_ODBC_DRIVER ?? "ODBC Driver 17 for SQL Server",
    options: {
      trustedConnection: true,
      trustServerCertificate: true,
    },
  };
}
