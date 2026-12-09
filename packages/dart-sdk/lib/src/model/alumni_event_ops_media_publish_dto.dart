//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_media_publish_dto.g.dart';

/// AlumniEventOpsMediaPublishDto
///
/// Properties:
/// * [intentId] - Logical mutation id (replay returns the committed fact)
/// * [organizationId] - Leaf school (ADR-006)
/// * [version]
/// * [audience] - Audience the publisher confirms (must equal the draft)
@BuiltValue()
abstract class AlumniEventOpsMediaPublishDto
    implements
        Built<
          AlumniEventOpsMediaPublishDto,
          AlumniEventOpsMediaPublishDtoBuilder
        > {
  /// Logical mutation id (replay returns the committed fact)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// Audience the publisher confirms (must equal the draft)
  @BuiltValueField(wireName: r'audience')
  String get audience;

  AlumniEventOpsMediaPublishDto._();

  factory AlumniEventOpsMediaPublishDto([
    void updates(AlumniEventOpsMediaPublishDtoBuilder b),
  ]) = _$AlumniEventOpsMediaPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsMediaPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsMediaPublishDto> get serializer =>
      _$AlumniEventOpsMediaPublishDtoSerializer();
}

class _$AlumniEventOpsMediaPublishDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsMediaPublishDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsMediaPublishDto,
    _$AlumniEventOpsMediaPublishDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsMediaPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsMediaPublishDto object, {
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsMediaPublishDto object, {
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
    required AlumniEventOpsMediaPublishDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsMediaPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsMediaPublishDtoBuilder();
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
