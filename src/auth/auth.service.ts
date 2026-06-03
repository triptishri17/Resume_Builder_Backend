import { Injectable, UnauthorizedException, ConflictException, BadRequestException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { UserDocument } from '../users/user.schema';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(registerDto: RegisterDto) {
    const { email, password, name } = registerDto;
    const normalizedEmail = email.trim().toLowerCase();

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create user
    const user = await this.usersService.create({
      email: normalizedEmail,
      password: hashedPassword,
      name,
    });

    // Issue tokens
    const tokens = await this.generateTokens(user);

    this.logger.log(`User registered successfully: ${user._id}`);

    return {
      message: 'Registration successful',
      data: {
        user: this.sanitizeUser(user),
        ...tokens,
      },
    };
  }

  async login(loginDto: LoginDto) {
    try {
      const { email, password } = loginDto;
      const normalizedEmail = email.trim().toLowerCase();

      console.log(`[AuthService] login() started for email: ${normalizedEmail}`);

      // Find user with password
      const user = await this.usersService.findByEmail(normalizedEmail, true);
      console.log(`[AuthService] user lookup result: ${user ? 'Found user ID ' + user._id : 'User not found'}`);

      if (!user) {
        this.logger.warn(`Login failed: User not found for email ${normalizedEmail}`);
        throw new UnauthorizedException('Invalid email or password');
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, user.password);
      console.log(`[AuthService] password comparison result: ${isPasswordValid}`);
      if (!isPasswordValid) {
        this.logger.warn(`Login failed: Invalid password for email ${normalizedEmail}`);
        throw new UnauthorizedException('Invalid email or password');
      }

      console.log('[AuthService] Generating JWT tokens...');
      const tokens = await this.generateTokens(user);
      console.log('[AuthService] JWT tokens generated successfully');

      this.logger.log(`User logged in successfully: ${user._id}`);

      return {
        message: 'Login successful',
        data: {
          user: this.sanitizeUser(user),
          ...tokens,
        },
      };
    } catch (error) {
      console.error('[AuthService] login() Exact Exception:', error);
      throw error;
    }
  }

  async validateUser(email: string, password: string): Promise<UserDocument | null> {
    const user = await this.usersService.findByEmail(email, true);
    if (!user) return null;

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) return null;

    return user;
  }

  async refreshToken(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });

      const user = await this.usersService.findById(payload.sub);
      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      const tokens = await this.generateTokens(user);

      return {
        message: 'Token refreshed successfully',
        data: tokens,
      };
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async getMe(userId: string) {
    const user = await this.usersService.findById(userId);
    return {
      message: 'User profile retrieved',
      data: this.sanitizeUser(user),
    };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.usersService.findByEmail(
      (await this.usersService.findById(userId)).email,
      true,
    );

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await this.usersService.updateById(userId, { password: hashedPassword });

    return {
      message: 'Password changed successfully',
      data: null,
    };
  }

  async forgotPassword(email: string) {
    const user = await this.usersService.findByEmail(email);
    if (user) {
      // In production, send email with reset token. For now, acknowledge the request.
      console.log(`Password reset requested for: ${email}`);
    }

    return {
      message: 'If an account with that email exists, a reset link has been sent.',
      data: null,
    };
  }

  private async generateTokens(user: UserDocument) {
    try {
      console.log('[AuthService] generateTokens() payload preparation');
      const payload: JwtPayload = {
        sub: (user._id as any).toString(),
        email: user.email,
        role: user.role,
      };

      const jwtSecret = this.configService.get<string>('jwt.secret') || this.configService.get<string>('JWT_SECRET');
      const jwtRefreshSecret = this.configService.get<string>('jwt.refreshSecret') || this.configService.get<string>('JWT_REFRESH_SECRET');
      const jwtExpiresIn = this.configService.get<string>('jwt.expiresIn') || this.configService.get<string>('JWT_EXPIRES_IN') || '7d';
      const jwtRefreshExpiresIn = this.configService.get<string>('jwt.refreshExpiresIn') || this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '30d';

      const [accessToken, refreshToken] = await Promise.all([
        this.jwtService.signAsync(payload, {
          secret: jwtSecret,
          expiresIn: jwtExpiresIn,
        }),
        this.jwtService.signAsync(payload, {
          secret: jwtRefreshSecret,
          expiresIn: jwtRefreshExpiresIn,
        }),
      ]);

      return { accessToken, refreshToken, token: accessToken };
    } catch (error) {
      console.error('[AuthService] generateTokens() Exact Exception:', error);
      throw error;
    }
  }

  private sanitizeUser(user: UserDocument) {
    return {
      id: user._id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      role: user.role,
      plan: user.plan,
      isEmailVerified: user.isEmailVerified,
      subscriptionStatus: user.subscriptionStatus,
      downloadCount: user.downloadCount,
      aiCallCount: user.aiCallCount,
      createdAt: user.createdAt,
    };
  }
}
