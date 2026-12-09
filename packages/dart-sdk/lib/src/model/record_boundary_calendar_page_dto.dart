//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundary_calendar_view_dto.dart';
import 'package:brightpath_api/src/model/academic_calendar_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_calendar_page_dto.g.dart';

/// RecordBoundaryCalendarPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class RecordBoundaryCalendarPageDto
    implements
        Built<
          RecordBoundaryCalendarPageDto,
          RecordBoundaryCalendarPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<RecordBoundaryCalendarViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  AcademicCalendarPageMetaDto get meta;

  RecordBoundaryCalendarPageDto._();

  factory RecordBoundaryCalendarPageDto([
    void updates(RecordBoundaryCalendarPageDtoBuilder b),
  ]) = _$RecordBoundaryCalendarPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryCalendarPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryCalendarPageDto> get serializer =>
      _$RecordBoundaryCalendarPageDtoSerializer();
}

class _$RecordBoundaryCalendarPageDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryCalendarPageDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryCalendarPageDto,
    _$RecordBoundaryCalendarPageDto,
  ];

  @override
  final String wireName = r'RecordBoundaryCalendarPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryCalendarPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordBoundaryCalendarViewDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AcademicCalendarPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryCalendarPageDto object, {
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
    required RecordBoundaryCalendarPageDtoBuilder result,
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
                      FullType(RecordBoundaryCalendarViewDto),
                    ]),
                  )
                  as BuiltList<RecordBoundaryCalendarViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AcademicCalendarPageMetaDto),
                  )
                  as AcademicCalendarPageMetaDto;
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
  RecordBoundaryCalendarPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryCalendarPageDtoBuilder();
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
