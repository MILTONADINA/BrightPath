//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_counters_dto.g.dart';

/// LmsForumCountersDto
///
/// Properties:
/// * [views] - Telemetry only; never grants access
/// * [replies] - Telemetry only; never grants access
@BuiltValue()
abstract class LmsForumCountersDto
    implements Built<LmsForumCountersDto, LmsForumCountersDtoBuilder> {
  /// Telemetry only; never grants access
  @BuiltValueField(wireName: r'views')
  num get views;

  /// Telemetry only; never grants access
  @BuiltValueField(wireName: r'replies')
  num get replies;

  LmsForumCountersDto._();

  factory LmsForumCountersDto([void updates(LmsForumCountersDtoBuilder b)]) =
      _$LmsForumCountersDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumCountersDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumCountersDto> get serializer =>
      _$LmsForumCountersDtoSerializer();
}

class _$LmsForumCountersDtoSerializer
    implements PrimitiveSerializer<LmsForumCountersDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumCountersDto,
    _$LmsForumCountersDto,
  ];

  @override
  final String wireName = r'LmsForumCountersDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumCountersDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'views';
    yield serializers.serialize(
      object.views,
      specifiedType: const FullType(num),
    );
    yield r'replies';
    yield serializers.serialize(
      object.replies,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumCountersDto object, {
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
    required LmsForumCountersDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'views':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.views = valueDes;
          break;
        case r'replies':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.replies = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsForumCountersDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumCountersDtoBuilder();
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
