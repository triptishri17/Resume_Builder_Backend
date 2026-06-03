import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GrammarDto {
  @ApiProperty({ description: 'Text to improve' })
  @IsString()
  @MinLength(1)
  @MaxLength(20000)
  text: string;

  @ApiPropertyOptional({ enum: ['openai', 'anthropic', 'gemini'] })
  @IsOptional()
  @IsString()
  provider?: string;
}
