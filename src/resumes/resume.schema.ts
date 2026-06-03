import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ResumeDocument = Resume & Document;

@Schema({ _id: false })
export class PersonalInfo {
  @Prop() firstName: string;
  @Prop() lastName: string;
  @Prop() email: string;
  @Prop() phone: string;
  @Prop() location: string;
  @Prop() website: string;
  @Prop() linkedin: string;
  @Prop() github: string;
  @Prop() title: string;
  @Prop() summary: string;
}

@Schema({ _id: false })
export class ExperienceItem {
  @Prop() id: string;
  @Prop() company: string;
  @Prop() position: string;
  @Prop() location: string;
  @Prop() startDate: string;
  @Prop() endDate: string;
  @Prop() current: boolean;
  @Prop([String]) responsibilities: string[];
  @Prop() description: string;
}

@Schema({ _id: false })
export class EducationItem {
  @Prop() id: string;
  @Prop() institution: string;
  @Prop() degree: string;
  @Prop() field: string;
  @Prop() startDate: string;
  @Prop() endDate: string;
  @Prop() gpa: string;
  @Prop() description: string;
}

@Schema({ _id: false })
export class ProjectItem {
  @Prop() id: string;
  @Prop() name: string;
  @Prop() description: string;
  @Prop([String]) technologies: string[];
  @Prop() url: string;
  @Prop() github: string;
  @Prop() startDate: string;
  @Prop() endDate: string;
}

@Schema({ _id: false })
export class CertificationItem {
  @Prop() id: string;
  @Prop() name: string;
  @Prop() issuer: string;
  @Prop() date: string;
  @Prop() url: string;
  @Prop() credentialId: string;
}

@Schema({ _id: false })
export class SkillCategory {
  @Prop() id: string;
  @Prop() category: string;
  @Prop([String]) skills: string[];
}

@Schema({ _id: false })
export class SocialLink {
  @Prop() platform: string;
  @Prop() url: string;
  @Prop() label: string;
}

@Schema({ _id: false })
export class LanguageItem {
  @Prop() id: string;
  @Prop() name: string;
  @Prop() proficiency: string;
}

@Schema({ _id: false })
export class ResumeSections {
  @Prop({ type: Object }) personal: PersonalInfo;
  @Prop() summary: string;
  @Prop([Object]) skills: SkillCategory[];
  @Prop([Object]) experience: ExperienceItem[];
  @Prop([Object]) projects: ProjectItem[];
  @Prop([Object]) education: EducationItem[];
  @Prop([Object]) certifications: CertificationItem[];
  @Prop([String]) achievements: string[];
  @Prop([Object]) social: SocialLink[];
  @Prop([Object]) socials: SocialLink[];
  @Prop([Object]) languages: LanguageItem[];
}

@Schema({ _id: false })
export class ResumeTheme {
  @Prop({ default: '#2563eb' }) primaryColor: string;
  @Prop({ default: '#1e293b' }) secondaryColor: string;
  @Prop({ default: '#64748b' }) accentColor: string;
  @Prop({ default: '#ffffff' }) backgroundColor: string;
  @Prop({ default: 'Inter' }) font: string;
  @Prop({ default: 'normal' }) spacing: string;
  @Prop({ default: 'A4' }) pageSize: string;
}

@Schema({ _id: false })
export class ResumeVersion {
  @Prop({ required: true }) version: number;
  @Prop({ required: true }) createdAt: Date;
  @Prop() label: string;
  @Prop({ type: Object }) sections: ResumeSections;
  @Prop({ type: Object }) theme: ResumeTheme;
}

@Schema({ timestamps: true })
export class Resume {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ default: 'modern' })
  template: string;

  @Prop({ type: Object })
  sections: ResumeSections;

  @Prop({ type: Object })
  theme: ResumeTheme;

  @Prop({ default: false })
  isPublic: boolean;

  @Prop({ default: null, unique: true, sparse: true })
  publicSlug: string;

  @Prop({ default: 1 })
  version: number;

  @Prop([Object])
  versions: ResumeVersion[];

  @Prop({ default: 0, min: 0, max: 100 })
  atsScore: number;

  @Prop({ default: 0 })
  downloadCount: number;

  createdAt: Date;
  updatedAt: Date;
}

export const ResumeSchema = SchemaFactory.createForClass(Resume);

// Indexes
ResumeSchema.index({ userId: 1, createdAt: -1 });
// Ensure publicSlug uses a sparse unique index so null values don't collide
ResumeSchema.index({ publicSlug: 1 }, { unique: true, sparse: true });
ResumeSchema.index({ isPublic: 1 });
