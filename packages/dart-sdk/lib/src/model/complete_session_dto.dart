//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'complete_session_dto.g.dart';

/// CompleteSessionDto
///
/// Properties:
/// * [summary] - Post-session summary.
/// * [recommendations] - Counselor recommendations.
@BuiltValue()
abstract class CompleteSessionDto
    implements Built<CompleteSessionDto, CompleteSessionDtoBuilder> {
  /// Post-session summary.
  @BuiltValueField(wireName: r'summary')
  String? get summary;

  /// Counselor recommendations.
  @BuiltValueField(wireName: r'recommendations')
  String? get recommendations;

  CompleteSessionDto._();

  factory CompleteSessionDto([void updates(CompleteSessionDtoBuilder b)]) =
      _$CompleteSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CompleteSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CompleteSessionDto> get serializer =>
      _$CompleteSessionDtoSerializer();
}

class _$CompleteSessionDtoSerializer
    implements PrimitiveSerializer<CompleteSessionDto> {
  @override
  final Iterable<Type> types = const [CompleteSessionDto, _$CompleteSessionDto];

  @override
  final String wireName = r'CompleteSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CompleteSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.summary != null) {
      yield r'summary';
      yield serializers.serialize(
        object.summary,
        specifiedType: const FullType(String),
      );
    }
    if (object.recommendations != null) {
      yield r'recommendations';
      yield serializers.serialize(
        object.recommendations,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CompleteSessionDto object, {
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
    required CompleteSessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.summary = valueDes;
          break;
        case r'recommendations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recommendations = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CompleteSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CompleteSessionDtoBuilder();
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
