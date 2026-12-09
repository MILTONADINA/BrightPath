//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/institution_model_registration_case_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_professional_registration_controller_create_case200_response.g.dart';

/// UniversityProfessionalRegistrationControllerCreateCase200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityProfessionalRegistrationControllerCreateCase200Response
    implements
        Built<
          UniversityProfessionalRegistrationControllerCreateCase200Response,
          UniversityProfessionalRegistrationControllerCreateCase200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  InstitutionModelRegistrationCaseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityProfessionalRegistrationControllerCreateCase200Response._();

  factory UniversityProfessionalRegistrationControllerCreateCase200Response([
    void updates(
      UniversityProfessionalRegistrationControllerCreateCase200ResponseBuilder
      b,
    ),
  ]) = _$UniversityProfessionalRegistrationControllerCreateCase200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityProfessionalRegistrationControllerCreateCase200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    UniversityProfessionalRegistrationControllerCreateCase200Response
  >
  get serializer =>
      _$UniversityProfessionalRegistrationControllerCreateCase200ResponseSerializer();
}

class _$UniversityProfessionalRegistrationControllerCreateCase200ResponseSerializer
    implements
        PrimitiveSerializer<
          UniversityProfessionalRegistrationControllerCreateCase200Response
        > {
  @override
  final Iterable<Type> types = const [
    UniversityProfessionalRegistrationControllerCreateCase200Response,
    _$UniversityProfessionalRegistrationControllerCreateCase200Response,
  ];

  @override
  final String wireName =
      r'UniversityProfessionalRegistrationControllerCreateCase200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityProfessionalRegistrationControllerCreateCase200Response object, {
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
      specifiedType: const FullType(InstitutionModelRegistrationCaseDto),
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
    UniversityProfessionalRegistrationControllerCreateCase200Response object, {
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
    required UniversityProfessionalRegistrationControllerCreateCase200ResponseBuilder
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
                      InstitutionModelRegistrationCaseDto,
                    ),
                  )
                  as InstitutionModelRegistrationCaseDto;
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
  UniversityProfessionalRegistrationControllerCreateCase200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityProfessionalRegistrationControllerCreateCase200ResponseBuilder();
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
