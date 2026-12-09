//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_attendance_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_session_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_session_page_dto.g.dart';

/// TertiaryAttendanceSessionPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class TertiaryAttendanceSessionPageDto
    implements
        Built<
          TertiaryAttendanceSessionPageDto,
          TertiaryAttendanceSessionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryAttendanceSessionViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  TertiaryAttendancePageMetaDto get meta;

  TertiaryAttendanceSessionPageDto._();

  factory TertiaryAttendanceSessionPageDto([
    void updates(TertiaryAttendanceSessionPageDtoBuilder b),
  ]) = _$TertiaryAttendanceSessionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceSessionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceSessionPageDto> get serializer =>
      _$TertiaryAttendanceSessionPageDtoSerializer();
}

class _$TertiaryAttendanceSessionPageDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceSessionPageDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceSessionPageDto,
    _$TertiaryAttendanceSessionPageDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceSessionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceSessionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryAttendanceSessionViewDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TertiaryAttendancePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceSessionPageDto object, {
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
    required TertiaryAttendanceSessionPageDtoBuilder result,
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
                      FullType(TertiaryAttendanceSessionViewDto),
                    ]),
                  )
                  as BuiltList<TertiaryAttendanceSessionViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendancePageMetaDto,
                    ),
                  )
                  as TertiaryAttendancePageMetaDto;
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
  TertiaryAttendanceSessionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceSessionPageDtoBuilder();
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
