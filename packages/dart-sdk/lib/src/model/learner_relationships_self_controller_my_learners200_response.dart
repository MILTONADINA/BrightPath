//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/identity_guardian_self_view_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_relationships_self_controller_my_learners200_response.g.dart';

/// LearnerRelationshipsSelfControllerMyLearners200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LearnerRelationshipsSelfControllerMyLearners200Response
    implements
        Built<
          LearnerRelationshipsSelfControllerMyLearners200Response,
          LearnerRelationshipsSelfControllerMyLearners200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  IdentityGuardianSelfViewPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LearnerRelationshipsSelfControllerMyLearners200Response._();

  factory LearnerRelationshipsSelfControllerMyLearners200Response([
    void updates(
      LearnerRelationshipsSelfControllerMyLearners200ResponseBuilder b,
    ),
  ]) = _$LearnerRelationshipsSelfControllerMyLearners200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LearnerRelationshipsSelfControllerMyLearners200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerRelationshipsSelfControllerMyLearners200Response>
  get serializer =>
      _$LearnerRelationshipsSelfControllerMyLearners200ResponseSerializer();
}

class _$LearnerRelationshipsSelfControllerMyLearners200ResponseSerializer
    implements
        PrimitiveSerializer<
          LearnerRelationshipsSelfControllerMyLearners200Response
        > {
  @override
  final Iterable<Type> types = const [
    LearnerRelationshipsSelfControllerMyLearners200Response,
    _$LearnerRelationshipsSelfControllerMyLearners200Response,
  ];

  @override
  final String wireName =
      r'LearnerRelationshipsSelfControllerMyLearners200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerRelationshipsSelfControllerMyLearners200Response object, {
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
      specifiedType: const FullType(IdentityGuardianSelfViewPageDto),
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
    LearnerRelationshipsSelfControllerMyLearners200Response object, {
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
    required LearnerRelationshipsSelfControllerMyLearners200ResponseBuilder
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
                      IdentityGuardianSelfViewPageDto,
                    ),
                  )
                  as IdentityGuardianSelfViewPageDto;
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
  LearnerRelationshipsSelfControllerMyLearners200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        LearnerRelationshipsSelfControllerMyLearners200ResponseBuilder();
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
