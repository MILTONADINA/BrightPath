//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_session_status_dto.g.dart';

/// AttendanceSessionStatusDto
///
/// Properties:
/// * [status]
@BuiltValue()
abstract class AttendanceSessionStatusDto
    implements
        Built<AttendanceSessionStatusDto, AttendanceSessionStatusDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  String get status;

  AttendanceSessionStatusDto._();

  factory AttendanceSessionStatusDto([
    void updates(AttendanceSessionStatusDtoBuilder b),
  ]) = _$AttendanceSessionStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendanceSessionStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendanceSessionStatusDto> get serializer =>
      _$AttendanceSessionStatusDtoSerializer();
}

class _$AttendanceSessionStatusDtoSerializer
    implements PrimitiveSerializer<AttendanceSessionStatusDto> {
  @override
  final Iterable<Type> types = const [
    AttendanceSessionStatusDto,
    _$AttendanceSessionStatusDto,
  ];

  @override
  final String wireName = r'AttendanceSessionStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendanceSessionStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttendanceSessionStatusDto object, {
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
    required AttendanceSessionStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttendanceSessionStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendanceSessionStatusDtoBuilder();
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
