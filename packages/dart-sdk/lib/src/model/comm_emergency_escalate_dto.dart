//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_emergency_escalate_dto.g.dart';

/// CommEmergencyEscalateDto
///
/// Properties:
/// * [intentId] - Idempotency key for this step
/// * [organizationId] - The school (organization) the incident belongs to
/// * [templateKey] - Key of a school-approved emergency template; no template is approved yet (LB-07)
/// * [claims] - Incident claims the message would make. Safety, police presence, closure and next-update claims are refused without current incident evidence.
/// * [recipientIds] - Named recipients of this escalation (at most 100 per step)
/// * [manualFallbackRef] - Reference to the rehearsed manual fallback path used for unreachable recipients
@BuiltValue()
abstract class CommEmergencyEscalateDto
    implements
        Built<CommEmergencyEscalateDto, CommEmergencyEscalateDtoBuilder> {
  /// Idempotency key for this step
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The school (organization) the incident belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Key of a school-approved emergency template; no template is approved yet (LB-07)
  @BuiltValueField(wireName: r'template_key')
  String? get templateKey;

  /// Incident claims the message would make. Safety, police presence, closure and next-update claims are refused without current incident evidence.
  @BuiltValueField(wireName: r'claims')
  BuiltList<String>? get claims;

  /// Named recipients of this escalation (at most 100 per step)
  @BuiltValueField(wireName: r'recipient_ids')
  BuiltList<String> get recipientIds;

  /// Reference to the rehearsed manual fallback path used for unreachable recipients
  @BuiltValueField(wireName: r'manual_fallback_ref')
  String get manualFallbackRef;

  CommEmergencyEscalateDto._();

  factory CommEmergencyEscalateDto([
    void updates(CommEmergencyEscalateDtoBuilder b),
  ]) = _$CommEmergencyEscalateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommEmergencyEscalateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommEmergencyEscalateDto> get serializer =>
      _$CommEmergencyEscalateDtoSerializer();
}

class _$CommEmergencyEscalateDtoSerializer
    implements PrimitiveSerializer<CommEmergencyEscalateDto> {
  @override
  final Iterable<Type> types = const [
    CommEmergencyEscalateDto,
    _$CommEmergencyEscalateDto,
  ];

  @override
  final String wireName = r'CommEmergencyEscalateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommEmergencyEscalateDto object, {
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
    if (object.templateKey != null) {
      yield r'template_key';
      yield serializers.serialize(
        object.templateKey,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.claims != null) {
      yield r'claims';
      yield serializers.serialize(
        object.claims,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'recipient_ids';
    yield serializers.serialize(
      object.recipientIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'manual_fallback_ref';
    yield serializers.serialize(
      object.manualFallbackRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommEmergencyEscalateDto object, {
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
    required CommEmergencyEscalateDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'template_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.templateKey = valueDes;
          break;
        case r'claims':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.claims.replace(valueDes);
          break;
        case r'recipient_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.recipientIds.replace(valueDes);
          break;
        case r'manual_fallback_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manualFallbackRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommEmergencyEscalateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommEmergencyEscalateDtoBuilder();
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
