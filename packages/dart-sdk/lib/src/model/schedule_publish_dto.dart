//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'schedule_publish_dto.g.dart';

/// SchedulePublishDto
///
/// Properties:
/// * [noticeRef] - Reference to the notice given to the employee
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class SchedulePublishDto
    implements Built<SchedulePublishDto, SchedulePublishDtoBuilder> {
  /// Reference to the notice given to the employee
  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  SchedulePublishDto._();

  factory SchedulePublishDto([void updates(SchedulePublishDtoBuilder b)]) =
      _$SchedulePublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchedulePublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchedulePublishDto> get serializer =>
      _$SchedulePublishDtoSerializer();
}

class _$SchedulePublishDtoSerializer
    implements PrimitiveSerializer<SchedulePublishDto> {
  @override
  final Iterable<Type> types = const [SchedulePublishDto, _$SchedulePublishDto];

  @override
  final String wireName = r'SchedulePublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchedulePublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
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
    SchedulePublishDto object, {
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
    required SchedulePublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'notice_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.noticeRef = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  SchedulePublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchedulePublishDtoBuilder();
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
