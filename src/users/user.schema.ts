import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserDocument = User & Document;

export enum UserRole {
  FREE = 'free',
  PRO = 'pro',
  ENTERPRISE = 'enterprise',
}

export enum SubscriptionStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  CANCELLED = 'cancelled',
  PAST_DUE = 'past_due',
  TRIALING = 'trialing',
}

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true, select: false })
  password: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ default: null })
  avatar: string;

  @Prop({ type: String, enum: UserRole, default: UserRole.FREE })
  role: UserRole;

  @Prop({ default: 'free' })
  plan: string;

  @Prop({ default: false })
  isEmailVerified: boolean;

  @Prop({ default: null })
  subscriptionId: string;

  @Prop({
    type: String,
    enum: SubscriptionStatus,
    default: SubscriptionStatus.INACTIVE,
  })
  subscriptionStatus: SubscriptionStatus;

  @Prop({ default: null })
  stripeCustomerId: string;

  @Prop({ default: null })
  subscriptionCurrentPeriodEnd: Date;

  @Prop({ default: null })
  subscriptionCurrentPeriodStart: Date;

  @Prop({ default: null })
  billingCycle: string;

  @Prop({ default: 0 })
  downloadCount: number;

  @Prop({ default: 0 })
  aiCallCount: number;

  @Prop({ default: null })
  lastDownloadReset: Date;

  @Prop({ default: null })
  lastAiCallReset: Date;

  @Prop({ default: null })
  emailVerificationToken: string;

  @Prop({ default: null })
  passwordResetToken: string;

  @Prop({ default: null })
  passwordResetExpires: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Index for faster queries
UserSchema.index({ email: 1 });
UserSchema.index({ stripeCustomerId: 1 });
