import { IsString, IsOptional, IsObject, IsBoolean, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateResumeDto {
  @ApiPropertyOptional({ example: 'Updated Resume Title' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ example: 'ats-friendly' })
  @IsOptional()
  @IsString()
  template?: string;

  @ApiPropertyOptional({ description: 'Resume sections data' })
  @IsOptional()
  @IsObject()
  sections?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Resume theme configuration' })
  @IsOptional()
  @IsObject()
  theme?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Whether the resume is publicly accessible' })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}
