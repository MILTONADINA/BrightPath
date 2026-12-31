//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_comm_audience_dto.g.dart';

/// PublishCommAudienceDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [reason]
@BuiltValue()
abstract class PublishCommAudienceDto
    implements Built<PublishCommAudienceDto, PublishCommAudienceDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  PublishCommAudienceDto._();

  factory PublishCommAudienceDto(
          [void updates(PublishCommAudienceDtoBuilder b)]) =
      _$PublishCommAudienceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishCommAudienceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishCommAudienceDto> get serializer =>
      _$PublishCommAudienceDtoSerializer();
}

class _$PublishCommAudienceDtoSerializer
    implements PrimitiveSerializer<PublishCommAudienceDto> {
  @override
  final Iterable<Type> types = const [
    PublishCommAudienceDto,
    _$PublishCommAudienceDto
  ];

  @override
  final String wireName = r'PublishCommAudienceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishCommAudienceDto object, {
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
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishCommAudienceDto object, {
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
    required PublishCommAudienceDtoBuilder result,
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
  PublishCommAudienceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishCommAudienceDtoBuilder();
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
