import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { Resume, ResumeDocument } from './resume.schema';
import { CreateResumeDto } from './dto/create-resume.dto';
import { UpdateResumeDto } from './dto/update-resume.dto';
import { UsersService } from '../users/users.service';
import { PdfGeneratorService } from './pdf/pdf-generator.service';
import { DocumentExtractorService } from './parse';
import { AiOrchestratorService } from '../ai/services/ai-orchestrator.service';
import { normalizeResumeResponse } from '../ai/utils/ai-normalizer';

@Injectable()
export class ResumesService {
  constructor(
    @InjectModel(Resume.name) private resumeModel: Model<ResumeDocument>,
    private usersService: UsersService,
    private pdfGeneratorService: PdfGeneratorService,
    private documentExtractor: DocumentExtractorService,
    private aiOrchestrator: AiOrchestratorService,
  ) {}

  async create(userId: string, createResumeDto: CreateResumeDto): Promise<ResumeDocument> {
    const resume = new this.resumeModel({
      userId: new Types.ObjectId(userId),
      title: createResumeDto.title,
      template: createResumeDto.template || createResumeDto.templateId || 'modern',
      sections: createResumeDto.sections || {},
      theme: createResumeDto.theme || {
        primaryColor: '#2563eb',
        secondaryColor: '#1e293b',
        accentColor: '#64748b',
        backgroundColor: '#ffffff',
        font: 'Inter',
        spacing: 'normal',
        pageSize: 'A4',
      },
      versions: [],
      publicSlug: this.generateSlug(createResumeDto.title || 'resume'),
    });

    // Try saving and handle possible duplicate slug collisions by retrying a few times
    const maxAttempts = 4;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        return await resume.save();
      } catch (err: any) {
        if (err?.code === 11000 && attempt < maxAttempts - 1) {
          // regenerate slug and retry
          resume.publicSlug = this.generateSlug(createResumeDto.title || 'resume');
          continue;
        }
        if (err?.code === 11000) {
          throw new BadRequestException('Duplicate key error while creating resume');
        }
        throw err;
      }
    }
    throw new BadRequestException('Failed to create resume');
  }

  async findAll(userId: string): Promise<ResumeDocument[]> {
    return this.resumeModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ updatedAt: -1 })
      .select('-versions')
      .exec();
  }

  async findOne(id: string, userId: string): Promise<ResumeDocument> {
    const resume = await this.resumeModel.findById(id).exec();

    if (!resume) {
      throw new NotFoundException('Resume not found');
    }

    if (resume.userId.toString() !== userId) {
      throw new ForbiddenException('You do not have access to this resume');
    }

    return resume;
  }

  async update(
    id: string,
    userId: string,
    updateResumeDto: UpdateResumeDto,
  ): Promise<ResumeDocument> {
    const resume = await this.findOne(id, userId);

    // Save current version before updating
    await this.saveVersion(id, userId);

    const updated = await this.resumeModel
      .findByIdAndUpdate(
        id,
        {
          $set: {
            ...updateResumeDto,
            version: resume.version + 1,
          },
        },
        { new: true, runValidators: true },
      )
      .exec();

    return updated;
  }

  async remove(id: string, userId: string): Promise<void> {
    const resume = await this.findOne(id, userId);
    await this.resumeModel.findByIdAndDelete(id).exec();
  }

  async duplicate(id: string, userId: string): Promise<ResumeDocument> {
    const original = await this.findOne(id, userId);

    const duplicated = new this.resumeModel({
      userId: new Types.ObjectId(userId),
      title: `${original.title} (Copy)`,
      template: original.template,
      sections: original.sections,
      theme: original.theme,
      versions: [],
      version: 1,
    });

    return duplicated.save();
  }

  async publish(id: string, userId: string): Promise<ResumeDocument> {
    const resume = await this.findOne(id, userId);

    const slug = resume.publicSlug || this.generateSlug(resume.title);

    const updated = await this.resumeModel
      .findByIdAndUpdate(
        id,
        { $set: { isPublic: !resume.isPublic, publicSlug: slug } },
        { new: true },
      )
      .exec();

    return updated;
  }

  async getPublicResume(slug: string): Promise<ResumeDocument> {
    const resume = await this.resumeModel
      .findOne({ publicSlug: slug, isPublic: true })
      .exec();

    if (!resume) {
      throw new NotFoundException('Public resume not found');
    }

    return resume;
  }

  async saveVersion(id: string, userId: string): Promise<void> {
    const resume = await this.findOne(id, userId);

    const versionEntry = {
      version: resume.version,
      createdAt: new Date(),
      label: `v${resume.version}`,
      sections: resume.sections,
      theme: resume.theme,
    };

    await this.resumeModel
      .findByIdAndUpdate(id, {
        $push: {
          versions: {
            $each: [versionEntry],
            $slice: -20, // Keep last 20 versions
          },
        },
      })
      .exec();
  }

  async getVersions(id: string, userId: string) {
    const resume = await this.resumeModel
      .findById(id)
      .select('versions userId title')
      .exec();

    if (!resume) {
      throw new NotFoundException('Resume not found');
    }

    if (resume.userId.toString() !== userId) {
      throw new ForbiddenException('Access denied');
    }

    return resume.versions;
  }

  async generatePdf(id: string, userId: string, htmlSnapshot?: string): Promise<Buffer> {
    const resume = await this.findOne(id, userId);

    await this.usersService.checkDownloadLimit(userId);

    const pdfBuffer = htmlSnapshot
      ? await this.pdfGeneratorService.generateFromHtml(htmlSnapshot)
      : await this.pdfGeneratorService.generatePdf(resume);

    await this.incrementDownload(id);
    await this.usersService.incrementDownload(userId);

    return pdfBuffer;
  }

  async uploadAndParse(
    userId: string,
    file: Express.Multer.File,
    title?: string,
  ): Promise<ResumeDocument> {
    await this.usersService.checkAiLimit(userId);

    const rawText = await this.documentExtractor.extractFromUpload(file);
    const parsed = await this.aiOrchestrator.parseResumeText(rawText);
    await this.usersService.incrementAiCall(userId);

    const normalized = normalizeResumeResponse(parsed);
    const sections = normalized.sections;
    const fileTitle =
      title ||
      file.originalname?.replace(/\.(pdf|docx)$/i, '').trim() ||
      'Imported Resume';

    return this.create(userId, {
      title: fileTitle,
      template: normalized.metadata?.templateSuggestion || 'modern',
      sections,
    });
  }

  async incrementDownload(id: string): Promise<void> {
    await this.resumeModel
      .findByIdAndUpdate(id, { $inc: { downloadCount: 1 } })
      .exec();
  }

  async updateAtsScore(id: string, score: number): Promise<void> {
    await this.resumeModel
      .findByIdAndUpdate(id, { $set: { atsScore: score } })
      .exec();
  }

  async getDashboardStats(userId: string) {
    const userObjectId = new Types.ObjectId(userId);
    const resumes = await this.resumeModel.find({ userId: userObjectId }).select('title template updatedAt createdAt downloadCount atsScore').lean().exec();

    const totalResumes = resumes.length;
    const totalDownloads = resumes.reduce((sum, resume) => sum + (resume.downloadCount || 0), 0);
    const averageAtsScore =
      totalResumes > 0
        ? Math.round(resumes.reduce((sum, resume) => sum + (resume.atsScore || 0), 0) / totalResumes)
        : 0;

    const recentResumes = resumes
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 5)
      .map((resume) => ({
        id: resume._id,
        title: resume.title,
        template: resume.template,
        updatedAt: resume.updatedAt,
      }));

    const templateUsage = resumes.reduce<Record<string, number>>((acc, resume) => {
      acc[resume.template || 'modern'] = (acc[resume.template || 'modern'] || 0) + 1;
      return acc;
    }, {});

    return {
      totalResumes,
      totalDownloads,
      averageAtsScore,
      recentResumes,
      templateUsage,
    };
  }

  private generateSlug(title: string): string {
    const base = title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 50);
    return `${base}-${uuidv4().substring(0, 8)}`;
  }
}
