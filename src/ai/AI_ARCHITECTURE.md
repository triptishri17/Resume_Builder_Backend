# Production-Grade AI Provider Architecture

This document explains the resilient, fault-tolerant AI provider orchestration system for the Resume Builder backend.

## Quick Start

### Development (No API Keys Required)
```bash
# .env
AI_DEV_MODE=true
```
All AI features use the mock provider, returning realistic sample data instantly.

### Production (With API Keys)
```bash
# .env
AI_DEV_MODE=false
DEFAULT_AI_PROVIDER=anthropic
AI_FALLBACK_ORDER=anthropic,gemini,openai
ANTHROPIC_API_KEY=sk-ant-...
GEMINI_API_KEY=AIza...
OPENAI_API_KEY=sk-proj-...
```
The system tries providers in the specified fallback order, with automatic retry and graceful degradation.

## Architecture Overview

### 1. Provider Layer
Each AI provider implements a common interface with 8 methods:
- `generateResume()` - Create resume from prompts
- `improveResume()` - Enhance entire resume
- `generateSummary()` - Create professional summary
- `optimizeSection()` - Improve specific sections
- `calculateAtsScore()` - Compute ATS compatibility
- `generateCoverLetter()` - Create cover letter
- `improveGrammar()` - Fix grammar and clarity
- `suggestKeywords()` - Get ATS keywords

**Supported Providers:**
- OpenAI (gpt-4o)
- Anthropic Claude (claude-3.5-sonnet)
- Google Gemini (gemini-1.5-pro)
- Mock (development/testing only)

### 2. Orchestrator Service
Central component managing:
- **Provider Selection**: Chooses best available provider
- **Fallback Logic**: Tries providers in configured order
- **Retry Logic**: 2 attempts per provider with exponential backoff
- **Error Handling**: Clear messages and detailed logging
- **Health Status**: Tracks configured providers

```typescript
// Example: Generate resume with automatic fallback
const result = await orchestrator.generateResume(dto);
// Tries: anthropic → gemini → openai → mock (if dev mode)
// Returns first successful response or clear error
```

### 3. Configuration System
Environment variables control behavior:

| Variable | Default | Purpose |
|----------|---------|---------|
| `AI_DEV_MODE` | false | Use mock provider for testing |
| `DEFAULT_AI_PROVIDER` | anthropic | Initial provider to try |
| `AI_FALLBACK_ORDER` | anthropic,gemini,openai | Fallback sequence |
| `ANTHROPIC_API_KEY` | (required) | Anthropic credentials |
| `GEMINI_API_KEY` | (required) | Google credentials |
| `OPENAI_API_KEY` | (required) | OpenAI credentials |

### 4. Mock Provider
Perfect for development and CI/CD:
- Returns realistic sample data matching real provider signatures
- Simulates network latency (150-300ms)
- No API calls or costs
- Enabled automatically when `AI_DEV_MODE=true`

Example response:
```json
{
  "sections": {
    "personal": { "fullName": "John Doe", "email": "john@example.com", ... },
    "summary": "Experienced professional with proven track record...",
    "experience": [ { "company": "Tech Company Inc", ... } ],
    "skills": ["Communication", "Problem Solving", ...],
    ...
  },
  "metadata": { "templateSuggestion": "modern", "completionScore": 85 }
}
```

## Error Handling

### Configuration Validation
The system validates API keys at:
- **Startup**: Logs available providers
- **Per Request**: Checks provider configuration
- **Gracefully Fails**: Uses fallback or helpful error message

### Key Validation Rules
- Minimum 12 characters
- Rejects placeholder text: 'your-', 'sk-your-', 'placeholder', 'xxx', etc.
- Checks both camelCase config paths and UPPERCASE env vars

### Error Message Examples

**No API Keys Configured (Dev Mode OFF)**
```
"No AI providers are configured. Set ANTHROPIC_API_KEY, GEMINI_API_KEY, or OPENAI_API_KEY in backend/.env"
```

**All Providers Attempted and Failed**
```
"AI request failed (generateResume). Attempted: anthropic, gemini, openai. Configure valid API keys or retry later."
```

**With Dev Mode Available**
```
"...or enable AI_DEV_MODE for testing."
```

## API Endpoints

### Health Check (Public)
```bash
GET /ai/health
```
Returns provider status without authentication:
```json
{
  "message": "AI system (dev mode) - 1 provider(s) available",
  "data": {
    "devMode": true,
    "configuredProviders": ["mock"]
  }
}
```

### AI Operations (Protected by JWT)
All AI endpoints require authentication and follow pattern:
```bash
POST /ai/{operation}
Authorization: Bearer {jwt_token}
Content-Type: application/json
```

Available operations:
- `generate-resume` - Create new resume
- `improve-resume` - Enhance existing resume
- `optimize-section` - Improve specific section
- `ats-score` - Calculate ATS compatibility
- `cover-letter` - Generate cover letter
- `improve-grammar` - Fix text
- `suggest-keywords` - Get job keywords

## Provider Selection Logic

```
Request arrives
    ↓
[Check AI_DEV_MODE]
    ├─ TRUE → Use Mock Provider
    └─ FALSE ↓
      [Get configured providers]
          ├─ If none → Error with instructions
          └─ If available ↓
            [Try in fallback order]
                ├─ Attempt 1 (with retry) ↓
                ├─ Success? → Return result ✅
                ├─ Fail? → Try next provider ↓
                └─ All failed? → Clear error ❌
```

## Configuration Scenarios

### Scenario 1: Development
```bash
AI_DEV_MODE=true
# All other keys can be placeholder/unset
```
**Result**: Instant testing with mock provider ✅

### Scenario 2: Single Production Provider
```bash
AI_DEV_MODE=false
ANTHROPIC_API_KEY=sk-ant-{valid_key}
# GEMINI_API_KEY and OPENAI_API_KEY unset
```
**Result**: Uses Anthropic only, clear error if unavailable ✅

### Scenario 3: Resilient Production
```bash
AI_DEV_MODE=false
ANTHROPIC_API_KEY=sk-ant-{valid_key}
GEMINI_API_KEY=AIza{valid_key}
OPENAI_API_KEY=sk-proj-{valid_key}
AI_FALLBACK_ORDER=anthropic,gemini,openai
```
**Result**: Tries Anthropic → falls back to Gemini → falls back to OpenAI ✅

### Scenario 4: Emergency Mode
```bash
AI_DEV_MODE=false
# No valid API keys
```
**Result**: Clear error message guiding operator to fix configuration ✅

## Logging and Monitoring

The orchestrator logs:
- Provider selection: `"Attempting generateResume with provider=anthropic"`
- Retries: `"Attempt 1/2 failed for anthropic: {...}. Retrying..."`
- Success: `"Successfully completed generateResume with anthropic in 2543ms"`
- Fallback: `"Failed with anthropic. Trying next provider..."`
- Final failure: `"AI request failed (generateResume). Attempted: anthropic, gemini, openai."`

Enable full logging in `.env`:
```bash
LOG_LEVEL=debug  # Shows all orchestrator decisions
```

## Performance Characteristics

- **Mock Provider**: 150-300ms (simulated)
- **Real Providers**: 1-5 seconds (depends on network/model)
- **Retry Logic**: 2 attempts per provider × ~2 sec per attempt = ~4 sec total per provider
- **Fallback Chain**: 3 providers × 4 sec = ~12 sec worst case (but capped by client timeout)

## Integration with Frontend

The frontend can:
1. Check `/ai/health` to see if providers are configured
2. Display helpful message if provider unavailable
3. Show which provider was used (in response metadata)
4. Gracefully handle 503 Service Unavailable responses

Example frontend handler:
```typescript
try {
  const result = await aiService.generateResume(data);
  // Use result with provider info
} catch (error) {
  if (error.status === 503) {
    // Show: "AI features temporarily unavailable. Check configuration."
    // Or: "Enable AI_DEV_MODE for testing."
  }
}
```

## Troubleshooting

### Issue: "No AI providers configured"
**Solution**: 
- Development: Set `AI_DEV_MODE=true` in `.env`
- Production: Add valid `ANTHROPIC_API_KEY` (or other provider key) to `.env`

### Issue: "All providers failed"
**Solutions**:
- Check API key validity (not placeholder text)
- Verify network connectivity to provider endpoints
- Check provider API quotas/limits
- Enable `LOG_LEVEL=debug` to see detailed errors
- Try fall back to mock provider for testing

### Issue: One provider works, others fail
**Solution**: This is expected behavior! The orchestrator will use the working provider. Verify failed provider keys and quotas if needed.

### Issue: Performance is slow
**Solution**: 
- Consider using faster provider (mock > Gemini > Claude > GPT-4)
- Reduce `ai.callTimeouts` if API is hanging
- Monitor provider health with `/ai/health` endpoint

## Migration Guide

### Upgrading from old AI system
1. Update `.env` to include new variables:
   ```bash
   AI_DEV_MODE=false
   DEFAULT_AI_PROVIDER=anthropic
   AI_FALLBACK_ORDER=anthropic,gemini,openai
   ```

2. Verify API keys are valid (not placeholder text)

3. No code changes needed! Existing endpoints work identically

4. Optionally monitor provider selection via logs:
   ```bash
   LOG_LEVEL=debug npm start
   ```

## Files Overview

```
backend/src/ai/
├── providers/
│   ├── openai.provider.ts          # OpenAI implementation
│   ├── anthropic.provider.ts       # Claude implementation
│   ├── gemini.provider.ts          # Gemini implementation
│   └── mock.provider.ts            # Mock for development ⭐
├── services/
│   ├── ai-orchestrator.service.ts  # Central coordinator ⭐
│   └── prompt-builder.service.ts   # Prompt formatting
├── interfaces/
│   ├── ai-provider.interface.ts    # Common interface
│   └── ai-response.interface.ts    # Response types
├── constants/
│   └── ai.constants.ts             # Provider list, defaults
├── utils/
│   ├── provider-config.util.ts     # Key validation
│   └── ai-normalizer.ts            # Response parsing
├── dto/                            # Request types
├── ai.module.ts                    # Module definition ⭐
├── ai.controller.ts                # API endpoints ⭐
└── ai.service.ts                   # User quota integration
```

⭐ = Key files for orchestration

## Summary

The production-grade AI provider architecture provides:
- ✅ **Resilience**: Automatic fallback and retry logic
- ✅ **Flexibility**: Support for multiple providers
- ✅ **Reliability**: Comprehensive error handling
- ✅ **Observability**: Detailed logging of provider selection
- ✅ **Developer Experience**: Mock provider for testing
- ✅ **Production Ready**: Health checks and monitoring

The system ensures your application always has access to AI features—either through configured providers or intelligent mock responses in development mode.
