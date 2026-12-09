//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_publish_dto.g.dart';

/// TimetableVersionPublishDto
///
/// Properties:
/// * [intentId]
/// * [baseVersion] - Draft revision that was validated
@BuiltValue()
abstract class TimetableVersionPublishDto
    implements
        Built<TimetableVersionPublishDto, TimetableVersionPublishDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Draft revision that was validated
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  TimetableVersionPublishDto._();

  factory TimetableVersionPublishDto([
    void updates(TimetableVersionPublishDtoBuilder b),
  ]) = _$TimetableVersionPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionPublishDto> get serializer =>
      _$TimetableVersionPublishDtoSerializer();
}

class _$TimetableVersionPublishDtoSerializer
    implements PrimitiveSerializer<TimetableVersionPublishDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionPublishDto,
    _$TimetableVersionPublishDto,
  ];

  @override
  final String wireName = r'TimetableVersionPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionPublishDto object, {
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
    required TimetableVersionPublishDtoBuilder result,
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
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
  TimetableVersionPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionPublishDtoBuilder();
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
