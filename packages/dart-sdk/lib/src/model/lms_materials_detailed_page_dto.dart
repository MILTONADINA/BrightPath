//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/course_materials_page_meta_dto.dart';
import 'package:brightpath_api/src/model/lms_material_detailed_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_materials_detailed_page_dto.g.dart';

/// LmsMaterialsDetailedPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LmsMaterialsDetailedPageDto
    implements
        Built<LmsMaterialsDetailedPageDto, LmsMaterialsDetailedPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsMaterialDetailedRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  CourseMaterialsPageMetaDto get meta;

  LmsMaterialsDetailedPageDto._();

  factory LmsMaterialsDetailedPageDto([
    void updates(LmsMaterialsDetailedPageDtoBuilder b),
  ]) = _$LmsMaterialsDetailedPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMaterialsDetailedPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMaterialsDetailedPageDto> get serializer =>
      _$LmsMaterialsDetailedPageDtoSerializer();
}

class _$LmsMaterialsDetailedPageDtoSerializer
    implements PrimitiveSerializer<LmsMaterialsDetailedPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsMaterialsDetailedPageDto,
    _$LmsMaterialsDetailedPageDto,
  ];

  @override
  final String wireName = r'LmsMaterialsDetailedPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMaterialsDetailedPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsMaterialDetailedRowDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CourseMaterialsPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsMaterialsDetailedPageDto object, {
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
    required LmsMaterialsDetailedPageDtoBuilder result,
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
                      FullType(LmsMaterialDetailedRowDto),
                    ]),
                  )
                  as BuiltList<LmsMaterialDetailedRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CourseMaterialsPageMetaDto),
                  )
                  as CourseMaterialsPageMetaDto;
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
  LmsMaterialsDetailedPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMaterialsDetailedPageDtoBuilder();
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
