import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Credenciales en el body de un POST, nunca en la URL. */
export class LoginDto {
  @IsNotEmpty({ message: 'email es obligatorio' })
  @IsEmail({}, { message: 'email debe ser un email válido' })
  @MaxLength(255, { message: 'email supera los 255 caracteres' })
  email: string;

  @IsString({ message: 'password debe ser texto' })
  @IsNotEmpty({ message: 'password es obligatorio' })
  // bcrypt solo considera los primeros 72 bytes: más largo no aporta y se rechaza.
  @MaxLength(72, { message: 'password supera los 72 caracteres' })
  password: string;
}
