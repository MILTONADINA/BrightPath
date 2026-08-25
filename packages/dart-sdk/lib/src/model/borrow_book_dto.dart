//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'borrow_book_dto.g.dart';

/// BorrowBookDto
///
/// Properties:
/// * [bookId] - Book ID
/// * [borrowerId] - Borrower user ID
/// * [borrowerType] - Borrower type
/// * [dueDate] - Due date for return
@BuiltValue()
abstract class BorrowBookDto
    implements Built<BorrowBookDto, BorrowBookDtoBuilder> {
  /// Book ID
  @BuiltValueField(wireName: r'bookId')
  String get bookId;

  /// Borrower user ID
  @BuiltValueField(wireName: r'borrowerId')
  String get borrowerId;

  /// Borrower type
  @BuiltValueField(wireName: r'borrowerType')
  BorrowBookDtoBorrowerTypeEnum get borrowerType;
  // enum borrowerTypeEnum {  student,  staff,  };

  /// Due date for return
  @BuiltValueField(wireName: r'dueDate')
  String get dueDate;

  BorrowBookDto._();

  factory BorrowBookDto([void updates(BorrowBookDtoBuilder b)]) =
      _$BorrowBookDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BorrowBookDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BorrowBookDto> get serializer =>
      _$BorrowBookDtoSerializer();
}

class _$BorrowBookDtoSerializer implements PrimitiveSerializer<BorrowBookDto> {
  @override
  final Iterable<Type> types = const [BorrowBookDto, _$BorrowBookDto];

  @override
  final String wireName = r'BorrowBookDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BorrowBookDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'bookId';
    yield serializers.serialize(
      object.bookId,
      specifiedType: const FullType(String),
    );
    yield r'borrowerId';
    yield serializers.serialize(
      object.borrowerId,
      specifiedType: const FullType(String),
    );
    yield r'borrowerType';
    yield serializers.serialize(
      object.borrowerType,
      specifiedType: const FullType(BorrowBookDtoBorrowerTypeEnum),
    );
    yield r'dueDate';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BorrowBookDto object, {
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
    required BorrowBookDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'bookId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bookId = valueDes;
          break;
        case r'borrowerId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.borrowerId = valueDes;
          break;
        case r'borrowerType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BorrowBookDtoBorrowerTypeEnum,
                    ),
                  )
                  as BorrowBookDtoBorrowerTypeEnum;
          result.borrowerType = valueDes;
          break;
        case r'dueDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BorrowBookDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BorrowBookDtoBuilder();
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

class BorrowBookDtoBorrowerTypeEnum extends EnumClass {
  /// Borrower type
  @BuiltValueEnumConst(wireName: r'student')
  static const BorrowBookDtoBorrowerTypeEnum student =
      _$borrowBookDtoBorrowerTypeEnum_student;

  /// Borrower type
  @BuiltValueEnumConst(wireName: r'staff')
  static const BorrowBookDtoBorrowerTypeEnum staff =
      _$borrowBookDtoBorrowerTypeEnum_staff;

  static Serializer<BorrowBookDtoBorrowerTypeEnum> get serializer =>
      _$borrowBookDtoBorrowerTypeEnumSerializer;

  const BorrowBookDtoBorrowerTypeEnum._(String name) : super(name);

  static BuiltSet<BorrowBookDtoBorrowerTypeEnum> get values =>
      _$borrowBookDtoBorrowerTypeEnumValues;
  static BorrowBookDtoBorrowerTypeEnum valueOf(String name) =>
      _$borrowBookDtoBorrowerTypeEnumValueOf(name);
}
