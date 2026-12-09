//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_desk_loan_dto.g.dart';

/// LibraryDeskLoanDto
///
/// Properties:
/// * [id]
/// * [copyId]
/// * [bookId]
/// * [borrowerId]
/// * [borrowerType]
/// * [borrowedDate]
/// * [dueDate]
/// * [returnedDate]
/// * [createdAt]
@BuiltValue()
abstract class LibraryDeskLoanDto
    implements Built<LibraryDeskLoanDto, LibraryDeskLoanDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'copy_id')
  String? get copyId;

  @BuiltValueField(wireName: r'book_id')
  String? get bookId;

  @BuiltValueField(wireName: r'borrower_id')
  String get borrowerId;

  @BuiltValueField(wireName: r'borrower_type')
  LibraryDeskLoanDtoBorrowerTypeEnum get borrowerType;
  // enum borrowerTypeEnum {  student,  staff,  };

  @BuiltValueField(wireName: r'borrowed_date')
  Date get borrowedDate;

  @BuiltValueField(wireName: r'due_date')
  Date get dueDate;

  @BuiltValueField(wireName: r'returned_date')
  Date? get returnedDate;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LibraryDeskLoanDto._();

  factory LibraryDeskLoanDto([void updates(LibraryDeskLoanDtoBuilder b)]) =
      _$LibraryDeskLoanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryDeskLoanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryDeskLoanDto> get serializer =>
      _$LibraryDeskLoanDtoSerializer();
}

class _$LibraryDeskLoanDtoSerializer
    implements PrimitiveSerializer<LibraryDeskLoanDto> {
  @override
  final Iterable<Type> types = const [LibraryDeskLoanDto, _$LibraryDeskLoanDto];

  @override
  final String wireName = r'LibraryDeskLoanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryDeskLoanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'copy_id';
    yield object.copyId == null
        ? null
        : serializers.serialize(
            object.copyId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'book_id';
    yield object.bookId == null
        ? null
        : serializers.serialize(
            object.bookId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'borrower_id';
    yield serializers.serialize(
      object.borrowerId,
      specifiedType: const FullType(String),
    );
    yield r'borrower_type';
    yield serializers.serialize(
      object.borrowerType,
      specifiedType: const FullType(LibraryDeskLoanDtoBorrowerTypeEnum),
    );
    yield r'borrowed_date';
    yield serializers.serialize(
      object.borrowedDate,
      specifiedType: const FullType(Date),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(Date),
    );
    yield r'returned_date';
    yield object.returnedDate == null
        ? null
        : serializers.serialize(
            object.returnedDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryDeskLoanDto object, {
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
    required LibraryDeskLoanDtoBuilder result,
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
        case r'borrower_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.borrowerId = valueDes;
          break;
        case r'borrower_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryDeskLoanDtoBorrowerTypeEnum,
                    ),
                  )
                  as LibraryDeskLoanDtoBorrowerTypeEnum;
          result.borrowerType = valueDes;
          break;
        case r'borrowed_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.borrowedDate = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.dueDate = valueDes;
          break;
        case r'returned_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.returnedDate = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryDeskLoanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryDeskLoanDtoBuilder();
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

class LibraryDeskLoanDtoBorrowerTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'student')
  static const LibraryDeskLoanDtoBorrowerTypeEnum student =
      _$libraryDeskLoanDtoBorrowerTypeEnum_student;
  @BuiltValueEnumConst(wireName: r'staff')
  static const LibraryDeskLoanDtoBorrowerTypeEnum staff =
      _$libraryDeskLoanDtoBorrowerTypeEnum_staff;

  static Serializer<LibraryDeskLoanDtoBorrowerTypeEnum> get serializer =>
      _$libraryDeskLoanDtoBorrowerTypeEnumSerializer;

  const LibraryDeskLoanDtoBorrowerTypeEnum._(String name) : super(name);

  static BuiltSet<LibraryDeskLoanDtoBorrowerTypeEnum> get values =>
      _$libraryDeskLoanDtoBorrowerTypeEnumValues;
  static LibraryDeskLoanDtoBorrowerTypeEnum valueOf(String name) =>
      _$libraryDeskLoanDtoBorrowerTypeEnumValueOf(name);
}
