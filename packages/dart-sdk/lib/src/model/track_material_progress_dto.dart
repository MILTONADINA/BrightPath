//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'track_material_progress_dto.g.dart';

/// TrackMaterialProgressDto
///
/// Properties:
/// * [progress] - Progress percent (0-100)
/// * [completed] - Whether the material is fully completed
/// * [timeSpentSeconds] - Seconds spent on this access
@BuiltValue()
abstract class TrackMaterialProgressDto
    implements
        Built<TrackMaterialProgressDto, TrackMaterialProgressDtoBuilder> {
  /// Progress percent (0-100)
  @BuiltValueField(wireName: r'progress')
  num get progress;

  /// Whether the material is fully completed
  @BuiltValueField(wireName: r'completed')
  bool? get completed;

  /// Seconds spent on this access
  @BuiltValueField(wireName: r'time_spent_seconds')
  num? get timeSpentSeconds;

  TrackMaterialProgressDto._();

  factory TrackMaterialProgressDto([
    void updates(TrackMaterialProgressDtoBuilder b),
  ]) = _$TrackMaterialProgressDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TrackMaterialProgressDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TrackMaterialProgressDto> get serializer =>
      _$TrackMaterialProgressDtoSerializer();
}

class _$TrackMaterialProgressDtoSerializer
    implements PrimitiveSerializer<TrackMaterialProgressDto> {
  @override
  final Iterable<Type> types = const [
    TrackMaterialProgressDto,
    _$TrackMaterialProgressDto,
  ];

  @override
  final String wireName = r'TrackMaterialProgressDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TrackMaterialProgressDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'progress';
    yield serializers.serialize(
      object.progress,
      specifiedType: const FullType(num),
    );
    if (object.completed != null) {
      yield r'completed';
      yield serializers.serialize(
        object.completed,
        specifiedType: const FullType(bool),
      );
    }
    if (object.timeSpentSeconds != null) {
      yield r'time_spent_seconds';
      yield serializers.serialize(
        object.timeSpentSeconds,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TrackMaterialProgressDto object, {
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
    required TrackMaterialProgressDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'progress':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.progress = valueDes;
          break;
        case r'completed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.completed = valueDes;
          break;
        case r'time_spent_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.timeSpentSeconds = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TrackMaterialProgressDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TrackMaterialProgressDtoBuilder();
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
