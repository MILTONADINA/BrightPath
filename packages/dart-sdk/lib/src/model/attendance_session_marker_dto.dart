//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_session_marker_dto.g.dart';

/// AttendanceSessionMarkerDto
///
/// Properties:
/// * [fullName]
@BuiltValue()
abstract class AttendanceSessionMarkerDto
    implements
        Built<AttendanceSessionMarkerDto, AttendanceSessionMarkerDtoBuilder> {
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  AttendanceSessionMarkerDto._();

  factory AttendanceSessionMarkerDto([
    void updates(AttendanceSessionMarkerDtoBuilder b),
  ]) = _$AttendanceSessionMarkerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendanceSessionMarkerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendanceSessionMarkerDto> get serializer =>
      _$AttendanceSessionMarkerDtoSerializer();
}

class _$AttendanceSessionMarkerDtoSerializer
    implements PrimitiveSerializer<AttendanceSessionMarkerDto> {
  @override
  final Iterable<Type> types = const [
    AttendanceSessionMarkerDto,
    _$AttendanceSessionMarkerDto,
  ];

  @override
  final String wireName = r'AttendanceSessionMarkerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendanceSessionMarkerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'full_name';
    yield object.fullName == null
        ? null
        : serializers.serialize(
            object.fullName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttendanceSessionMarkerDto object, {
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
    required AttendanceSessionMarkerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttendanceSessionMarkerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendanceSessionMarkerDtoBuilder();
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
