import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const PLANS_KEY = 'plans';

export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
export const RequirePlan = (...plans: string[]) => SetMetadata(PLANS_KEY, plans);
