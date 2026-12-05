export class AuthError extends Error {
  constructor(code, status = 401, message = 'Authentication failed') {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export const invalidCredentials = () => new AuthError('INVALID_CREDENTIALS', 401, 'Invalid email or password');
export const invalidSession = () => new AuthError('INVALID_SESSION', 401, 'Authentication required');
