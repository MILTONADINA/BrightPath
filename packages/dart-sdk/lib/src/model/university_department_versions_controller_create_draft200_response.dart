//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/institution_model_department_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_department_versions_controller_create_draft200_response.g.dart';

/// UniversityDepartmentVersionsControllerCreateDraft200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityDepartmentVersionsControllerCreateDraft200Response
    implements
        Built<
          UniversityDepartmentVersionsControllerCreateDraft200Response,
          UniversityDepartmentVersionsControllerCreateDraft200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  InstitutionModelDepartmentVersionDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityDepartmentVersionsControllerCreateDraft200Response._();

  factory UniversityDepartmentVersionsControllerCreateDraft200Response([
    void updates(
      UniversityDepartmentVersionsControllerCreateDraft200ResponseBuilder b,
    ),
  ]) = _$UniversityDepartmentVersionsControllerCreateDraft200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityDepartmentVersionsControllerCreateDraft200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    UniversityDepartmentVersionsControllerCreateDraft200Response
  >
  get serializer =>
      _$UniversityDepartmentVersionsControllerCreateDraft200ResponseSerializer();
}

class _$UniversityDepartmentVersionsControllerCreateDraft200ResponseSerializer
    implements
        PrimitiveSerializer<
          UniversityDepartmentVersionsControllerCreateDraft200Response
        > {
  @override
  final Iterable<Type> types = const [
    UniversityDepartmentVersionsControllerCreateDraft200Response,
    _$UniversityDepartmentVersionsControllerCreateDraft200Response,
  ];

  @override
  final String wireName =
      r'UniversityDepartmentVersionsControllerCreateDraft200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityDepartmentVersionsControllerCreateDraft200Response object, {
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
      specifiedType: const FullType(InstitutionModelDepartmentVersionDto),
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
    UniversityDepartmentVersionsControllerCreateDraft200Response object, {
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
    required UniversityDepartmentVersionsControllerCreateDraft200ResponseBuilder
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
                      InstitutionModelDepartmentVersionDto,
                    ),
                  )
                  as InstitutionModelDepartmentVersionDto;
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
  UniversityDepartmentVersionsControllerCreateDraft200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityDepartmentVersionsControllerCreateDraft200ResponseBuilder();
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
