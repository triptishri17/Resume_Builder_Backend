import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Res,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiParam,
} from '@nestjs/swagger';
import { ResumesService } from './resumes.service';
import { CreateResumeDto } from './dto/create-resume.dto';
import { UpdateResumeDto } from './dto/update-resume.dto';
import { JwtAuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { SkipTransform } from '../common/decorators/skip-transform.decorator';
import { ExportPdfHtmlDto } from './dto/export-pdf-html.dto';

@ApiTags('resumes')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('resumes')
export class ResumesController {
  constructor(private readonly resumesService: ResumesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new resume' })
  @ApiCreatedResponse({ description: 'Resume created successfully' })
  async create(
    @CurrentUser() user: any,
    @Body() createResumeDto: CreateResumeDto,
  ) {
    const resume = await this.resumesService.create(user.id, createResumeDto);
    return { message: 'Resume created successfully', data: resume };
  }

  @Get()
  @ApiOperation({ summary: 'Get all resumes for the authenticated user' })
  @ApiOkResponse({ description: 'List of user resumes' })
  async findAll(@CurrentUser() user: any) {
    const resumes = await this.resumesService.findAll(user.id);
    return { message: 'Resumes retrieved successfully', data: resumes };
  }

  @Get('stats/dashboard')
  @ApiOperation({ summary: 'Get dashboard analytics for authenticated user' })
  async getDashboardStats(@CurrentUser() user: any) {
    const stats = await this.resumesService.getDashboardStats(user.id);
    return { message: 'Dashboard stats retrieved', data: stats };
  }

  @Public()
  @Get('public/:slug')
  @ApiOperation({ summary: 'Get a publicly shared resume by slug' })
  @ApiParam({ name: 'slug', description: 'Public resume slug' })
  async getPublicResume(@Param('slug') slug: string) {
    const resume = await this.resumesService.getPublicResume(slug);
    return { message: 'Public resume retrieved', data: resume };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific resume by ID' })
  @ApiParam({ name: 'id', description: 'Resume ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    const resume = await this.resumesService.findOne(id, user.id);
    return { message: 'Resume retrieved successfully', data: resume };
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a resume' })
  @ApiParam({ name: 'id', description: 'Resume ID' })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() updateResumeDto: UpdateResumeDto,
  ) {
    const resume = await this.resumesService.update(id, user.id, updateResumeDto);
    return { message: 'Resume updated successfully', data: resume };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a resume' })
  @ApiParam({ name: 'id', description: 'Resume ID' })
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    await this.resumesService.remove(id, user.id);
    return { message: 'Resume deleted successfully', data: null };
  }

  @Post(':id/duplicate')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Duplicate a resume' })
  @ApiParam({ name: 'id', description: 'Resume ID to duplicate' })
  async duplicate(@Param('id') id: string, @CurrentUser() user: any) {
    const resume = await this.resumesService.duplicate(id, user.id);
    return { message: 'Resume duplicated successfully', data: resume };
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Toggle public sharing for a resume' })
  @ApiParam({ name: 'id', description: 'Resume ID' })
  async publish(@Param('id') id: string, @CurrentUser() user: any) {
    const resume = await this.resumesService.publish(id, user.id);
    return {
      message: resume.isPublic ? 'Resume published successfully' : 'Resume unpublished',
      data: { isPublic: resume.isPublic, publicSlug: resume.publicSlug },
    };
  }

  @Get(':id/versions')
  @ApiOperation({ summary: 'Get version history of a resume' })
  @ApiParam({ name: 'id', description: 'Resume ID' })
  async getVersions(@Param('id') id: string, @CurrentUser() user: any) {
    const versions = await this.resumesService.getVersions(id, user.id);
    return { message: 'Versions retrieved successfully', data: versions };
  }

  @Post('upload')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Upload and parse a resume file (PDF or DOCX)' })
  async uploadResume(
    @CurrentUser() user: any,
    @UploadedFile() file: Express.Multer.File,
    @Body('title') title?: string,
  ) {
    const resume = await this.resumesService.uploadAndParse(user.id, file, title);
    return { message: 'Resume uploaded and parsed successfully', data: resume };
  }

  @Post(':id/download')
  @HttpCode(HttpStatus.OK)
  @SkipTransform()
  @ApiOperation({ summary: 'Download resume as PDF (plan-gated)' })
  @ApiParam({ name: 'id', description: 'Resume ID' })
  async downloadPdf(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() body: ExportPdfHtmlDto | undefined,
    @Res() res: Response,
  ) {
    const pdfBuffer = await this.resumesService.generatePdf(id, user.id, body?.html);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="resume-${id}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });

    res.end(pdfBuffer);
  }
}
