//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_scheduled_job_dto.g.dart';

/// UpdateScheduledJobDto
///
/// Properties:
/// * [isActive] - Whether the job is active
/// * [schedule] - Cron schedule expression
@BuiltValue()
abstract class UpdateScheduledJobDto
    implements Built<UpdateScheduledJobDto, UpdateScheduledJobDtoBuilder> {
  /// Whether the job is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Cron schedule expression
  @BuiltValueField(wireName: r'schedule')
  String? get schedule;

  UpdateScheduledJobDto._();

  factory UpdateScheduledJobDto([
    void updates(UpdateScheduledJobDtoBuilder b),
  ]) = _$UpdateScheduledJobDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateScheduledJobDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateScheduledJobDto> get serializer =>
      _$UpdateScheduledJobDtoSerializer();
}

class _$UpdateScheduledJobDtoSerializer
    implements PrimitiveSerializer<UpdateScheduledJobDto> {
  @override
  final Iterable<Type> types = const [
    UpdateScheduledJobDto,
    _$UpdateScheduledJobDto,
  ];

  @override
  final String wireName = r'UpdateScheduledJobDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateScheduledJobDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.schedule != null) {
      yield r'schedule';
      yield serializers.serialize(
        object.schedule,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateScheduledJobDto object, {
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
    required UpdateScheduledJobDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        case r'schedule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schedule = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateScheduledJobDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateScheduledJobDtoBuilder();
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
