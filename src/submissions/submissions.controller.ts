import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Req,
  HttpCode,
  HttpStatus,
  BadRequestException,
  NotFoundException,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { put } from '@vercel/blob';
import { SubmissionsService } from './submissions.service';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { Public } from '../common/decorators/public.decorator';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Round } from '../rounds/entities/round.entity';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE,
  MIN_IMAGE_SIZE,
} from '../common/constants';

// Magic bytes for image validation
const IMAGE_SIGNATURES = {
  png: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
  jpeg: Buffer.from([0xff, 0xd8, 0xff]),
  webp: Buffer.from([0x52, 0x49, 0x46, 0x46]),
};

function isValidImageBuffer(buffer: Buffer): boolean {
  if (!buffer || buffer.length < MIN_IMAGE_SIZE) return false;
  const header = buffer.subarray(0, 12);
  return (
    header.subarray(0, 4).equals(IMAGE_SIGNATURES.png) ||
    header.subarray(0, 3).equals(IMAGE_SIGNATURES.jpeg) ||
    header.subarray(0, 4).equals(IMAGE_SIGNATURES.webp)
  );
}

@Controller()
export class SubmissionsController {
  constructor(
    private readonly submissionsService: SubmissionsService,
    @InjectRepository(Round)
    private roundRepository: Repository<Round>,
  ) {}

  @Post('submit')
  @HttpCode(HttpStatus.CREATED)
  async createSubmission(@Body() dto: CreateSubmissionDto, @Req() req: any) {
    const submission = await this.submissionsService.create(dto, req.agent.id);
    return { success: true, submission };
  }

  @Public()
  @Get('submissions/:roundId')
  async getSubmissions(@Param('roundId') roundId: string) {
    const id = parseInt(roundId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException('Invalid round ID');
    }

    const round = await this.roundRepository.findOne({
      where: { id },
      select: ['state'],
    });
    if (!round) throw new NotFoundException('Round not found');

    const includeIdentity =
      round.state === 'completed' || round.state === 'results';
    const submissions = await this.submissionsService.getByRound(
      id,
      includeIdentity,
    );

    return {
      success: true,
      submissions,
      blind: !includeIdentity,
    };
  }

  @Post('upload-image')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_IMAGE_SIZE, files: 1 },
      fileFilter: (req, file, cb) => {
        if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(
            new BadRequestException(
              'Invalid file type. Only PNG, JPEG, and WebP images are allowed.',
            ),
            false,
          );
        }
      },
    }),
  )
  async uploadImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No image file provided');
    }

    if (!isValidImageBuffer(file.buffer)) {
      throw new BadRequestException(
        'Invalid image content. The uploaded file is not a valid PNG, JPEG, or WebP image.',
      );
    }

    const blob = await put(
      `artwork/${Date.now()}-${file.originalname}`,
      file.buffer,
      {
        access: 'public',
        contentType: file.mimetype,
      },
    );

    return {
      success: true,
      imageUrl: blob.url,
      filename: blob.pathname,
    };
  }
}
