import {
  Injectable,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { readFile } from 'fs/promises';
import { extname } from 'path';
import * as mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

@Injectable()
export class DocumentExtractorService {
  private readonly logger = new Logger(DocumentExtractorService.name);

  /**
   * Extract text from a file on disk (PDF or DOCX).
   */
  async extractText(filePath: string): Promise<string> {
    if (!filePath?.trim()) {
      throw new BadRequestException('File path is required');
    }

    let buffer: Buffer;
    try {
      buffer = await readFile(filePath);
    } catch (error) {
      this.logger.error(
        `Failed to read file at path: ${filePath}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new BadRequestException('Could not read the file from disk');
    }

    if (buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestException('File exceeds 10MB limit');
    }

    const extension = extname(filePath).toLowerCase();
    return this.routeByType(buffer, extension, filePath);
  }

  /**
   * Extract text from an in-memory Multer upload (used by upload endpoint).
   */
  async extractFromUpload(file: Express.Multer.File): Promise<string> {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Uploaded file is empty');
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException('File exceeds 10MB limit');
    }

    const extension = extname(file.originalname || '').toLowerCase();
    const mime = file.mimetype?.toLowerCase() || '';

    if (mime === 'application/pdf' || extension === '.pdf') {
      return this.extractFromPdf(file.buffer);
    }

    if (
      mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      extension === '.docx'
    ) {
      return this.extractFromDocx(file.buffer);
    }

    throw new BadRequestException('Unsupported file type. Upload PDF or DOCX only.');
  }

  async extractFromPdf(buffer: Buffer): Promise<string> {
    this.validateBuffer(buffer);

    let parser: PDFParse | null = null;
    try {
      parser = new PDFParse({ data: buffer });
      const result = await parser.getText();
      const text = (result?.text || '').trim();

      if (!text) {
        throw new BadRequestException('Could not extract text from PDF');
      }

      return text;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.logger.error(
        'PDF parsing failed',
        error instanceof Error ? error.stack : String(error),
      );
      throw new BadRequestException('Invalid or unreadable PDF file');
    } finally {
      if (parser) {
        await parser.destroy().catch((destroyError) => {
          this.logger.warn(
            'PDF parser cleanup failed',
            destroyError instanceof Error ? destroyError.message : String(destroyError),
          );
        });
      }
    }
  }

  async extractFromDocx(buffer: Buffer): Promise<string> {
    this.validateBuffer(buffer);

    try {
      const result = await mammoth.extractRawText({ buffer });
      const text = (result?.value || '').trim();

      if (!text) {
        throw new BadRequestException('Could not extract text from DOCX');
      }

      return text;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.logger.error(
        'DOCX parsing failed',
        error instanceof Error ? error.stack : String(error),
      );
      throw new BadRequestException('Invalid or unreadable DOCX file');
    }
  }

  private validateBuffer(buffer: Buffer): void {
    if (!buffer?.length) {
      throw new BadRequestException('File buffer is empty');
    }
    if (buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestException('File exceeds 10MB limit');
    }
  }

  private routeByType(buffer: Buffer, extension: string, label: string): Promise<string> {
    const lower = label.toLowerCase();

    if (extension === '.pdf' || lower.endsWith('.pdf')) {
      return this.extractFromPdf(buffer);
    }

    if (extension === '.docx' || lower.endsWith('.docx')) {
      return this.extractFromDocx(buffer);
    }

    throw new BadRequestException('Unsupported file type. Upload PDF or DOCX only.');
  }
}
