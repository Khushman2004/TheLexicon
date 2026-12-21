import { createDatabaseConfig } from "../../databaseConfig.js";

const config = createDatabaseConfig();
const { default: sql } = config.user ? await import("mssql") : await import("mssql/msnodesqlv8.js");
export const pool = new sql.ConnectionPool(config);
export { sql };
