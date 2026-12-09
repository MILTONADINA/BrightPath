//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'commit_copy_loan_dto.g.dart';

/// CommitCopyLoanDto
///
/// Properties:
/// * [copyId] - Physical copy to lend
/// * [borrowerId] - Borrower (student or staff) ID
/// * [borrowerType] - Borrower type
/// * [dueDate] - Due calendar date in the tenant timezone (YYYY-MM-DD)
/// * [expectedVersion] - Copy custody version the caller last read
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
/// * [reservationId] - Live reservation of this title this borrower is collecting; a stale one is refused with 410
@BuiltValue()
abstract class CommitCopyLoanDto
    implements Built<CommitCopyLoanDto, CommitCopyLoanDtoBuilder> {
  /// Physical copy to lend
  @BuiltValueField(wireName: r'copy_id')
  String get copyId;

  /// Borrower (student or staff) ID
  @BuiltValueField(wireName: r'borrower_id')
  String get borrowerId;

  /// Borrower type
  @BuiltValueField(wireName: r'borrower_type')
  CommitCopyLoanDtoBorrowerTypeEnum get borrowerType;
  // enum borrowerTypeEnum {  student,  staff,  };

  /// Due calendar date in the tenant timezone (YYYY-MM-DD)
  @BuiltValueField(wireName: r'due_date')
  String get dueDate;

  /// Copy custody version the caller last read
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Live reservation of this title this borrower is collecting; a stale one is refused with 410
  @BuiltValueField(wireName: r'reservation_id')
  String? get reservationId;

  CommitCopyLoanDto._();

  factory CommitCopyLoanDto([void updates(CommitCopyLoanDtoBuilder b)]) =
      _$CommitCopyLoanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommitCopyLoanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommitCopyLoanDto> get serializer =>
      _$CommitCopyLoanDtoSerializer();
}

class _$CommitCopyLoanDtoSerializer
    implements PrimitiveSerializer<CommitCopyLoanDto> {
  @override
  final Iterable<Type> types = const [CommitCopyLoanDto, _$CommitCopyLoanDto];

  @override
  final String wireName = r'CommitCopyLoanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommitCopyLoanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'copy_id';
    yield serializers.serialize(
      object.copyId,
      specifiedType: const FullType(String),
    );
    yield r'borrower_id';
    yield serializers.serialize(
      object.borrowerId,
      specifiedType: const FullType(String),
    );
    yield r'borrower_type';
    yield serializers.serialize(
      object.borrowerType,
      specifiedType: const FullType(CommitCopyLoanDtoBorrowerTypeEnum),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.reservationId != null) {
      yield r'reservation_id';
      yield serializers.serialize(
        object.reservationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommitCopyLoanDto object, {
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
    required CommitCopyLoanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'copy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copyId = valueDes;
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
                      CommitCopyLoanDtoBorrowerTypeEnum,
                    ),
                  )
                  as CommitCopyLoanDtoBorrowerTypeEnum;
          result.borrowerType = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueDate = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reservation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommitCopyLoanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommitCopyLoanDtoBuilder();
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

class CommitCopyLoanDtoBorrowerTypeEnum extends EnumClass {
  /// Borrower type
  @BuiltValueEnumConst(wireName: r'student')
  static const CommitCopyLoanDtoBorrowerTypeEnum student =
      _$commitCopyLoanDtoBorrowerTypeEnum_student;

  /// Borrower type
  @BuiltValueEnumConst(wireName: r'staff')
  static const CommitCopyLoanDtoBorrowerTypeEnum staff =
      _$commitCopyLoanDtoBorrowerTypeEnum_staff;

  static Serializer<CommitCopyLoanDtoBorrowerTypeEnum> get serializer =>
      _$commitCopyLoanDtoBorrowerTypeEnumSerializer;

  const CommitCopyLoanDtoBorrowerTypeEnum._(String name) : super(name);

  static BuiltSet<CommitCopyLoanDtoBorrowerTypeEnum> get values =>
      _$commitCopyLoanDtoBorrowerTypeEnumValues;
  static CommitCopyLoanDtoBorrowerTypeEnum valueOf(String name) =>
      _$commitCopyLoanDtoBorrowerTypeEnumValueOf(name);
}
