//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'reserve_allocation_dto.g.dart';

/// ReserveAllocationDto
///
/// Properties:
/// * [resourceKind] - Allocation kind
/// * [resourceId] - Physical copy or digital licence to reserve
/// * [borrowerId] - Borrower (student or staff) ID
/// * [borrowerType] - Borrower type
/// * [expiresAt] - Instant after which the reservation expires (ISO 8601, UTC)
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
@BuiltValue()
abstract class ReserveAllocationDto
    implements Built<ReserveAllocationDto, ReserveAllocationDtoBuilder> {
  /// Allocation kind
  @BuiltValueField(wireName: r'resource_kind')
  ReserveAllocationDtoResourceKindEnum get resourceKind;
  // enum resourceKindEnum {  copy,  licence,  };

  /// Physical copy or digital licence to reserve
  @BuiltValueField(wireName: r'resource_id')
  String get resourceId;

  /// Borrower (student or staff) ID
  @BuiltValueField(wireName: r'borrower_id')
  String get borrowerId;

  /// Borrower type
  @BuiltValueField(wireName: r'borrower_type')
  ReserveAllocationDtoBorrowerTypeEnum get borrowerType;
  // enum borrowerTypeEnum {  student,  staff,  };

  /// Instant after which the reservation expires (ISO 8601, UTC)
  @BuiltValueField(wireName: r'expires_at')
  String get expiresAt;

  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ReserveAllocationDto._();

  factory ReserveAllocationDto([void updates(ReserveAllocationDtoBuilder b)]) =
      _$ReserveAllocationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReserveAllocationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReserveAllocationDto> get serializer =>
      _$ReserveAllocationDtoSerializer();
}

class _$ReserveAllocationDtoSerializer
    implements PrimitiveSerializer<ReserveAllocationDto> {
  @override
  final Iterable<Type> types = const [
    ReserveAllocationDto,
    _$ReserveAllocationDto,
  ];

  @override
  final String wireName = r'ReserveAllocationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReserveAllocationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'resource_kind';
    yield serializers.serialize(
      object.resourceKind,
      specifiedType: const FullType(ReserveAllocationDtoResourceKindEnum),
    );
    yield r'resource_id';
    yield serializers.serialize(
      object.resourceId,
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
      specifiedType: const FullType(ReserveAllocationDtoBorrowerTypeEnum),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReserveAllocationDto object, {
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
    required ReserveAllocationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'resource_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ReserveAllocationDtoResourceKindEnum),
          ) as ReserveAllocationDtoResourceKindEnum;
          result.resourceKind = valueDes;
          break;
        case r'resource_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.resourceId = valueDes;
          break;
        case r'borrower_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.borrowerId = valueDes;
          break;
        case r'borrower_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ReserveAllocationDtoBorrowerTypeEnum),
          ) as ReserveAllocationDtoBorrowerTypeEnum;
          result.borrowerType = valueDes;
          break;
        case r'expires_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.expiresAt = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReserveAllocationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReserveAllocationDtoBuilder();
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

class ReserveAllocationDtoResourceKindEnum extends EnumClass {
  /// Allocation kind
  @BuiltValueEnumConst(wireName: r'copy')
  static const ReserveAllocationDtoResourceKindEnum copy =
      _$reserveAllocationDtoResourceKindEnum_copy;

  /// Allocation kind
  @BuiltValueEnumConst(wireName: r'licence')
  static const ReserveAllocationDtoResourceKindEnum licence =
      _$reserveAllocationDtoResourceKindEnum_licence;

  static Serializer<ReserveAllocationDtoResourceKindEnum> get serializer =>
      _$reserveAllocationDtoResourceKindEnumSerializer;

  const ReserveAllocationDtoResourceKindEnum._(String name) : super(name);

  static BuiltSet<ReserveAllocationDtoResourceKindEnum> get values =>
      _$reserveAllocationDtoResourceKindEnumValues;
  static ReserveAllocationDtoResourceKindEnum valueOf(String name) =>
      _$reserveAllocationDtoResourceKindEnumValueOf(name);
}

class ReserveAllocationDtoBorrowerTypeEnum extends EnumClass {
  /// Borrower type
  @BuiltValueEnumConst(wireName: r'student')
  static const ReserveAllocationDtoBorrowerTypeEnum student =
      _$reserveAllocationDtoBorrowerTypeEnum_student;

  /// Borrower type
  @BuiltValueEnumConst(wireName: r'staff')
  static const ReserveAllocationDtoBorrowerTypeEnum staff =
      _$reserveAllocationDtoBorrowerTypeEnum_staff;

  static Serializer<ReserveAllocationDtoBorrowerTypeEnum> get serializer =>
      _$reserveAllocationDtoBorrowerTypeEnumSerializer;

  const ReserveAllocationDtoBorrowerTypeEnum._(String name) : super(name);

  static BuiltSet<ReserveAllocationDtoBorrowerTypeEnum> get values =>
      _$reserveAllocationDtoBorrowerTypeEnumValues;
  static ReserveAllocationDtoBorrowerTypeEnum valueOf(String name) =>
      _$reserveAllocationDtoBorrowerTypeEnumValueOf(name);
}
