//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_announcement_lifecycle_dto.g.dart';

/// DurableProcessAnnouncementLifecycleDto
///
/// Properties:
/// * [baseVersion]
/// * [intentId]
@BuiltValue()
abstract class DurableProcessAnnouncementLifecycleDto
    implements
        Built<
          DurableProcessAnnouncementLifecycleDto,
          DurableProcessAnnouncementLifecycleDtoBuilder
        > {
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DurableProcessAnnouncementLifecycleDto._();

  factory DurableProcessAnnouncementLifecycleDto([
    void updates(DurableProcessAnnouncementLifecycleDtoBuilder b),
  ]) = _$DurableProcessAnnouncementLifecycleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessAnnouncementLifecycleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessAnnouncementLifecycleDto> get serializer =>
      _$DurableProcessAnnouncementLifecycleDtoSerializer();
}

class _$DurableProcessAnnouncementLifecycleDtoSerializer
    implements PrimitiveSerializer<DurableProcessAnnouncementLifecycleDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessAnnouncementLifecycleDto,
    _$DurableProcessAnnouncementLifecycleDto,
  ];

  @override
  final String wireName = r'DurableProcessAnnouncementLifecycleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessAnnouncementLifecycleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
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
    DurableProcessAnnouncementLifecycleDto object, {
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
    required DurableProcessAnnouncementLifecycleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  DurableProcessAnnouncementLifecycleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessAnnouncementLifecycleDtoBuilder();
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
