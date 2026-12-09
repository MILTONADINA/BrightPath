//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/identity_payer_obligation_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_relationships_self_controller_my_obligations200_response.g.dart';

/// LearnerRelationshipsSelfControllerMyObligations200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LearnerRelationshipsSelfControllerMyObligations200Response
    implements
        Built<
          LearnerRelationshipsSelfControllerMyObligations200Response,
          LearnerRelationshipsSelfControllerMyObligations200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  IdentityPayerObligationPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LearnerRelationshipsSelfControllerMyObligations200Response._();

  factory LearnerRelationshipsSelfControllerMyObligations200Response([
    void updates(
      LearnerRelationshipsSelfControllerMyObligations200ResponseBuilder b,
    ),
  ]) = _$LearnerRelationshipsSelfControllerMyObligations200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LearnerRelationshipsSelfControllerMyObligations200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerRelationshipsSelfControllerMyObligations200Response>
  get serializer =>
      _$LearnerRelationshipsSelfControllerMyObligations200ResponseSerializer();
}

class _$LearnerRelationshipsSelfControllerMyObligations200ResponseSerializer
    implements
        PrimitiveSerializer<
          LearnerRelationshipsSelfControllerMyObligations200Response
        > {
  @override
  final Iterable<Type> types = const [
    LearnerRelationshipsSelfControllerMyObligations200Response,
    _$LearnerRelationshipsSelfControllerMyObligations200Response,
  ];

  @override
  final String wireName =
      r'LearnerRelationshipsSelfControllerMyObligations200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerRelationshipsSelfControllerMyObligations200Response object, {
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
      specifiedType: const FullType(IdentityPayerObligationPageDto),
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
    LearnerRelationshipsSelfControllerMyObligations200Response object, {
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
    required LearnerRelationshipsSelfControllerMyObligations200ResponseBuilder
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
                      IdentityPayerObligationPageDto,
                    ),
                  )
                  as IdentityPayerObligationPageDto;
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
  LearnerRelationshipsSelfControllerMyObligations200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        LearnerRelationshipsSelfControllerMyObligations200ResponseBuilder();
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
