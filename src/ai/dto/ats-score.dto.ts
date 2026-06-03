import { IsIn, IsOptional, IsString, IsNotEmpty, IsObject, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AtsScoreDto {
  @ApiPropertyOptional({
    example: 'anthropic',
    description: 'Optional AI provider to use for this request',
    enum: ['openai', 'anthropic', 'gemini'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['openai', 'anthropic', 'gemini'])
  provider?: string;
  @ApiProperty({ description: 'Resume data object' })
  @IsNotEmpty()
  @IsObject()
  resume: Record<string, any>;

  @ApiProperty({
    example: 'Looking for a Senior React Developer with 5+ years of experience...',
    description: 'Job description to compare against',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(5000)
  jobDescription: string;
}
