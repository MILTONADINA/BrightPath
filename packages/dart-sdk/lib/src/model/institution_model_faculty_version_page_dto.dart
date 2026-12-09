//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_model_version_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_model_faculty_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_faculty_version_page_dto.g.dart';

/// InstitutionModelFacultyVersionPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class InstitutionModelFacultyVersionPageDto
    implements
        Built<
          InstitutionModelFacultyVersionPageDto,
          InstitutionModelFacultyVersionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<InstitutionModelFacultyVersionDto> get data;

  @BuiltValueField(wireName: r'meta')
  InstitutionModelVersionPageMetaDto get meta;

  InstitutionModelFacultyVersionPageDto._();

  factory InstitutionModelFacultyVersionPageDto([
    void updates(InstitutionModelFacultyVersionPageDtoBuilder b),
  ]) = _$InstitutionModelFacultyVersionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelFacultyVersionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelFacultyVersionPageDto> get serializer =>
      _$InstitutionModelFacultyVersionPageDtoSerializer();
}

class _$InstitutionModelFacultyVersionPageDtoSerializer
    implements PrimitiveSerializer<InstitutionModelFacultyVersionPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelFacultyVersionPageDto,
    _$InstitutionModelFacultyVersionPageDto,
  ];

  @override
  final String wireName = r'InstitutionModelFacultyVersionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelFacultyVersionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionModelFacultyVersionDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(InstitutionModelVersionPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelFacultyVersionPageDto object, {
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
    required InstitutionModelFacultyVersionPageDtoBuilder result,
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
                      FullType(InstitutionModelFacultyVersionDto),
                    ]),
                  )
                  as BuiltList<InstitutionModelFacultyVersionDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelVersionPageMetaDto,
                    ),
                  )
                  as InstitutionModelVersionPageMetaDto;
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
  InstitutionModelFacultyVersionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelFacultyVersionPageDtoBuilder();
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
