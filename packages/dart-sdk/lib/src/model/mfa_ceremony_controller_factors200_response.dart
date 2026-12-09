//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/auth_ceremonies_mfa_factor_list_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'mfa_ceremony_controller_factors200_response.g.dart';

/// MfaCeremonyControllerFactors200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class MfaCeremonyControllerFactors200Response
    implements
        Built<
          MfaCeremonyControllerFactors200Response,
          MfaCeremonyControllerFactors200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AuthCeremoniesMfaFactorListDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  MfaCeremonyControllerFactors200Response._();

  factory MfaCeremonyControllerFactors200Response([
    void updates(MfaCeremonyControllerFactors200ResponseBuilder b),
  ]) = _$MfaCeremonyControllerFactors200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MfaCeremonyControllerFactors200ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MfaCeremonyControllerFactors200Response> get serializer =>
      _$MfaCeremonyControllerFactors200ResponseSerializer();
}

class _$MfaCeremonyControllerFactors200ResponseSerializer
    implements PrimitiveSerializer<MfaCeremonyControllerFactors200Response> {
  @override
  final Iterable<Type> types = const [
    MfaCeremonyControllerFactors200Response,
    _$MfaCeremonyControllerFactors200Response,
  ];

  @override
  final String wireName = r'MfaCeremonyControllerFactors200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MfaCeremonyControllerFactors200Response object, {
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
      specifiedType: const FullType(AuthCeremoniesMfaFactorListDto),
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
    MfaCeremonyControllerFactors200Response object, {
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
    required MfaCeremonyControllerFactors200ResponseBuilder result,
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
                      AuthCeremoniesMfaFactorListDto,
                    ),
                  )
                  as AuthCeremoniesMfaFactorListDto;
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
  MfaCeremonyControllerFactors200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MfaCeremonyControllerFactors200ResponseBuilder();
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
