//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_loan_response_dto.g.dart';

/// LibraryLoanResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [copyId]
/// * [borrowerType]
/// * [borrowerId]
/// * [dueOn]
/// * [loanedAt]
/// * [returnedAt]
/// * [returnCondition]
/// * [conditionDisputed] - A disputed return condition is a separate fact, never a block
/// * [duplicate] - True when this return had already been recorded
@BuiltValue()
abstract class LibraryLoanResponseDto
    implements Built<LibraryLoanResponseDto, LibraryLoanResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'copy_id')
  String get copyId;

  @BuiltValueField(wireName: r'borrower_type')
  LibraryLoanResponseDtoBorrowerTypeEnum get borrowerType;
  // enum borrowerTypeEnum {  student,  staff,  };

  @BuiltValueField(wireName: r'borrower_id')
  String get borrowerId;

  @BuiltValueField(wireName: r'due_on')
  Date get dueOn;

  @BuiltValueField(wireName: r'loaned_at')
  DateTime get loanedAt;

  @BuiltValueField(wireName: r'returned_at')
  DateTime? get returnedAt;

  @BuiltValueField(wireName: r'return_condition')
  String? get returnCondition;

  /// A disputed return condition is a separate fact, never a block
  @BuiltValueField(wireName: r'condition_disputed')
  bool get conditionDisputed;

  /// True when this return had already been recorded
  @BuiltValueField(wireName: r'duplicate')
  bool? get duplicate;

  LibraryLoanResponseDto._();

  factory LibraryLoanResponseDto([
    void updates(LibraryLoanResponseDtoBuilder b),
  ]) = _$LibraryLoanResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryLoanResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryLoanResponseDto> get serializer =>
      _$LibraryLoanResponseDtoSerializer();
}

class _$LibraryLoanResponseDtoSerializer
    implements PrimitiveSerializer<LibraryLoanResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryLoanResponseDto,
    _$LibraryLoanResponseDto,
  ];

  @override
  final String wireName = r'LibraryLoanResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryLoanResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'copy_id';
    yield serializers.serialize(
      object.copyId,
      specifiedType: const FullType(String),
    );
    yield r'borrower_type';
    yield serializers.serialize(
      object.borrowerType,
      specifiedType: const FullType(LibraryLoanResponseDtoBorrowerTypeEnum),
    );
    yield r'borrower_id';
    yield serializers.serialize(
      object.borrowerId,
      specifiedType: const FullType(String),
    );
    yield r'due_on';
    yield serializers.serialize(
      object.dueOn,
      specifiedType: const FullType(Date),
    );
    yield r'loaned_at';
    yield serializers.serialize(
      object.loanedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'returned_at';
    yield object.returnedAt == null
        ? null
        : serializers.serialize(
            object.returnedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'return_condition';
    yield object.returnCondition == null
        ? null
        : serializers.serialize(
            object.returnCondition,
            specifiedType: const FullType.nullable(String),
          );
    yield r'condition_disputed';
    yield serializers.serialize(
      object.conditionDisputed,
      specifiedType: const FullType(bool),
    );
    if (object.duplicate != null) {
      yield r'duplicate';
      yield serializers.serialize(
        object.duplicate,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryLoanResponseDto object, {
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
    required LibraryLoanResponseDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'copy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copyId = valueDes;
          break;
        case r'borrower_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryLoanResponseDtoBorrowerTypeEnum,
                    ),
                  )
                  as LibraryLoanResponseDtoBorrowerTypeEnum;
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
        case r'due_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.dueOn = valueDes;
          break;
        case r'loaned_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.loanedAt = valueDes;
          break;
        case r'returned_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.returnedAt = valueDes;
          break;
        case r'return_condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.returnCondition = valueDes;
          break;
        case r'condition_disputed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.conditionDisputed = valueDes;
          break;
        case r'duplicate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.duplicate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryLoanResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryLoanResponseDtoBuilder();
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

class LibraryLoanResponseDtoBorrowerTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'student')
  static const LibraryLoanResponseDtoBorrowerTypeEnum student =
      _$libraryLoanResponseDtoBorrowerTypeEnum_student;
  @BuiltValueEnumConst(wireName: r'staff')
  static const LibraryLoanResponseDtoBorrowerTypeEnum staff =
      _$libraryLoanResponseDtoBorrowerTypeEnum_staff;

  static Serializer<LibraryLoanResponseDtoBorrowerTypeEnum> get serializer =>
      _$libraryLoanResponseDtoBorrowerTypeEnumSerializer;

  const LibraryLoanResponseDtoBorrowerTypeEnum._(String name) : super(name);

  static BuiltSet<LibraryLoanResponseDtoBorrowerTypeEnum> get values =>
      _$libraryLoanResponseDtoBorrowerTypeEnumValues;
  static LibraryLoanResponseDtoBorrowerTypeEnum valueOf(String name) =>
      _$libraryLoanResponseDtoBorrowerTypeEnumValueOf(name);
}
