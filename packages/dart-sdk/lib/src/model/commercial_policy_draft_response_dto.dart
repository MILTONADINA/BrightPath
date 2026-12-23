//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'commercial_policy_draft_response_dto.g.dart';

/// CommercialPolicyDraftResponseDto
///
/// Properties:
/// * [id]
/// * [family]
/// * [tenantId]
/// * [terms]
/// * [effectiveFrom]
/// * [validTo]
/// * [reason]
/// * [draftedBy]
/// * [createdAt]
@BuiltValue()
abstract class CommercialPolicyDraftResponseDto
    implements
        Built<CommercialPolicyDraftResponseDto,
            CommercialPolicyDraftResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'family')
  CommercialPolicyDraftResponseDtoFamilyEnum get family;
  // enum familyEnum {  cancellation,  subscription,  };

  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  @BuiltValueField(wireName: r'terms')
  BuiltMap<String, JsonObject?> get terms;

  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime? get validTo;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  CommercialPolicyDraftResponseDto._();

  factory CommercialPolicyDraftResponseDto(
          [void updates(CommercialPolicyDraftResponseDtoBuilder b)]) =
      _$CommercialPolicyDraftResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommercialPolicyDraftResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommercialPolicyDraftResponseDto> get serializer =>
      _$CommercialPolicyDraftResponseDtoSerializer();
}

class _$CommercialPolicyDraftResponseDtoSerializer
    implements PrimitiveSerializer<CommercialPolicyDraftResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommercialPolicyDraftResponseDto,
    _$CommercialPolicyDraftResponseDto
  ];

  @override
  final String wireName = r'CommercialPolicyDraftResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommercialPolicyDraftResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(CommercialPolicyDraftResponseDtoFamilyEnum),
    );
    yield r'tenant_id';
    yield object.tenantId == null
        ? null
        : serializers.serialize(
            object.tenantId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'terms';
    yield serializers.serialize(
      object.terms,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
    yield r'effective_from';
    yield object.effectiveFrom == null
        ? null
        : serializers.serialize(
            object.effectiveFrom,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'valid_to';
    yield object.validTo == null
        ? null
        : serializers.serialize(
            object.validTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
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
    CommercialPolicyDraftResponseDto object, {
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
    required CommercialPolicyDraftResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CommercialPolicyDraftResponseDtoFamilyEnum),
          ) as CommercialPolicyDraftResponseDtoFamilyEnum;
          result.family = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.tenantId = valueDes;
          break;
        case r'terms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.terms.replace(valueDes);
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.validTo = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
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
  CommercialPolicyDraftResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommercialPolicyDraftResponseDtoBuilder();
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

class CommercialPolicyDraftResponseDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cancellation')
  static const CommercialPolicyDraftResponseDtoFamilyEnum cancellation =
      _$commercialPolicyDraftResponseDtoFamilyEnum_cancellation;
  @BuiltValueEnumConst(wireName: r'subscription')
  static const CommercialPolicyDraftResponseDtoFamilyEnum subscription =
      _$commercialPolicyDraftResponseDtoFamilyEnum_subscription;

  static Serializer<CommercialPolicyDraftResponseDtoFamilyEnum>
      get serializer => _$commercialPolicyDraftResponseDtoFamilyEnumSerializer;

  const CommercialPolicyDraftResponseDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<CommercialPolicyDraftResponseDtoFamilyEnum> get values =>
      _$commercialPolicyDraftResponseDtoFamilyEnumValues;
  static CommercialPolicyDraftResponseDtoFamilyEnum valueOf(String name) =>
      _$commercialPolicyDraftResponseDtoFamilyEnumValueOf(name);
}
