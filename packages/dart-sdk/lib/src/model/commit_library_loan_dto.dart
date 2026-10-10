//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'commit_library_loan_dto.g.dart';

/// CommitLibraryLoanDto
///
/// Properties:
/// * [intentId] - Client-minted idempotency intent; a retry returns the first effect
/// * [copyId]
/// * [borrowerType]
/// * [borrowerId]
/// * [dueOn] - School-local calendar day
/// * [reservationId]
/// * [expectedVersion] - Custody version the (possibly offline) claimant saw
@BuiltValue()
abstract class CommitLibraryLoanDto
    implements Built<CommitLibraryLoanDto, CommitLibraryLoanDtoBuilder> {
  /// Client-minted idempotency intent; a retry returns the first effect
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'copy_id')
  String get copyId;

  @BuiltValueField(wireName: r'borrower_type')
  CommitLibraryLoanDtoBorrowerTypeEnum get borrowerType;
  // enum borrowerTypeEnum {  student,  staff,  };

  @BuiltValueField(wireName: r'borrower_id')
  String get borrowerId;

  /// School-local calendar day
  @BuiltValueField(wireName: r'due_on')
  String get dueOn;

  @BuiltValueField(wireName: r'reservation_id')
  String? get reservationId;

  /// Custody version the (possibly offline) claimant saw
  @BuiltValueField(wireName: r'expected_version')
  num? get expectedVersion;

  CommitLibraryLoanDto._();

  factory CommitLibraryLoanDto([void updates(CommitLibraryLoanDtoBuilder b)]) =
      _$CommitLibraryLoanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommitLibraryLoanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommitLibraryLoanDto> get serializer =>
      _$CommitLibraryLoanDtoSerializer();
}

class _$CommitLibraryLoanDtoSerializer
    implements PrimitiveSerializer<CommitLibraryLoanDto> {
  @override
  final Iterable<Type> types = const [
    CommitLibraryLoanDto,
    _$CommitLibraryLoanDto,
  ];

  @override
  final String wireName = r'CommitLibraryLoanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommitLibraryLoanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
      specifiedType: const FullType(CommitLibraryLoanDtoBorrowerTypeEnum),
    );
    yield r'borrower_id';
    yield serializers.serialize(
      object.borrowerId,
      specifiedType: const FullType(String),
    );
    yield r'due_on';
    yield serializers.serialize(
      object.dueOn,
      specifiedType: const FullType(String),
    );
    if (object.reservationId != null) {
      yield r'reservation_id';
      yield serializers.serialize(
        object.reservationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.expectedVersion != null) {
      yield r'expected_version';
      yield serializers.serialize(
        object.expectedVersion,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommitLibraryLoanDto object, {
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
    required CommitLibraryLoanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
                      CommitLibraryLoanDtoBorrowerTypeEnum,
                    ),
                  )
                  as CommitLibraryLoanDtoBorrowerTypeEnum;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueOn = valueDes;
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommitLibraryLoanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommitLibraryLoanDtoBuilder();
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

class CommitLibraryLoanDtoBorrowerTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'student')
  static const CommitLibraryLoanDtoBorrowerTypeEnum student =
      _$commitLibraryLoanDtoBorrowerTypeEnum_student;
  @BuiltValueEnumConst(wireName: r'staff')
  static const CommitLibraryLoanDtoBorrowerTypeEnum staff =
      _$commitLibraryLoanDtoBorrowerTypeEnum_staff;

  static Serializer<CommitLibraryLoanDtoBorrowerTypeEnum> get serializer =>
      _$commitLibraryLoanDtoBorrowerTypeEnumSerializer;

  const CommitLibraryLoanDtoBorrowerTypeEnum._(String name) : super(name);

  static BuiltSet<CommitLibraryLoanDtoBorrowerTypeEnum> get values =>
      _$commitLibraryLoanDtoBorrowerTypeEnumValues;
  static CommitLibraryLoanDtoBorrowerTypeEnum valueOf(String name) =>
      _$commitLibraryLoanDtoBorrowerTypeEnumValueOf(name);
}
