//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_model_version_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_model_department_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_department_version_page_dto.g.dart';

/// InstitutionModelDepartmentVersionPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class InstitutionModelDepartmentVersionPageDto
    implements
        Built<
          InstitutionModelDepartmentVersionPageDto,
          InstitutionModelDepartmentVersionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<InstitutionModelDepartmentVersionDto> get data;

  @BuiltValueField(wireName: r'meta')
  InstitutionModelVersionPageMetaDto get meta;

  InstitutionModelDepartmentVersionPageDto._();

  factory InstitutionModelDepartmentVersionPageDto([
    void updates(InstitutionModelDepartmentVersionPageDtoBuilder b),
  ]) = _$InstitutionModelDepartmentVersionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelDepartmentVersionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelDepartmentVersionPageDto> get serializer =>
      _$InstitutionModelDepartmentVersionPageDtoSerializer();
}

class _$InstitutionModelDepartmentVersionPageDtoSerializer
    implements PrimitiveSerializer<InstitutionModelDepartmentVersionPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelDepartmentVersionPageDto,
    _$InstitutionModelDepartmentVersionPageDto,
  ];

  @override
  final String wireName = r'InstitutionModelDepartmentVersionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelDepartmentVersionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionModelDepartmentVersionDto),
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
    InstitutionModelDepartmentVersionPageDto object, {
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
    required InstitutionModelDepartmentVersionPageDtoBuilder result,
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
                      FullType(InstitutionModelDepartmentVersionDto),
                    ]),
                  )
                  as BuiltList<InstitutionModelDepartmentVersionDto>;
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
  InstitutionModelDepartmentVersionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelDepartmentVersionPageDtoBuilder();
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
