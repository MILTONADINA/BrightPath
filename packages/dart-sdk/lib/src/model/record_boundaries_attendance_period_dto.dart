//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_attendance_period_dto.g.dart';

/// RecordBoundariesAttendancePeriodDto
///
/// Properties:
/// * [from]
/// * [to]
@BuiltValue()
abstract class RecordBoundariesAttendancePeriodDto
    implements
        Built<
          RecordBoundariesAttendancePeriodDto,
          RecordBoundariesAttendancePeriodDtoBuilder
        > {
  @BuiltValueField(wireName: r'from')
  Date? get from;

  @BuiltValueField(wireName: r'to')
  Date? get to;

  RecordBoundariesAttendancePeriodDto._();

  factory RecordBoundariesAttendancePeriodDto([
    void updates(RecordBoundariesAttendancePeriodDtoBuilder b),
  ]) = _$RecordBoundariesAttendancePeriodDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesAttendancePeriodDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesAttendancePeriodDto> get serializer =>
      _$RecordBoundariesAttendancePeriodDtoSerializer();
}

class _$RecordBoundariesAttendancePeriodDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesAttendancePeriodDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesAttendancePeriodDto,
    _$RecordBoundariesAttendancePeriodDto,
  ];

  @override
  final String wireName = r'RecordBoundariesAttendancePeriodDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesAttendancePeriodDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'from';
    yield object.from == null
        ? null
        : serializers.serialize(
            object.from,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'to';
    yield object.to == null
        ? null
        : serializers.serialize(
            object.to,
            specifiedType: const FullType.nullable(Date),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesAttendancePeriodDto object, {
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
    required RecordBoundariesAttendancePeriodDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.from = valueDes;
          break;
        case r'to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.to = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesAttendancePeriodDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesAttendancePeriodDtoBuilder();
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
