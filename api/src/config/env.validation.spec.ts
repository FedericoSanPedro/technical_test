import { validateEnv } from './env.validation';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  CORS_ORIGIN: 'http://localhost:3001',
  JWT_SECRET: 'un-secreto-de-prueba-largo',
};

describe('validateEnv', () => {
  it('aplica valores por defecto y convierte números', () => {
    const env = validateEnv({ ...base, API_PORT: '3000' });
    expect(env.API_PORT).toBe(3000);
    expect(env.JWT_EXPIRES_IN).toBe('8h');
    expect(env.BCRYPT_ROUNDS).toBe(10);
  });

  it('falla si falta JWT_SECRET', () => {
    const { JWT_SECRET: _omit, ...sinSecreto } = base;
    expect(() => validateEnv(sinSecreto)).toThrow(/JWT_SECRET/);
  });

  it('falla con un JWT_SECRET demasiado corto', () => {
    expect(() => validateEnv({ ...base, JWT_SECRET: 'corto' })).toThrow(
      /al menos 16/,
    );
  });

  it('falla con un JWT_EXPIRES_IN inválido', () => {
    expect(() => validateEnv({ ...base, JWT_EXPIRES_IN: 'nunca' })).toThrow(
      /JWT_EXPIRES_IN/,
    );
  });
});
