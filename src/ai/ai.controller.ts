import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiBody,
} from '@nestjs/swagger';
import { AiService } from './ai.service';
import { AiOrchestratorService } from './services/ai-orchestrator.service';
import { GenerateResumeDto } from './dto/generate-resume.dto';
import { OptimizeSectionDto } from './dto/optimize-section.dto';
import { AtsScoreDto } from './dto/ats-score.dto';
import { CoverLetterDto } from './dto/cover-letter.dto';
import { GrammarDto } from './dto/grammar.dto';
import { JwtAuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('ai')
@Controller('ai')
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly orchestrator: AiOrchestratorService,
  ) {}

  @Get('health')
  @ApiOperation({ summary: 'Check AI provider status and configuration' })
  @ApiOkResponse({
    description: 'AI provider health status including dev mode and configured providers',
    schema: {
      properties: {
        devMode: { type: 'boolean', description: 'Whether AI_DEV_MODE is enabled' },
        configuredProviders: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of configured and available AI providers',
        },
      },
    },
  })
  async getHealth() {
    const status = this.orchestrator.getHealthStatus();
    return {
      message: `AI system ${status.devMode ? '(dev mode)' : '(production)'} - ${status.configuredProviders.length} provider(s) available`,
      data: status,
    };
  }

  @Post('generate-resume')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate a complete resume from a natural language prompt' })
  @ApiOkResponse({ description: 'AI-generated resume sections JSON' })
  async generateResume(
    @Body() dto: GenerateResumeDto,
    @CurrentUser() user: any,
  ) {
    const resume = await this.aiService.generateResume(dto, user.id);
    return { message: 'Resume generated successfully', data: resume };
  }

  @Post('optimize-section')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Optimize a resume section with AI' })
  @ApiOkResponse({ description: 'Optimized section content with improvement notes' })
  async optimizeSection(
    @Body() dto: OptimizeSectionDto,
    @CurrentUser() user: any,
  ) {
    const result = await this.aiService.optimizeSection(
      dto.section,
      dto.content,
      user.id,
      dto.jobDescription,
      dto.provider,
    );
    return { message: 'Section optimized successfully', data: result };
  }

  @Post('ats-score')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Calculate ATS compatibility score for a resume' })
  @ApiOkResponse({ description: 'ATS score with matched/missing keywords and suggestions' })
  async calculateAtsScore(
    @Body() dto: AtsScoreDto,
    @CurrentUser() user: any,
  ) {
    const result = await this.aiService.calculateAtsScore(
      dto.resume,
      dto.jobDescription,
      user.id,
      dto.provider,
    );
    return { message: 'ATS score calculated', data: result };
  }

  @Post('cover-letter')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate a tailored cover letter' })
  @ApiOkResponse({ description: 'AI-generated cover letter' })
  async generateCoverLetter(
    @Body() dto: CoverLetterDto,
    @CurrentUser() user: any,
  ) {
    const result = await this.aiService.generateCoverLetter(
      dto.resumeData,
      dto.jobDescription,
      dto.companyName,
      user.id,
      dto.provider,
    );
    return { message: 'Cover letter generated successfully', data: result };
  }

  @Post('improve-resume')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Improve an entire resume with AI' })
  async improveResume(
    @Body('resume') resume: any,
    @Body('provider') provider: string,
    @CurrentUser() user: any,
  ) {
    const result = await this.aiService.improveResume(resume, user.id, provider);
    return { message: 'Resume improved successfully', data: result };
  }

  @Post('improve-grammar')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Improve grammar and clarity of text' })
  async improveGrammar(@Body() dto: GrammarDto, @CurrentUser() user: any) {
    const result = await this.aiService.improveGrammar(dto.text, user.id, dto.provider);
    return { message: 'Grammar improved', data: result };
  }

  @Post('suggest-keywords')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get ATS keyword suggestions for a job title' })
  @ApiBody({
    schema: {
      properties: {
        jobTitle: { type: 'string' },
        skills: { type: 'array', items: { type: 'string' } },
        provider: { type: 'string', enum: ['openai', 'anthropic', 'gemini'] },
      },
    },
  })
  async suggestKeywords(
    @Body('jobTitle') jobTitle: string,
    @Body('skills') skills: string[],
    @Body('provider') provider: string,
    @CurrentUser() user: any,
  ) {
    const result = await this.aiService.suggestKeywords(jobTitle, skills || [], user.id, provider);
    return { message: 'Keywords suggested', data: result };
  }
}
