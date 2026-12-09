//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/attendance_session_status_dto.dart';
import 'package:brightpath_api/src/model/attendance_session_marker_dto.dart';
import 'package:brightpath_api/src/model/attendance_session_ref_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_session_view_dto.g.dart';

/// AttendanceSessionViewDto
///
/// Properties:
/// * [id]
/// * [date]
/// * [sessionType]
/// * [createdAt]
/// * [classSections]
/// * [courses]
/// * [profiles]
/// * [attendanceRecords]
@BuiltValue()
abstract class AttendanceSessionViewDto
    implements
        Built<AttendanceSessionViewDto, AttendanceSessionViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'date')
  DateTime get date;

  @BuiltValueField(wireName: r'session_type')
  String? get sessionType;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'class_sections')
  AttendanceSessionRefDto? get classSections;

  @BuiltValueField(wireName: r'courses')
  AttendanceSessionRefDto? get courses;

  @BuiltValueField(wireName: r'profiles')
  AttendanceSessionMarkerDto? get profiles;

  @BuiltValueField(wireName: r'attendance_records')
  BuiltList<AttendanceSessionStatusDto> get attendanceRecords;

  AttendanceSessionViewDto._();

  factory AttendanceSessionViewDto([
    void updates(AttendanceSessionViewDtoBuilder b),
  ]) = _$AttendanceSessionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendanceSessionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendanceSessionViewDto> get serializer =>
      _$AttendanceSessionViewDtoSerializer();
}

class _$AttendanceSessionViewDtoSerializer
    implements PrimitiveSerializer<AttendanceSessionViewDto> {
  @override
  final Iterable<Type> types = const [
    AttendanceSessionViewDto,
    _$AttendanceSessionViewDto,
  ];

  @override
  final String wireName = r'AttendanceSessionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendanceSessionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(DateTime),
    );
    yield r'session_type';
    yield object.sessionType == null
        ? null
        : serializers.serialize(
            object.sessionType,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'class_sections';
    yield object.classSections == null
        ? null
        : serializers.serialize(
            object.classSections,
            specifiedType: const FullType.nullable(AttendanceSessionRefDto),
          );
    yield r'courses';
    yield object.courses == null
        ? null
        : serializers.serialize(
            object.courses,
            specifiedType: const FullType.nullable(AttendanceSessionRefDto),
          );
    yield r'profiles';
    yield object.profiles == null
        ? null
        : serializers.serialize(
            object.profiles,
            specifiedType: const FullType.nullable(AttendanceSessionMarkerDto),
          );
    yield r'attendance_records';
    yield serializers.serialize(
      object.attendanceRecords,
      specifiedType: const FullType(BuiltList, [
        FullType(AttendanceSessionStatusDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttendanceSessionViewDto object, {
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
    required AttendanceSessionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.date = valueDes;
          break;
        case r'session_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sessionType = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'class_sections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AttendanceSessionRefDto,
                    ),
                  )
                  as AttendanceSessionRefDto?;
          if (valueDes == null) continue;
          result.classSections.replace(valueDes);
          break;
        case r'courses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AttendanceSessionRefDto,
                    ),
                  )
                  as AttendanceSessionRefDto?;
          if (valueDes == null) continue;
          result.courses.replace(valueDes);
          break;
        case r'profiles':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AttendanceSessionMarkerDto,
                    ),
                  )
                  as AttendanceSessionMarkerDto?;
          if (valueDes == null) continue;
          result.profiles.replace(valueDes);
          break;
        case r'attendance_records':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AttendanceSessionStatusDto),
                    ]),
                  )
                  as BuiltList<AttendanceSessionStatusDto>;
          result.attendanceRecords.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttendanceSessionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendanceSessionViewDtoBuilder();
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
