import { type CadImportResult, type LengthUnit } from '@siteplan/domain';

export interface CadImportOptions {
  /** Override the drawing unit if DXF header is missing or incorrect */
  readonly overrideUnits?: LengthUnit;

  /** Manual scale factor override (e.g. from known-distance calibration) */
  readonly customScaleFactor?: number;

  /** Original filename for reference */
  readonly filename?: string;
}

export interface CadImporter {
  readonly supportedFormats: readonly string[];
  import(
    content: string | ArrayBuffer,
    options?: CadImportOptions
  ): Promise<CadImportResult>;
}
