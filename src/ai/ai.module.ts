import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { UsersModule } from '../users/users.module';
import { AiOrchestratorService } from './services/ai-orchestrator.service';
import { PromptBuilderService } from './services/prompt-builder.service';
import { OpenAIProvider } from './providers/openai.provider';
import { AnthropicProvider } from './providers/anthropic.provider';
import { GeminiProvider } from './providers/gemini.provider';
import { MockProvider } from './providers/mock.provider';

@Module({
  imports: [UsersModule],
  controllers: [AiController],
  providers: [
    AiService,
    AiOrchestratorService,
    PromptBuilderService,
    OpenAIProvider,
    AnthropicProvider,
    GeminiProvider,
    MockProvider,
  ],
  exports: [AiService, AiOrchestratorService],
})
export class AiModule {}
