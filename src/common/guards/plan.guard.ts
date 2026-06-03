import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PLANS_KEY } from '../decorators/roles.decorator';

@Injectable()
export class PlanGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPlans = this.reflector.getAllAndOverride<string[]>(PLANS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPlans) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    const userPlan = user.role || 'free';
    const planHierarchy = { free: 0, pro: 1, enterprise: 2 };

    const hasRequiredPlan = requiredPlans.some((plan) => {
      return planHierarchy[userPlan] >= planHierarchy[plan];
    });

    if (!hasRequiredPlan) {
      throw new ForbiddenException(
        `This feature requires a ${requiredPlans.join(' or ')} plan. Please upgrade your subscription.`,
      );
    }

    return true;
  }
}
