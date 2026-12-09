//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_moderation_result_dto.g.dart';

/// AlumniJcModerationResultDto
///
/// Properties:
/// * [postingId]
/// * [decision]
/// * [version]
@BuiltValue()
abstract class AlumniJcModerationResultDto
    implements
        Built<AlumniJcModerationResultDto, AlumniJcModerationResultDtoBuilder> {
  @BuiltValueField(wireName: r'posting_id')
  String get postingId;

  @BuiltValueField(wireName: r'decision')
  String get decision;

  @BuiltValueField(wireName: r'version')
  num get version;

  AlumniJcModerationResultDto._();

  factory AlumniJcModerationResultDto([
    void updates(AlumniJcModerationResultDtoBuilder b),
  ]) = _$AlumniJcModerationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcModerationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcModerationResultDto> get serializer =>
      _$AlumniJcModerationResultDtoSerializer();
}

class _$AlumniJcModerationResultDtoSerializer
    implements PrimitiveSerializer<AlumniJcModerationResultDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcModerationResultDto,
    _$AlumniJcModerationResultDto,
  ];

  @override
  final String wireName = r'AlumniJcModerationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcModerationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'posting_id';
    yield serializers.serialize(
      object.postingId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcModerationResultDto object, {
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
    required AlumniJcModerationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'posting_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.postingId = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decision = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcModerationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcModerationResultDtoBuilder();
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
