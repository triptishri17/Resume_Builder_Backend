import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { User, UserDocument, UserRole } from './user.schema';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private configService: ConfigService,
  ) {}

  async findById(id: string): Promise<UserDocument> {
    const user = await this.userModel.findById(id).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async findByEmail(email: string, includePassword = false): Promise<UserDocument | null> {
    try {
      console.log(`[UserService] findByEmail() database lookup for: ${email}`);
      const normalizedEmail = email.trim().toLowerCase();
      const query = this.userModel.findOne({ email: normalizedEmail });
      if (includePassword) {
        query.select('+password');
      }
      const user = await query.exec();
      console.log(`[UserService] database lookup finished. Found: ${user ? 'Yes' : 'No'}`);
      return user;
    } catch (error) {
      console.error('[UserService] findByEmail() Exact Exception:', error);
      throw error;
    }
  }

  async create(userData: Partial<User>): Promise<UserDocument> {
    const existingUser = await this.findByEmail(userData.email);
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }
    const user = new this.userModel(userData);
    return user.save();
  }

  async updateUser(id: string, updateUserDto: UpdateUserDto): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(id, { $set: updateUserDto }, { new: true, runValidators: true })
      .exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async updateById(id: string, updateData: Partial<User>): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(id, { $set: updateData }, { new: true })
      .exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async incrementDownload(userId: string): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(
        userId,
        { $inc: { downloadCount: 1 } },
        { new: true },
      )
      .exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async incrementAiCall(userId: string): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(
        userId,
        { $inc: { aiCallCount: 1 } },
        { new: true },
      )
      .exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async checkDownloadLimit(userId: string): Promise<boolean> {
    const user = await this.findById(userId);
    const maxFreeDownloads = this.configService.get<number>('limits.maxFreeDownloads', 3);

    if (user.role !== UserRole.FREE) {
      return true; // paid users have unlimited downloads
    }

    if (user.downloadCount >= maxFreeDownloads) {
      throw new ForbiddenException(
        `Free plan allows only ${maxFreeDownloads} downloads. Please upgrade to Pro.`,
      );
    }

    return true;
  }

  async checkAiLimit(userId: string): Promise<boolean> {
    const user = await this.findById(userId);
    const maxFreeAiCalls = this.configService.get<number>('limits.maxFreeAiCalls', 5);

    if (user.role !== UserRole.FREE) {
      return true; // paid users have unlimited AI calls
    }

    if (user.aiCallCount >= maxFreeAiCalls) {
      throw new ForbiddenException(
        `Free plan allows only ${maxFreeAiCalls} AI calls. Please upgrade to Pro.`,
      );
    }

    return true;
  }

  async getUserUsage(userId: string) {
    const user = await this.findById(userId);
    const maxFreeDownloads = this.configService.get<number>('limits.maxFreeDownloads', 3);
    const maxFreeAiCalls = this.configService.get<number>('limits.maxFreeAiCalls', 5);

    return {
      plan: user.role,
      downloads: {
        used: user.downloadCount,
        limit: user.role === UserRole.FREE ? maxFreeDownloads : -1,
        unlimited: user.role !== UserRole.FREE,
      },
      aiCalls: {
        used: user.aiCallCount,
        limit: user.role === UserRole.FREE ? maxFreeAiCalls : -1,
        unlimited: user.role !== UserRole.FREE,
      },
      subscriptionStatus: user.subscriptionStatus,
      subscriptionCurrentPeriodEnd: user.subscriptionCurrentPeriodEnd,
    };
  }

  async findByStripeCustomerId(stripeCustomerId: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ stripeCustomerId }).exec();
  }

  async findBySubscriptionId(subscriptionId: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ subscriptionId }).exec();
  }
}
