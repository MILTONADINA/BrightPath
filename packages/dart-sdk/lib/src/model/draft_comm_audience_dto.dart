//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_comm_audience_dto.g.dart';

/// DraftCommAudienceDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [conversationId]
/// * [purpose]
/// * [locale]
/// * [memberRelationshipIds]
/// * [supersedesAudienceId]
/// * [reason]
@BuiltValue()
abstract class DraftCommAudienceDto
    implements Built<DraftCommAudienceDto, DraftCommAudienceDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'conversation_id')
  String get conversationId;

  @BuiltValueField(wireName: r'purpose')
  DraftCommAudienceDtoPurposeEnum get purpose;
  // enum purposeEnum {  guardian_messaging,  payer_notices,  pickup_coordination,  };

  @BuiltValueField(wireName: r'locale')
  String get locale;

  @BuiltValueField(wireName: r'member_relationship_ids')
  BuiltList<String> get memberRelationshipIds;

  @BuiltValueField(wireName: r'supersedes_audience_id')
  String? get supersedesAudienceId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  DraftCommAudienceDto._();

  factory DraftCommAudienceDto([void updates(DraftCommAudienceDtoBuilder b)]) =
      _$DraftCommAudienceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftCommAudienceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftCommAudienceDto> get serializer =>
      _$DraftCommAudienceDtoSerializer();
}

class _$DraftCommAudienceDtoSerializer
    implements PrimitiveSerializer<DraftCommAudienceDto> {
  @override
  final Iterable<Type> types = const [
    DraftCommAudienceDto,
    _$DraftCommAudienceDto
  ];

  @override
  final String wireName = r'DraftCommAudienceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftCommAudienceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'conversation_id';
    yield serializers.serialize(
      object.conversationId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(DraftCommAudienceDtoPurposeEnum),
    );
    yield r'locale';
    yield serializers.serialize(
      object.locale,
      specifiedType: const FullType(String),
    );
    yield r'member_relationship_ids';
    yield serializers.serialize(
      object.memberRelationshipIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.supersedesAudienceId != null) {
      yield r'supersedes_audience_id';
      yield serializers.serialize(
        object.supersedesAudienceId,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftCommAudienceDto object, {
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
    required DraftCommAudienceDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'conversation_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.conversationId = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DraftCommAudienceDtoPurposeEnum),
          ) as DraftCommAudienceDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'locale':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.locale = valueDes;
          break;
        case r'member_relationship_ids':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.memberRelationshipIds.replace(valueDes);
          break;
        case r'supersedes_audience_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supersedesAudienceId = valueDes;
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
  DraftCommAudienceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftCommAudienceDtoBuilder();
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

class DraftCommAudienceDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian_messaging')
  static const DraftCommAudienceDtoPurposeEnum guardianMessaging =
      _$draftCommAudienceDtoPurposeEnum_guardianMessaging;
  @BuiltValueEnumConst(wireName: r'payer_notices')
  static const DraftCommAudienceDtoPurposeEnum payerNotices =
      _$draftCommAudienceDtoPurposeEnum_payerNotices;
  @BuiltValueEnumConst(wireName: r'pickup_coordination')
  static const DraftCommAudienceDtoPurposeEnum pickupCoordination =
      _$draftCommAudienceDtoPurposeEnum_pickupCoordination;

  static Serializer<DraftCommAudienceDtoPurposeEnum> get serializer =>
      _$draftCommAudienceDtoPurposeEnumSerializer;

  const DraftCommAudienceDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<DraftCommAudienceDtoPurposeEnum> get values =>
      _$draftCommAudienceDtoPurposeEnumValues;
  static DraftCommAudienceDtoPurposeEnum valueOf(String name) =>
      _$draftCommAudienceDtoPurposeEnumValueOf(name);
}
