//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/markable_attendance_class_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/markable_attendance_classes_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'markable_attendance_classes_response_dto.g.dart';

/// MarkableAttendanceClassesResponseDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class MarkableAttendanceClassesResponseDto
    implements
        Built<
          MarkableAttendanceClassesResponseDto,
          MarkableAttendanceClassesResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<MarkableAttendanceClassDto> get data;

  @BuiltValueField(wireName: r'meta')
  MarkableAttendanceClassesMetaDto get meta;

  MarkableAttendanceClassesResponseDto._();

  factory MarkableAttendanceClassesResponseDto([
    void updates(MarkableAttendanceClassesResponseDtoBuilder b),
  ]) = _$MarkableAttendanceClassesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MarkableAttendanceClassesResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MarkableAttendanceClassesResponseDto> get serializer =>
      _$MarkableAttendanceClassesResponseDtoSerializer();
}

class _$MarkableAttendanceClassesResponseDtoSerializer
    implements PrimitiveSerializer<MarkableAttendanceClassesResponseDto> {
  @override
  final Iterable<Type> types = const [
    MarkableAttendanceClassesResponseDto,
    _$MarkableAttendanceClassesResponseDto,
  ];

  @override
  final String wireName = r'MarkableAttendanceClassesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MarkableAttendanceClassesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(MarkableAttendanceClassDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(MarkableAttendanceClassesMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MarkableAttendanceClassesResponseDto object, {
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
    required MarkableAttendanceClassesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(MarkableAttendanceClassDto),
                    ]),
                  )
                  as BuiltList<MarkableAttendanceClassDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      MarkableAttendanceClassesMetaDto,
                    ),
                  )
                  as MarkableAttendanceClassesMetaDto;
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
  MarkableAttendanceClassesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MarkableAttendanceClassesResponseDtoBuilder();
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
