//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_session_batch_publish_dto.g.dart';

/// TertiaryAttendanceSessionBatchPublishDto
///
/// Properties:
/// * [intentId] - Client intent bound to the Idempotency-Key
/// * [organizationId] - ADR-006 school leaf
/// * [timetableVersion] - Timetable version the publisher reviewed
@BuiltValue()
abstract class TertiaryAttendanceSessionBatchPublishDto
    implements
        Built<
          TertiaryAttendanceSessionBatchPublishDto,
          TertiaryAttendanceSessionBatchPublishDtoBuilder
        > {
  /// Client intent bound to the Idempotency-Key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ADR-006 school leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Timetable version the publisher reviewed
  @BuiltValueField(wireName: r'timetable_version')
  num get timetableVersion;

  TertiaryAttendanceSessionBatchPublishDto._();

  factory TertiaryAttendanceSessionBatchPublishDto([
    void updates(TertiaryAttendanceSessionBatchPublishDtoBuilder b),
  ]) = _$TertiaryAttendanceSessionBatchPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceSessionBatchPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceSessionBatchPublishDto> get serializer =>
      _$TertiaryAttendanceSessionBatchPublishDtoSerializer();
}

class _$TertiaryAttendanceSessionBatchPublishDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceSessionBatchPublishDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceSessionBatchPublishDto,
    _$TertiaryAttendanceSessionBatchPublishDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceSessionBatchPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceSessionBatchPublishDto object, {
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
    yield r'timetable_version';
    yield serializers.serialize(
      object.timetableVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceSessionBatchPublishDto object, {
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
    required TertiaryAttendanceSessionBatchPublishDtoBuilder result,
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
        case r'timetable_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.timetableVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceSessionBatchPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceSessionBatchPublishDtoBuilder();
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
