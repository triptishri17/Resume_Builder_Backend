const fs = require('fs');
// 1. DTO
let dtoCode = fs.readFileSync('src/billing/dto/create-checkout.dto.ts', 'utf8');
if (!dtoCode.includes('provider')) {
  dtoCode = dtoCode.replace('export class CreateCheckoutDto {', `export class CreateCheckoutDto {\n  @IsOptional()\n  @IsString()\n  provider?: 'stripe' | 'razorpay';\n`);
  if (!dtoCode.includes('IsOptional')) {
    dtoCode = dtoCode.replace('import { IsString, IsEnum, IsNotEmpty } from \'class-validator\';', 'import { IsString, IsEnum, IsNotEmpty, IsOptional } from \'class-validator\';');
  }
  fs.writeFileSync('src/billing/dto/create-checkout.dto.ts', dtoCode);
}

// 2. Controller 
let controllerCode = fs.readFileSync('src/billing/billing.controller.ts', 'utf8');
controllerCode = controllerCode.replace(/await this\.billingService\.createCheckoutSession\(\s*user\.id,\s*dto\.planId,\s*dto\.interval,\s*\);/, 'await this.billingService.createCheckoutSession(user.id, dto.planId, dto.interval, dto.provider);');

const razorpayWebhook = `
  @Post(['webhook/razorpay'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Razorpay webhook endpoint' })
  async handleRazorpayWebhook(
    @Req() req: Request,
    @Headers('x-razorpay-signature') signature: string,
  ) {
    if (!signature) {
      throw new BadRequestException('Missing razorpay-signature header');
    }
    const rawBody = req.body;
    try {
      await this.billingService.handleRazorpayWebhook(rawBody, signature);
      return { received: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(\`Razorpay Webhook verification failed: \${errorMessage}\`, error);
      throw new BadRequestException(\`Webhook error: \${errorMessage}\`);
    }
  }
`;
if (!controllerCode.includes('handleRazorpayWebhook')) {
  controllerCode = controllerCode.replace(/@Post\('create-portal-session'\)/, razorpayWebhook + '\n  @Post(\'create-portal-session\')');
  fs.writeFileSync('src/billing/billing.controller.ts', controllerCode);
}
console.log('Controller and DTO updated');
