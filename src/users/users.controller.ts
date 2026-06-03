import {
  Controller,
  Get,
  Put,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('users')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiOkResponse({ description: 'Returns user profile data' })
  async getMe(@CurrentUser() user: any) {
    const fullUser = await this.usersService.findById(user.id);
    return {
      message: 'User profile retrieved',
      data: {
        id: fullUser._id,
        email: fullUser.email,
        name: fullUser.name,
        avatar: fullUser.avatar,
        role: fullUser.role,
        plan: fullUser.plan,
        isEmailVerified: fullUser.isEmailVerified,
        subscriptionStatus: fullUser.subscriptionStatus,
        subscriptionCurrentPeriodEnd: fullUser.subscriptionCurrentPeriodEnd,
        downloadCount: fullUser.downloadCount,
        aiCallCount: fullUser.aiCallCount,
        createdAt: fullUser.createdAt,
      },
    };
  }

  @Put('me')
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiOkResponse({ description: 'Returns updated user profile' })
  async updateMe(
    @CurrentUser() user: any,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    const updatedUser = await this.usersService.updateUser(user.id, updateUserDto);
    return {
      message: 'Profile updated successfully',
      data: {
        id: updatedUser._id,
        email: updatedUser.email,
        name: updatedUser.name,
        avatar: updatedUser.avatar,
        role: updatedUser.role,
      },
    };
  }

  @Get('usage')
  @ApiOperation({ summary: 'Get current user usage statistics' })
  @ApiOkResponse({ description: 'Returns usage data for downloads and AI calls' })
  async getUsage(@CurrentUser() user: any) {
    const usage = await this.usersService.getUserUsage(user.id);
    return {
      message: 'Usage statistics retrieved',
      data: usage,
    };
  }
}
