/**
 * Base application error carrying an HTTP status code and optional detail list.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, errors = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }
}

class BadRequestError extends AppError {
  constructor(message = 'Permintaan tidak valid', errors = null) {
    super(message, 400, errors);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Autentikasi diperlukan atau token tidak valid') {
    super(message, 401);
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Anda tidak memiliki hak akses untuk fitur ini') {
    super(message, 403);
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Data tidak ditemukan') {
    super(message, 404);
  }
}

class ConflictError extends AppError {
  constructor(message = 'Data sudah ada atau sedang digunakan') {
    super(message, 409);
  }
}

module.exports = {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
};
