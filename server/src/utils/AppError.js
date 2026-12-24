/**
 * Custom operational error class for predictable HTTP error responses.
 */
class AppError extends Error {
    /**
     * @param {string} message - Human-readable error message.
     * @param {number} [statusCode=500] - HTTP status code.
     * @param {Array<{ field?: string, message: string }>|null} [errors=null] - Optional field-level error details.
     */
    constructor(message, statusCode = 500, errors = null) {
        super(message);
        this.name = "AppError";
        this.statusCode = statusCode;
        this.isOperational = true;

        if (errors) {
            this.errors = errors;
        }

        Error.captureStackTrace(this, this.constructor);
    }
}

export default AppError;
