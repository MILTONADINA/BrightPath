//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_policy_dto.g.dart';

/// PublishPolicyDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same published version
/// * [baseVersion] - Authoritative base version the caller last read (the draft version_no). The transition, operation and contract version are server-derived and never read from the request. Under the current report-only contract entry a missing or stale value is logged, not refused.
@BuiltValue()
abstract class PublishPolicyDto
    implements Built<PublishPolicyDto, PublishPolicyDtoBuilder> {
  /// Client intent; a replay returns the same published version
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Authoritative base version the caller last read (the draft version_no). The transition, operation and contract version are server-derived and never read from the request. Under the current report-only contract entry a missing or stale value is logged, not refused.
  @BuiltValueField(wireName: r'base_version')
  num? get baseVersion;

  PublishPolicyDto._();

  factory PublishPolicyDto([void updates(PublishPolicyDtoBuilder b)]) =
      _$PublishPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishPolicyDto> get serializer =>
      _$PublishPolicyDtoSerializer();
}

class _$PublishPolicyDtoSerializer
    implements PrimitiveSerializer<PublishPolicyDto> {
  @override
  final Iterable<Type> types = const [PublishPolicyDto, _$PublishPolicyDto];

  @override
  final String wireName = r'PublishPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType.nullable(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishPolicyDto object, {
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
    required PublishPolicyDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.baseVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishPolicyDtoBuilder();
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
