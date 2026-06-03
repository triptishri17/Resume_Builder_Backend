import { IsIn, IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OptimizeSectionDto {
  @ApiPropertyOptional({
    example: 'gemini',
    description: 'Optional AI provider to use for this request',
    enum: ['openai', 'anthropic', 'gemini'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['openai', 'anthropic', 'gemini'])
  provider?: string;

  @ApiProperty({
    example: 'summary',
    description: 'Section to optimize (summary, experience, skills, etc.)',
  })
  @IsNotEmpty()
  @IsString()
  section: string;

  @ApiProperty({
    example: 'Experienced developer with 5 years in React',
    description: 'Current section content',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(5000)
  content: string;

  @ApiPropertyOptional({
    example: 'Looking for a Senior Frontend Developer with React and TypeScript expertise',
    description: 'Job description to optimize against',
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  jobDescription?: string;
}
