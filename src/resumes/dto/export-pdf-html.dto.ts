import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ExportPdfHtmlDto {
  @ApiProperty({ description: 'HTML snapshot of the resume preview' })
  @IsString()
  @MaxLength(500000)
  html: string;

  @ApiPropertyOptional({ example: 'My Resume' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;
}
