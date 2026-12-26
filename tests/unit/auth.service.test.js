jest.mock('../../src/modules/auth/auth.repository');

const bcrypt = require('bcryptjs');
const authRepository = require('../../src/modules/auth/auth.repository');
const authService = require('../../src/modules/auth/auth.service');
const { BadRequestError, ConflictError, UnauthorizedError } = require('../../src/utils/errors');

describe('Auth Service Unit Tests', () => {
  it('register throws BadRequestError when Kasir lacks owner_email', async () => {
    authRepository.findIdByEmail.mockResolvedValue(null);

    await expect(
      authService.register({
        nama_lengkap: 'Kasir Orphan',
        nama_usaha: 'Toko',
        email: 'kasir@test.id',
        password: 'password123',
        role: 'Kasir',
      })
    ).rejects.toThrow(BadRequestError);
  });

  it('register throws ConflictError when email already exists', async () => {
    authRepository.findIdByEmail.mockResolvedValue({ id_user: 1 });

    await expect(
      authService.register({
        nama_lengkap: 'Test',
        nama_usaha: 'Toko',
        email: 'dup@test.id',
        password: 'password123',
      })
    ).rejects.toThrow(ConflictError);
  });

  it('login throws UnauthorizedError on wrong password', async () => {
    const hash = await bcrypt.hash('correct-pass', 10);
    authRepository.findByEmail.mockResolvedValue({
      id_user: 1,
      email: 'owner@test.id',
      password_hash: hash,
      role: 'Pemilik UMKM',
    });

    await expect(
      authService.login({ email: 'owner@test.id', password: 'wrong-password' })
    ).rejects.toThrow(UnauthorizedError);
  });

  it('login issues access and refresh tokens when credentials match', async () => {
    const hash = await bcrypt.hash('password123', 10);
    authRepository.findByEmail.mockResolvedValue({
      id_user: 7,
      nama_lengkap: 'Aquilla',
      nama_usaha: 'Warung Fana',
      email: 'owner@test.id',
      password_hash: hash,
      role: 'Pemilik UMKM',
      created_at: new Date().toISOString(),
    });
    authRepository.insertRefreshToken.mockResolvedValue();

    const result = await authService.login({
      email: 'owner@test.id',
      password: 'password123',
    });

    expect(result.access_token).toBeTruthy();
    expect(result.refresh_token).toBeTruthy();
    expect(result.user.password_hash).toBeUndefined();
    expect(authRepository.insertRefreshToken).toHaveBeenCalledTimes(1);
  });
});
