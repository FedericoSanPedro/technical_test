import { UserRole } from '../generated/prisma/client';

/**
 * Usuarios iniciales que pide el enunciado. Son credenciales de demostración
 * para evaluar la prueba: en la base solo se guarda el hash bcrypt.
 * La carga los crea si no existen y nunca pisa uno existente (no re-hashea).
 */
export const SEED_USERS: readonly {
  email: string;
  password: string;
  role: UserRole;
}[] = [
  { email: 'admin@prueba.local', password: 'Admin123!', role: UserRole.admin },
  { email: 'manager@prueba.local', password: 'Manager123!', role: UserRole.manager },
];
