import oracledb from "oracledb";

const globalForPool = globalThis as { oraclePool?: Promise<oracledb.Pool> };

const getPool = () =>
	(globalForPool.oraclePool ??= oracledb
		.createPool({
			user: process.env.ORACLE_USER,
			password: process.env.ORACLE_PASSWORD,
			connectString: process.env.ORACLE_CONNECT_STRING,
			poolMin: 0,
			poolMax: 2,
		})
		.catch((error) => {
			globalForPool.oraclePool = undefined;
			throw error;
		}));

export const runQuery = async <Row>(sql: string, binds: oracledb.BindParameters = {}) => {
	const pool = await getPool();
	const connection = await pool.getConnection();
	try {
		const { rows } = await connection.execute<Row>(sql, binds, {
			outFormat: oracledb.OUT_FORMAT_OBJECT,
			autoCommit: true,
		});
		return rows ?? [];
	} finally {
		await connection.close();
	}
};
