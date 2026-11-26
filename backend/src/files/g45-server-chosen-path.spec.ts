import { FileReservationService } from './file-reservation.service';
import { STAGING_BUCKET } from './file-object-store.port';
import { FileCategory } from './dto';
import {
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  PDF_BYTES,
  scope,
} from './file-lifecycle.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * PREFLIGHT G4.5 (API-FILE-001, INV-STORAGE-003: "Clients MUST NOT ... choose
 * a provider path"; API_DESIGN_SPEC "They never construct, list, persist as
 * business identity, or confirm a provider storage path"): the reserved
 * object address is server-generated and opaque. No client-supplied value
 * (here the file name, the only free-text field that reaches the service)
 * shapes the bucket or path, and the response never carries the path.
 */

const OPAQUE_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('G4.5 the server, never the client, chooses the upload address', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each(['report.pdf', '../../other-tenant/report.pdf', 'public/avatar.pdf'])(
    'file name %p does not shape the bucket or path',
    async (fileName) => {
      grantCapabilities('all');
      const prisma = fakePrisma();
      const store = new InMemoryObjectStore();
      const capability = jest.spyOn(store, 'createUploadCapability');
      const reservation = await new FileReservationService(
        prisma as unknown as PrismaService,
        store,
      ).reserve(scope(), {
        category: FileCategory.DOCUMENT,
        fileName,
        mimeType: 'application/pdf',
        sizeBytes: PDF_BYTES.length,
      });

      const path = prisma.file_upload_intents.rows[0].path as string;
      expect(path).toMatch(OPAQUE_PATH);
      expect(path).not.toContain(fileName);
      expect(capability).toHaveBeenCalledWith(STAGING_BUCKET, path);
      expect(reservation).not.toHaveProperty('path');
      expect(reservation).not.toHaveProperty('bucket');
    },
  );
});
