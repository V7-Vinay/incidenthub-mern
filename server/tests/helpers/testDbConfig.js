/**
 * Resolves and validates isolated test database configuration.
 * Fails safely if MONGODB_TEST_URI is missing or if the target database
 * matches the development database or is not a test database.
 */
export const getTestDatabaseConfig = () => {
    const testUri = process.env.MONGODB_TEST_URI?.trim();

    if (!testUri) {
        throw new Error(
            "Missing required environment variable: MONGODB_TEST_URI"
        );
    }

    const testDbName =
        process.env.MONGODB_TEST_DB_NAME?.trim() || "incidenthub_test";
    const devDbName = process.env.MONGODB_DB_NAME?.trim();

    if (devDbName && testDbName === devDbName) {
        throw new Error(
            `Refusing to run database tests against the development database (${devDbName})`
        );
    }

    if (!/test/i.test(testDbName)) {
        throw new Error(
            `Refusing to run database tests against a non-test database (${testDbName})`
        );
    }

    return {
        testUri,
        testDbName
    };
};
