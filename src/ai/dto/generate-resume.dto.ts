import { IsArray, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GenerateResumeDto {
  @ApiPropertyOptional({
    example: 'openai',
    description: 'Optional AI provider to use for this request',
    enum: ['openai', 'anthropic', 'gemini'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['openai', 'anthropic', 'gemini'])
  provider?: string;
  @ApiPropertyOptional({
    example: 'Generate a resume for a Senior React developer with 5 years of experience at fintech companies.',
    description: 'Optional free-form prompt. Structured fields are preferred.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  prompt: string;

  @ApiProperty({ example: 'Senior Frontend Engineer' })
  @IsString()
  jobTitle: string;

  @ApiProperty({ example: 'mid' })
  @IsString()
  experienceLevel: string;

  @ApiProperty({ example: 'FinTech' })
  @IsString()
  industry: string;

  @ApiProperty({ example: 'Senior Frontend Engineer' })
  @IsString()
  targetRole: string;

  @ApiProperty({ example: 'Frontend engineer building scalable product UIs with React and TypeScript.' })
  @IsString()
  @MaxLength(2500)
  careerSummary: string;

  @ApiPropertyOptional({ type: [String], example: ['React', 'TypeScript', 'TailwindCSS'] })
  @IsOptional()
  @IsArray()
  skills?: string[];

  @ApiPropertyOptional({ type: [String], example: ['Improved page performance by 45%', 'Led 4 engineers'] })
  @IsOptional()
  @IsArray()
  achievements?: string[];
}
