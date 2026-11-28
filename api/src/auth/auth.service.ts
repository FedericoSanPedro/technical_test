import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { EnvironmentVariables } from '../config/env.validation';
import { UsersService } from '../users/users.service';
import { JwtPayload } from './jwt-payload';

/** Mensaje único: no revela si falló el usuario o la contraseña. */
export const INVALID_CREDENTIALS = 'Credenciales inválidas';

@Injectable()
export class AuthService implements OnModuleInit {
  /** Hash de relleno para comparar cuando el usuario no existe (ver login). */
  private dummyHash?: Promise<string>;

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  /** Se precalcula al arrancar: si no, el primer login fallido tardaría el doble. */
  async onModuleInit(): Promise<void> {
    await this.getDummyHash();
  }

  async login(email: string, password: string): Promise<{ accessToken: string }> {
    const user = await this.users.findByEmail(email);

    // Si el usuario no existe se compara igual contra un hash de relleno, para
    // que la respuesta tarde lo mismo y no se pueda averiguar qué emails existen.
    const valid = await compare(password, user?.passwordHash ?? (await this.getDummyHash()));
    if (!user || !valid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role };
    return { accessToken: await this.jwt.signAsync(payload) };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= hash(
      'relleno-para-igualar-tiempos',
      this.config.get('BCRYPT_ROUNDS', { infer: true }),
    );
    return this.dummyHash;
  }
}
