//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/institution_model_readiness_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_professional_registration_controller_readiness200_response.g.dart';

/// UniversityProfessionalRegistrationControllerReadiness200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityProfessionalRegistrationControllerReadiness200Response
    implements
        Built<
          UniversityProfessionalRegistrationControllerReadiness200Response,
          UniversityProfessionalRegistrationControllerReadiness200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  InstitutionModelReadinessDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityProfessionalRegistrationControllerReadiness200Response._();

  factory UniversityProfessionalRegistrationControllerReadiness200Response([
    void updates(
      UniversityProfessionalRegistrationControllerReadiness200ResponseBuilder b,
    ),
  ]) = _$UniversityProfessionalRegistrationControllerReadiness200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityProfessionalRegistrationControllerReadiness200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    UniversityProfessionalRegistrationControllerReadiness200Response
  >
  get serializer =>
      _$UniversityProfessionalRegistrationControllerReadiness200ResponseSerializer();
}

class _$UniversityProfessionalRegistrationControllerReadiness200ResponseSerializer
    implements
        PrimitiveSerializer<
          UniversityProfessionalRegistrationControllerReadiness200Response
        > {
  @override
  final Iterable<Type> types = const [
    UniversityProfessionalRegistrationControllerReadiness200Response,
    _$UniversityProfessionalRegistrationControllerReadiness200Response,
  ];

  @override
  final String wireName =
      r'UniversityProfessionalRegistrationControllerReadiness200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityProfessionalRegistrationControllerReadiness200Response object, {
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
      specifiedType: const FullType(InstitutionModelReadinessDto),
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
    UniversityProfessionalRegistrationControllerReadiness200Response object, {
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
    required UniversityProfessionalRegistrationControllerReadiness200ResponseBuilder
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
                    specifiedType: const FullType(InstitutionModelReadinessDto),
                  )
                  as InstitutionModelReadinessDto;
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
  UniversityProfessionalRegistrationControllerReadiness200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityProfessionalRegistrationControllerReadiness200ResponseBuilder();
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
