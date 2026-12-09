//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/attendance_session_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/attendance_session_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_session_page_dto.g.dart';

/// AttendanceSessionPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AttendanceSessionPageDto
    implements
        Built<AttendanceSessionPageDto, AttendanceSessionPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<AttendanceSessionViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  AttendanceSessionPageMetaDto get meta;

  AttendanceSessionPageDto._();

  factory AttendanceSessionPageDto([
    void updates(AttendanceSessionPageDtoBuilder b),
  ]) = _$AttendanceSessionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendanceSessionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendanceSessionPageDto> get serializer =>
      _$AttendanceSessionPageDtoSerializer();
}

class _$AttendanceSessionPageDtoSerializer
    implements PrimitiveSerializer<AttendanceSessionPageDto> {
  @override
  final Iterable<Type> types = const [
    AttendanceSessionPageDto,
    _$AttendanceSessionPageDto,
  ];

  @override
  final String wireName = r'AttendanceSessionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendanceSessionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AttendanceSessionViewDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AttendanceSessionPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttendanceSessionPageDto object, {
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
    required AttendanceSessionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AttendanceSessionViewDto),
                    ]),
                  )
                  as BuiltList<AttendanceSessionViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AttendanceSessionPageMetaDto),
                  )
                  as AttendanceSessionPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttendanceSessionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendanceSessionPageDtoBuilder();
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
