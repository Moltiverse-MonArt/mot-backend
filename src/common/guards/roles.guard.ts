import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const agent = request.agent;

    if (!agent) {
      throw new ForbiddenException('Authentication required');
    }

    if (!requiredRoles.includes(agent.role)) {
      throw new ForbiddenException(
        `This endpoint requires role: ${requiredRoles.join(' or ')}. Your role: ${agent.role}`,
      );
    }

    return true;
  }
}
