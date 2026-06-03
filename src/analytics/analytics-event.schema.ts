import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type AnalyticsEventDocument = AnalyticsEvent & Document;

@Schema({ timestamps: true })
export class AnalyticsEvent {
  @Prop({ required: true, type: Types.ObjectId, ref: 'User' })
  userId: Types.ObjectId;

  @Prop({ required: true })
  event: string;

  @Prop({ type: Object })
  metadata: Record<string, any>;

  @Prop()
  resumeId: string;

  @Prop()
  ip: string;

  @Prop()
  userAgent: string;
}

export const AnalyticsEventSchema = SchemaFactory.createForClass(AnalyticsEvent);
