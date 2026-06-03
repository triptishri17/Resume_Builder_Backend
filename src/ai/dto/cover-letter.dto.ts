import { IsIn, IsOptional, IsString, IsNotEmpty, IsObject, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CoverLetterDto {
  @ApiPropertyOptional({
    example: 'openai',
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
  resumeData: Record<string, any>;

  @ApiProperty({
    example: 'We are looking for a passionate Senior Engineer to join our team...',
    description: 'Job description',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(5000)
  jobDescription: string;

  @ApiProperty({ example: 'Acme Corp', description: 'Name of the target company' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  companyName: string;
}
