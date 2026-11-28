import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marca un endpoint como público (sin token). Todo lo demás exige JWT:
 * la autenticación es opt-out, así un endpoint nuevo nunca queda abierto por olvido.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
