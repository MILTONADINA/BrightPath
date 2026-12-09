//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_exit_fence_dto.g.dart';

/// PrincipalCapabilitiesExitFenceDto
///
/// Properties:
/// * [intentId]
/// * [principalId]
/// * [organizationId]
/// * [effectiveAt] - Effective exit boundary
@BuiltValue()
abstract class PrincipalCapabilitiesExitFenceDto
    implements
        Built<
          PrincipalCapabilitiesExitFenceDto,
          PrincipalCapabilitiesExitFenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Effective exit boundary
  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  PrincipalCapabilitiesExitFenceDto._();

  factory PrincipalCapabilitiesExitFenceDto([
    void updates(PrincipalCapabilitiesExitFenceDtoBuilder b),
  ]) = _$PrincipalCapabilitiesExitFenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCapabilitiesExitFenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesExitFenceDto> get serializer =>
      _$PrincipalCapabilitiesExitFenceDtoSerializer();
}

class _$PrincipalCapabilitiesExitFenceDtoSerializer
    implements PrimitiveSerializer<PrincipalCapabilitiesExitFenceDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesExitFenceDto,
    _$PrincipalCapabilitiesExitFenceDto,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesExitFenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesExitFenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalCapabilitiesExitFenceDto object, {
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
    required PrincipalCapabilitiesExitFenceDtoBuilder result,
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
        case r'principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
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
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalCapabilitiesExitFenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesExitFenceDtoBuilder();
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
