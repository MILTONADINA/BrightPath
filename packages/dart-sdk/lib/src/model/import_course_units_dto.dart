//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/course_unit_import_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'import_course_units_dto.g.dart';

/// ImportCourseUnitsDto
///
/// Properties:
/// * [units]
@BuiltValue()
abstract class ImportCourseUnitsDto
    implements Built<ImportCourseUnitsDto, ImportCourseUnitsDtoBuilder> {
  @BuiltValueField(wireName: r'units')
  BuiltList<CourseUnitImportRowDto> get units;

  ImportCourseUnitsDto._();

  factory ImportCourseUnitsDto([void updates(ImportCourseUnitsDtoBuilder b)]) =
      _$ImportCourseUnitsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ImportCourseUnitsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ImportCourseUnitsDto> get serializer =>
      _$ImportCourseUnitsDtoSerializer();
}

class _$ImportCourseUnitsDtoSerializer
    implements PrimitiveSerializer<ImportCourseUnitsDto> {
  @override
  final Iterable<Type> types = const [
    ImportCourseUnitsDto,
    _$ImportCourseUnitsDto,
  ];

  @override
  final String wireName = r'ImportCourseUnitsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ImportCourseUnitsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'units';
    yield serializers.serialize(
      object.units,
      specifiedType: const FullType(BuiltList, [
        FullType(CourseUnitImportRowDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ImportCourseUnitsDto object, {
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
    required ImportCourseUnitsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'units':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CourseUnitImportRowDto),
                    ]),
                  )
                  as BuiltList<CourseUnitImportRowDto>;
          result.units.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ImportCourseUnitsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ImportCourseUnitsDtoBuilder();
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
