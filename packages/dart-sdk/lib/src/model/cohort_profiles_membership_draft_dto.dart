//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_membership_draft_dto.g.dart';

/// CohortProfilesMembershipDraftDto
///
/// Properties:
/// * [intentId] - Stable intent id; a replay with a different body is refused
/// * [tenantId]
/// * [cohortKey]
/// * [status]
/// * [reason] - Why this membership change is proposed
@BuiltValue()
abstract class CohortProfilesMembershipDraftDto
    implements
        Built<CohortProfilesMembershipDraftDto,
            CohortProfilesMembershipDraftDtoBuilder> {
  /// Stable intent id; a replay with a different body is refused
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'cohort_key')
  String get cohortKey;

  @BuiltValueField(wireName: r'status')
  CohortProfilesMembershipDraftDtoStatusEnum get status;
  // enum statusEnum {  ACTIVE,  REMOVED,  };

  /// Why this membership change is proposed
  @BuiltValueField(wireName: r'reason')
  String get reason;

  CohortProfilesMembershipDraftDto._();

  factory CohortProfilesMembershipDraftDto(
          [void updates(CohortProfilesMembershipDraftDtoBuilder b)]) =
      _$CohortProfilesMembershipDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesMembershipDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesMembershipDraftDto> get serializer =>
      _$CohortProfilesMembershipDraftDtoSerializer();
}

class _$CohortProfilesMembershipDraftDtoSerializer
    implements PrimitiveSerializer<CohortProfilesMembershipDraftDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesMembershipDraftDto,
    _$CohortProfilesMembershipDraftDto
  ];

  @override
  final String wireName = r'CohortProfilesMembershipDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesMembershipDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_key';
    yield serializers.serialize(
      object.cohortKey,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CohortProfilesMembershipDraftDtoStatusEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesMembershipDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CohortProfilesMembershipDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'cohort_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.cohortKey = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CohortProfilesMembershipDraftDtoStatusEnum),
          ) as CohortProfilesMembershipDraftDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesMembershipDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesMembershipDraftDtoBuilder();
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

class CohortProfilesMembershipDraftDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const CohortProfilesMembershipDraftDtoStatusEnum ACTIVE =
      _$cohortProfilesMembershipDraftDtoStatusEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'REMOVED')
  static const CohortProfilesMembershipDraftDtoStatusEnum REMOVED =
      _$cohortProfilesMembershipDraftDtoStatusEnum_REMOVED;

  static Serializer<CohortProfilesMembershipDraftDtoStatusEnum>
      get serializer => _$cohortProfilesMembershipDraftDtoStatusEnumSerializer;

  const CohortProfilesMembershipDraftDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesMembershipDraftDtoStatusEnum> get values =>
      _$cohortProfilesMembershipDraftDtoStatusEnumValues;
  static CohortProfilesMembershipDraftDtoStatusEnum valueOf(String name) =>
      _$cohortProfilesMembershipDraftDtoStatusEnumValueOf(name);
}
