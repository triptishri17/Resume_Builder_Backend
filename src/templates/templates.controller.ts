import {
  Controller,
  Get,
  Param,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { TemplatesService } from './templates.service';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('templates')
@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Get all available resume templates' })
  @ApiQuery({ name: 'category', required: false })
  @ApiOkResponse({ description: 'List of all templates with metadata' })
  async findAll(@Query('category') category?: string, @Req() req?: Request) {
    const userPlan = (req as any)?.user?.plan;
    const templates = category
      ? await this.templatesService.getByCategory(category, userPlan)
      : await this.templatesService.getAll(userPlan);

    return { message: 'Templates retrieved successfully', data: templates };
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get a specific template by ID' })
  @ApiParam({ name: 'id', description: 'Template slug (e.g. modern, ats-friendly)' })
  async findOne(@Param('id') id: string, @Req() req?: Request) {
    const userPlan = (req as any)?.user?.plan;
    const template = await this.templatesService.getById(id, userPlan);
    return { message: 'Template retrieved successfully', data: template };
  }
}
