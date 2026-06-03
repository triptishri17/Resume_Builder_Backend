import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ResumesController } from './resumes.controller';
import { ResumesService } from './resumes.service';
import { Resume, ResumeSchema } from './resume.schema';
import { PdfGeneratorService } from './pdf/pdf-generator.service';
import { DocumentExtractorService } from './parse';
import { UsersModule } from '../users/users.module';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Resume.name, schema: ResumeSchema }]),
    UsersModule,
    forwardRef(() => AiModule),
  ],
  controllers: [ResumesController],
  providers: [ResumesService, PdfGeneratorService, DocumentExtractorService],
  exports: [ResumesService, DocumentExtractorService],
})
export class ResumesModule {}
