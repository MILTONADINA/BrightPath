//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/institution_model_department_version_page_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_department_versions_controller_history200_response.g.dart';

/// UniversityDepartmentVersionsControllerHistory200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityDepartmentVersionsControllerHistory200Response
    implements
        Built<
          UniversityDepartmentVersionsControllerHistory200Response,
          UniversityDepartmentVersionsControllerHistory200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  InstitutionModelDepartmentVersionPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityDepartmentVersionsControllerHistory200Response._();

  factory UniversityDepartmentVersionsControllerHistory200Response([
    void updates(
      UniversityDepartmentVersionsControllerHistory200ResponseBuilder b,
    ),
  ]) = _$UniversityDepartmentVersionsControllerHistory200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityDepartmentVersionsControllerHistory200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityDepartmentVersionsControllerHistory200Response>
  get serializer =>
      _$UniversityDepartmentVersionsControllerHistory200ResponseSerializer();
}

class _$UniversityDepartmentVersionsControllerHistory200ResponseSerializer
    implements
        PrimitiveSerializer<
          UniversityDepartmentVersionsControllerHistory200Response
        > {
  @override
  final Iterable<Type> types = const [
    UniversityDepartmentVersionsControllerHistory200Response,
    _$UniversityDepartmentVersionsControllerHistory200Response,
  ];

  @override
  final String wireName =
      r'UniversityDepartmentVersionsControllerHistory200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityDepartmentVersionsControllerHistory200Response object, {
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
      specifiedType: const FullType(InstitutionModelDepartmentVersionPageDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityDepartmentVersionsControllerHistory200Response object, {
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
    required UniversityDepartmentVersionsControllerHistory200ResponseBuilder
    result,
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
                    specifiedType: const FullType(
                      InstitutionModelDepartmentVersionPageDto,
                    ),
                  )
                  as InstitutionModelDepartmentVersionPageDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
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
  UniversityDepartmentVersionsControllerHistory200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityDepartmentVersionsControllerHistory200ResponseBuilder();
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
