import { Module } from '@nestjs/common';
import { UsersService } from './users.service';

/** Sin endpoints: los usuarios se crean con el comando de carga. */
@Module({
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
