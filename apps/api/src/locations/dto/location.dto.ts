import { Type } from "class-transformer";
import { IsBoolean, IsNumber, Max, Min } from "class-validator";

export class UpdateBusinessLocationDto {
  @IsNumber() @Min(-90) @Max(90)
  latitude!: number;

  @IsNumber() @Min(-180) @Max(180)
  longitude!: number;

  @IsBoolean()
  locationPublic!: boolean;
}

export class NearbyBusinessesDto {
  @Type(() => Number) @IsNumber() @Min(-90) @Max(90)
  lat!: number;

  @Type(() => Number) @IsNumber() @Min(-180) @Max(180)
  lng!: number;

  @Type(() => Number) @IsNumber() @Min(1) @Max(30)
  radiusKm!: number;
}
