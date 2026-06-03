import { Injectable, NotFoundException, ForbiddenException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Template, TemplateDocument } from './template.schema';
import { TEMPLATE_REGISTRY } from './template-registry';

@Injectable()
export class TemplatesService implements OnModuleInit {
  constructor(
    @InjectModel(Template.name) private templateModel: Model<TemplateDocument>,
  ) {}

  async onModuleInit() {
    await this.seedTemplates();
  }

  private async seedTemplates() {
    for (const template of TEMPLATE_REGISTRY) {
      await this.templateModel.updateOne(
        { slug: template.id },
        {
          $set: {
            name: template.name,
            description: template.description,
            category: template.category,
            componentKey: template.componentKey,
            isPremium: template.isPremium,
            thumbnail: template.thumbnail,
            defaultTheme: template.defaultTheme,
            features: template.features,
            tags: template.tags,
            isActive: true,
          },
          $setOnInsert: {
            slug: template.id,
            downloads: 0,
          },
        },
        { upsert: true },
      );
    }
    const count = await this.templateModel.countDocuments({ isActive: true });
    console.log(`📄 Templates synced in MongoDB (${count} templates)`);
  }

  private isPremiumLocked(isPremium: boolean, userPlan?: string): boolean {
    if (!isPremium) return false;
    return !userPlan || userPlan === 'free';
  }

  async getAll(userPlan?: string) {
    const templates = await this.templateModel
      .find({ isActive: true })
      .sort({ isPremium: 1, name: 1 })
      .lean()
      .exec();

    return templates.map((template) => ({
      id: template.slug,
      _id: template._id.toString(),
      name: template.name,
      description: template.description,
      category: template.category,
      componentKey: template.componentKey,
      isPremium: template.isPremium,
      thumbnail: template.thumbnail,
      defaultTheme: template.defaultTheme,
      features: template.features,
      tags: template.tags,
      downloads: template.downloads,
      locked: this.isPremiumLocked(template.isPremium, userPlan),
    }));
  }

  async getById(id: string, userPlan?: string) {
    const template = await this.templateModel.findOne({ slug: id, isActive: true }).lean().exec();

    if (!template) {
      throw new NotFoundException(`Template '${id}' not found`);
    }

    if (this.isPremiumLocked(template.isPremium, userPlan)) {
      throw new ForbiddenException(
        `Template '${template.name}' requires a Pro or Enterprise subscription. Please upgrade your plan.`,
      );
    }

    return {
      id: template.slug,
      _id: template._id.toString(),
      name: template.name,
      description: template.description,
      category: template.category,
      componentKey: template.componentKey,
      isPremium: template.isPremium,
      thumbnail: template.thumbnail,
      defaultTheme: template.defaultTheme,
      features: template.features,
      tags: template.tags,
      downloads: template.downloads,
    };
  }

  async getByCategory(category: string, userPlan?: string) {
    const templates = await this.getAll(userPlan);
    return templates.filter((t) => t.category === category);
  }
}
