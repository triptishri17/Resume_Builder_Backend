import { IsString, IsNotEmpty, IsOptional, IsObject, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateResumeDto {
  @ApiProperty({ example: 'My Software Engineer Resume' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ example: 'modern' })
  @IsOptional()
  @IsString()
  template?: string;

  @ApiPropertyOptional({ example: 'modern', description: 'Alias for template' })
  @IsOptional()
  @IsString()
  templateId?: string;

  @ApiPropertyOptional({ description: 'Resume sections data' })
  @IsOptional()
  @IsObject()
  sections?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Resume theme configuration' })
  @IsOptional()
  @IsObject()
  theme?: Record<string, any>;
}
