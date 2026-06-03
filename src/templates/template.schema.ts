import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type TemplateDocument = Template & Document;

@Schema({ timestamps: true })
export class Template {
  @Prop({ required: true, unique: true, trim: true })
  slug: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true })
  description: string;

  @Prop({ required: true })
  category: string;

  @Prop({ required: true, trim: true })
  componentKey: string;

  @Prop({ default: false })
  isPremium: boolean;

  @Prop({ default: '' })
  thumbnail: string;

  @Prop({ default: '' })
  previewImage: string;

  @Prop({ default: 0 })
  sortOrder: number;

  @Prop({ type: Object, default: {} })
  config: Record<string, any>;

  @Prop({ type: Object, required: true })
  defaultTheme: Record<string, string>;

  @Prop({ type: [String], default: [] })
  features: string[];

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ default: 0 })
  downloads: number;

  @Prop({ default: true })
  isActive: boolean;
}

export const TemplateSchema = SchemaFactory.createForClass(Template);
TemplateSchema.index({ category: 1 });
TemplateSchema.index({ isPremium: 1 });
