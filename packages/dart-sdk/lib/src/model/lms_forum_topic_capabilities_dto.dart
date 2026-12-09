//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_topic_capabilities_dto.g.dart';

/// LmsForumTopicCapabilitiesDto
///
/// Properties:
/// * [canPin]
/// * [canLock]
/// * [canEndorse]
@BuiltValue()
abstract class LmsForumTopicCapabilitiesDto
    implements
        Built<
          LmsForumTopicCapabilitiesDto,
          LmsForumTopicCapabilitiesDtoBuilder
        > {
  @BuiltValueField(wireName: r'can_pin')
  bool get canPin;

  @BuiltValueField(wireName: r'can_lock')
  bool get canLock;

  @BuiltValueField(wireName: r'can_endorse')
  bool get canEndorse;

  LmsForumTopicCapabilitiesDto._();

  factory LmsForumTopicCapabilitiesDto([
    void updates(LmsForumTopicCapabilitiesDtoBuilder b),
  ]) = _$LmsForumTopicCapabilitiesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumTopicCapabilitiesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumTopicCapabilitiesDto> get serializer =>
      _$LmsForumTopicCapabilitiesDtoSerializer();
}

class _$LmsForumTopicCapabilitiesDtoSerializer
    implements PrimitiveSerializer<LmsForumTopicCapabilitiesDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumTopicCapabilitiesDto,
    _$LmsForumTopicCapabilitiesDto,
  ];

  @override
  final String wireName = r'LmsForumTopicCapabilitiesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumTopicCapabilitiesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'can_pin';
    yield serializers.serialize(
      object.canPin,
      specifiedType: const FullType(bool),
    );
    yield r'can_lock';
    yield serializers.serialize(
      object.canLock,
      specifiedType: const FullType(bool),
    );
    yield r'can_endorse';
    yield serializers.serialize(
      object.canEndorse,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumTopicCapabilitiesDto object, {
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
    required LmsForumTopicCapabilitiesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'can_pin':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canPin = valueDes;
          break;
        case r'can_lock':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canLock = valueDes;
          break;
        case r'can_endorse':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canEndorse = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsForumTopicCapabilitiesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumTopicCapabilitiesDtoBuilder();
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
