//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_return_copy_dto.dart';
import 'package:brightpath_api/src/model/library_book_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_return_response_dto.g.dart';

/// LibraryReturnResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [borrowerType]
/// * [borrowerId]
/// * [borrowedDate]
/// * [dueDate]
/// * [returnedDate]
/// * [status]
/// * [conditionAtReturn]
/// * [finePaid]
/// * [notes]
/// * [issuedBy]
/// * [returnedTo]
/// * [createdAt]
/// * [updatedAt]
/// * [bookId] - Legacy book of a book-bound loan; null for a copy-bound loan
/// * [copyId]
/// * [libraryBooks]
/// * [libraryCopies]
/// * [conditionDisputed] - Physical condition disputed at return, recorded as a separate fact. Never a fine or money amount (BP-LIBRARY-RETURN-001).
@BuiltValue()
abstract class LibraryReturnResponseDto
    implements
        Built<LibraryReturnResponseDto, LibraryReturnResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'borrower_type')
  LibraryReturnResponseDtoBorrowerTypeEnum get borrowerType;
  // enum borrowerTypeEnum {  student,  staff,  };

  @BuiltValueField(wireName: r'borrower_id')
  String get borrowerId;

  @BuiltValueField(wireName: r'borrowed_date')
  DateTime get borrowedDate;

  @BuiltValueField(wireName: r'due_date')
  DateTime get dueDate;

  @BuiltValueField(wireName: r'returned_date')
  String? get returnedDate;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'condition_at_return')
  String? get conditionAtReturn;

  @BuiltValueField(wireName: r'fine_paid')
  bool get finePaid;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'issued_by')
  String get issuedBy;

  @BuiltValueField(wireName: r'returned_to')
  String? get returnedTo;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  /// Legacy book of a book-bound loan; null for a copy-bound loan
  @BuiltValueField(wireName: r'book_id')
  String? get bookId;

  @BuiltValueField(wireName: r'copy_id')
  String? get copyId;

  @BuiltValueField(wireName: r'library_books')
  LibraryBookResponseDto? get libraryBooks;

  @BuiltValueField(wireName: r'library_copies')
  LibraryReturnCopyDto? get libraryCopies;

  /// Physical condition disputed at return, recorded as a separate fact. Never a fine or money amount (BP-LIBRARY-RETURN-001).
  @BuiltValueField(wireName: r'conditionDisputed')
  bool get conditionDisputed;

  LibraryReturnResponseDto._();

  factory LibraryReturnResponseDto([
    void updates(LibraryReturnResponseDtoBuilder b),
  ]) = _$LibraryReturnResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryReturnResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryReturnResponseDto> get serializer =>
      _$LibraryReturnResponseDtoSerializer();
}

class _$LibraryReturnResponseDtoSerializer
    implements PrimitiveSerializer<LibraryReturnResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryReturnResponseDto,
    _$LibraryReturnResponseDto,
  ];

  @override
  final String wireName = r'LibraryReturnResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryReturnResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'borrower_type';
    yield serializers.serialize(
      object.borrowerType,
      specifiedType: const FullType(LibraryReturnResponseDtoBorrowerTypeEnum),
    );
    yield r'borrower_id';
    yield serializers.serialize(
      object.borrowerId,
      specifiedType: const FullType(String),
    );
    yield r'borrowed_date';
    yield serializers.serialize(
      object.borrowedDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'returned_date';
    yield object.returnedDate == null
        ? null
        : serializers.serialize(
            object.returnedDate,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'condition_at_return';
    yield object.conditionAtReturn == null
        ? null
        : serializers.serialize(
            object.conditionAtReturn,
            specifiedType: const FullType.nullable(String),
          );
    yield r'fine_paid';
    yield serializers.serialize(
      object.finePaid,
      specifiedType: const FullType(bool),
    );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'issued_by';
    yield serializers.serialize(
      object.issuedBy,
      specifiedType: const FullType(String),
    );
    yield r'returned_to';
    yield object.returnedTo == null
        ? null
        : serializers.serialize(
            object.returnedTo,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'book_id';
    yield object.bookId == null
        ? null
        : serializers.serialize(
            object.bookId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'copy_id';
    yield object.copyId == null
        ? null
        : serializers.serialize(
            object.copyId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'library_books';
    yield object.libraryBooks == null
        ? null
        : serializers.serialize(
            object.libraryBooks,
            specifiedType: const FullType.nullable(LibraryBookResponseDto),
          );
    yield r'library_copies';
    yield object.libraryCopies == null
        ? null
        : serializers.serialize(
            object.libraryCopies,
            specifiedType: const FullType.nullable(LibraryReturnCopyDto),
          );
    yield r'conditionDisputed';
    yield serializers.serialize(
      object.conditionDisputed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryReturnResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LibraryReturnResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'borrower_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryReturnResponseDtoBorrowerTypeEnum,
                    ),
                  )
                  as LibraryReturnResponseDtoBorrowerTypeEnum;
          result.borrowerType = valueDes;
          break;
        case r'borrower_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.borrowerId = valueDes;
          break;
        case r'borrowed_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.borrowedDate = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.dueDate = valueDes;
          break;
        case r'returned_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.returnedDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'condition_at_return':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.conditionAtReturn = valueDes;
          break;
        case r'fine_paid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.finePaid = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
          break;
        case r'issued_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuedBy = valueDes;
          break;
        case r'returned_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.returnedTo = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'book_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.bookId = valueDes;
          break;
        case r'copy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.copyId = valueDes;
          break;
        case r'library_books':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LibraryBookResponseDto,
                    ),
                  )
                  as LibraryBookResponseDto?;
          if (valueDes == null) continue;
          result.libraryBooks.replace(valueDes);
          break;
        case r'library_copies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LibraryReturnCopyDto,
                    ),
                  )
                  as LibraryReturnCopyDto?;
          if (valueDes == null) continue;
          result.libraryCopies.replace(valueDes);
          break;
        case r'conditionDisputed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.conditionDisputed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryReturnResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryReturnResponseDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class LibraryReturnResponseDtoBorrowerTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'student')
  static const LibraryReturnResponseDtoBorrowerTypeEnum student =
      _$libraryReturnResponseDtoBorrowerTypeEnum_student;
  @BuiltValueEnumConst(wireName: r'staff')
  static const LibraryReturnResponseDtoBorrowerTypeEnum staff =
      _$libraryReturnResponseDtoBorrowerTypeEnum_staff;

  static Serializer<LibraryReturnResponseDtoBorrowerTypeEnum> get serializer =>
      _$libraryReturnResponseDtoBorrowerTypeEnumSerializer;

  const LibraryReturnResponseDtoBorrowerTypeEnum._(String name) : super(name);

  static BuiltSet<LibraryReturnResponseDtoBorrowerTypeEnum> get values =>
      _$libraryReturnResponseDtoBorrowerTypeEnumValues;
  static LibraryReturnResponseDtoBorrowerTypeEnum valueOf(String name) =>
      _$libraryReturnResponseDtoBorrowerTypeEnumValueOf(name);
}
