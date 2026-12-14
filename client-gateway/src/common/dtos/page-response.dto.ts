import { ApiProperty } from '@nestjs/swagger';

export class PageResponseDto {
  @ApiProperty({ type: 'integer' })
  page: number;

  @ApiProperty({ type: 'integer' })
  limit: number;

  @ApiProperty()
  hasMore: boolean;
}
