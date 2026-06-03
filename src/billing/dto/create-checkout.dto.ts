import { IsNotEmpty, IsString, IsIn, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCheckoutDto {
  @IsOptional()
  @IsString()
  provider?: 'stripe' | 'razorpay';

  @ApiProperty({
    example: 'pro',
    enum: ['pro', 'enterprise'],
    description: 'Plan ID to upgrade to',
  })
  @IsNotEmpty({ message: 'planId is required' })
  @IsString({ message: 'planId must be a string' })
  @IsIn(['pro', 'enterprise'], {
    message: 'planId must be either "pro" or "enterprise"',
  })
  planId: string;

  @ApiProperty({
    example: 'monthly',
    enum: ['monthly', 'yearly'],
    description: 'Billing interval',
  })
  @IsNotEmpty({ message: 'interval is required' })
  @IsString({ message: 'interval must be a string' })
  @IsIn(['monthly', 'yearly'], {
    message: 'interval must be either "monthly" or "yearly"',
  })
  interval: 'monthly' | 'yearly';
}
