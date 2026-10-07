import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { FileCategory, RequestUploadUrlDto } from './upload-url.dto';

async function filenameErrors(filename: unknown) {
  const dto = plainToInstance(RequestUploadUrlDto, {
    filename,
    mimeType: 'application/pdf',
    fileSize: 1024,
    category: FileCategory.ASSIGNMENT,
  });
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.filter((error) => error.property === 'filename');
}

/**
 * INV-STORAGE-007: the reservation's filename is display metadata. The
 * request must not fail for an everyday name (it used to 400 on anything
 * outside ASCII letters, digits, space, `_`, `-` and `.`).
 */
describe('RequestUploadUrlDto.filename (INV-STORAGE-007)', () => {
  it.each([
    'essay.pdf',
    'Essay (1).pdf',
    "John's essay.docx",
    'Résumé.pdf',
    'Report, final.pdf',
    'Q&A notes.pdf',
    'chapter#2.pdf',
    'Lecture 1: Introduction.pptx',
    'ጽሑፍ.pdf',
    'تقرير الواجب.pdf',
    '数学作业.png',
    'evil\u202Efdp.exe',
    'a'.repeat(255),
  ])('accepts %p', async (filename) => {
    expect(await filenameErrors(filename)).toHaveLength(0);
  });

  it.each([
    ['a path separator', 'folder/essay.pdf'],
    ['a Windows path separator', 'C:\\Users\\me\\essay.pdf'],
    ['NUL', 'essay\u0000.pdf'],
    ['a newline', 'essay\n.pdf'],
    ['a carriage return', 'essay\r.pdf'],
    ['a C1 control', 'essay\u0085.pdf'],
    ['nothing', ''],
    ['too many characters', 'a'.repeat(256)],
    ['a non-string', 42],
  ])('refuses a filename with %s', async (_label, filename) => {
    expect(await filenameErrors(filename)).not.toHaveLength(0);
  });
});
